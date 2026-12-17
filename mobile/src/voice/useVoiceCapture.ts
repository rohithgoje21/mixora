import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { ApiError, transcribeAudio } from '@/src/api/client';
import { getSettings } from '@/src/storage/settings';
import { phoneLocale } from './speechLanguage';
import {
  MIC_DENIED_HELP,
  NO_SPEECH_MESSAGE,
  recognizerError,
  type VoiceError,
} from './voiceMessages';

/** Quick = Android's recognizer in one language; Mixed = record, then Whisper on the server. */
export type VoiceMode = 'quick' | 'mixed';

export type VoiceStatus =
  | 'idle'
  | 'starting' // asking for the microphone / preparing
  | 'listening' // Quick: recognizer running
  | 'recording' // Mixed: recording audio
  | 'stopping' // Quick: waiting for the final result
  | 'transcribing' // Mixed: uploading to /transcribe
  | 'done'
  | 'error';

export type MicPermission = 'unknown' | 'granted' | 'denied';

export type VoiceResult = { text: string; mode: VoiceMode; detectedLanguage: string | null };

export type StartOptions = {
  mode: VoiceMode;
  /** BCP-47 tag for Quick mode; defaults to the phone's language. */
  lang?: string;
  /** Used in error messages, e.g. "Telugu". */
  languageLabel?: string;
  /**
   * Quick mode: keep listening until stop() (default, where the phone supports
   * it). Pass false to finish by itself when the speaker pauses.
   */
  continuous?: boolean;
  /** Called once with the final text when capture finishes successfully. */
  onFinished?: (result: VoiceResult) => void;
};

export const MAX_RECORDING_SECONDS = 60;
// Mixed mode stops a little early so the file stays under the server's 60 s limit.
const MIXED_STOP_AT_SECONDS = 59.5;
const MIN_RECORDING_SECONDS = 1;
// If the recognizer never sends "end" after stop(), finish with what we have.
const STOP_GRACE_MS = 4000;

// AAC in an .m4a (MPEG-4) container, mono: about 0.5 MB a minute, well under the 5 MB limit.
const VOICE_RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
};
const RECORDING_NAME = 'speech.m4a';
const RECORDING_MIME = 'audio/mp4';

// Continuous recognition needs Android 13+; older phones stop after a pause.
const SUPPORTS_CONTINUOUS =
  Platform.OS !== 'android' || (typeof Platform.Version === 'number' && Platform.Version >= 33);

type Active = 'quick' | 'mixed' | 'transcribing' | null;

function joinText(...parts: string[]): string {
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(' ');
}

function deleteRecording(uri: string | null) {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or in the cache the system clears anyway.
  }
}

async function ensurePermission(mode: VoiceMode): Promise<boolean> {
  const current =
    mode === 'quick'
      ? await ExpoSpeechRecognitionModule.getPermissionsAsync()
      : await getRecordingPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked =
    mode === 'quick'
      ? await ExpoSpeechRecognitionModule.requestPermissionsAsync()
      : await requestRecordingPermissionsAsync();
  return asked.granted;
}

/**
 * Speech-to-text for both voice modes, shared by the voice input sheet and
 * Conversation mode. Only one capture runs at a time per hook instance; events
 * from a recognition session another screen started are ignored.
 */
export function useVoiceCapture() {
  const recorder = useAudioRecorder(VOICE_RECORDING);

  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [mode, setMode] = useState<VoiceMode>('quick');
  const [finalText, setFinalText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<VoiceError | null>(null);
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null);
  const [permission, setPermission] = useState<MicPermission>('unknown');

  // Bumped on every start/cancel so late async results from an old session are dropped.
  const session = useRef(0);
  const active = useRef<Active>(null);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const startedAt = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopFallback = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onFinished = useRef<StartOptions['onFinished']>(undefined);
  const languageLabel = useRef('this language');

  // Check (never ask) on mount, so the screen knows whether to show the reason line.
  useEffect(() => {
    let alive = true;
    ExpoSpeechRecognitionModule.getPermissionsAsync()
      .then((result) => {
        if (!alive) return;
        if (result.granted) setPermission('granted');
        else if (!result.canAskAgain) setPermission('denied');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  function clearTimers() {
    if (ticker.current) clearInterval(ticker.current);
    if (stopFallback.current) clearTimeout(stopFallback.current);
    ticker.current = null;
    stopFallback.current = null;
  }

  function startTicker(limitSeconds: number) {
    startedAt.current = Date.now();
    setElapsed(0);
    ticker.current = setInterval(() => {
      const seconds = (Date.now() - startedAt.current) / 1000;
      setElapsed(Math.min(seconds, MAX_RECORDING_SECONDS));
      if (seconds >= limitSeconds) stop();
    }, 250);
  }

  function finish(text: string, detected: string | null, finishedMode: VoiceMode) {
    const trimmed = text.trim();
    if (!trimmed) {
      fail({ kind: 'no-speech', message: NO_SPEECH_MESSAGE });
      return;
    }
    active.current = null;
    clearTimers();
    setFinalText(trimmed);
    setInterimText('');
    setDetectedLanguage(detected);
    setStatus('done');
    const callback = onFinished.current;
    onFinished.current = undefined;
    callback?.({ text: trimmed, mode: finishedMode, detectedLanguage: detected });
  }

  function fail(err: VoiceError) {
    active.current = null;
    clearTimers();
    onFinished.current = undefined;
    if (err.kind === 'permission') setPermission('denied');
    setError(err);
    setStatus('error');
  }

  function resetAudioMode() {
    setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  }

  // --- Quick mode: Android speech recognizer events ---

  useSpeechRecognitionEvent('result', (event) => {
    if (active.current !== 'quick') return;
    const text = event.results[0]?.transcript ?? '';
    if (event.isFinal) {
      // In continuous mode each final result is a new segment.
      finalRef.current = joinText(finalRef.current, text);
      interimRef.current = '';
      setFinalText(finalRef.current);
      setInterimText('');
    } else {
      interimRef.current = text;
      setInterimText(text);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (active.current !== 'quick' || event.error === 'aborted') return;
    const heard = joinText(finalRef.current, interimRef.current);
    if (heard && (event.error === 'no-speech' || event.error === 'speech-timeout')) {
      finish(heard, null, 'quick');
      return;
    }
    fail(recognizerError(event.error, languageLabel.current));
  });

  useSpeechRecognitionEvent('end', () => {
    if (active.current !== 'quick') return;
    finish(joinText(finalRef.current, interimRef.current), null, 'quick');
  });

  function startQuick(lang: string | undefined, continuous: boolean) {
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        fail(recognizerError('service-not-allowed', languageLabel.current));
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: lang ?? phoneLocale(),
        interimResults: true,
        maxAlternatives: 1,
        continuous: continuous && SUPPORTS_CONTINUOUS,
      });
    } catch {
      fail(recognizerError('unknown', languageLabel.current));
      return;
    }
    setStatus('listening');
    startTicker(MAX_RECORDING_SECONDS);
  }

  // --- Mixed mode: record with expo-audio, then /transcribe ---

  async function startMixed(token: number) {
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (token !== session.current) return;
      recorder.record();
    } catch {
      if (token !== session.current) return;
      fail({
        kind: 'other',
        message: 'Could not start recording. Close other apps that may be using the microphone and try again.',
      });
      return;
    }
    setStatus('recording');
    startTicker(MIXED_STOP_AT_SECONDS);
  }

  async function stopAndTranscribe() {
    const token = session.current;
    active.current = 'transcribing';
    clearTimers();
    const seconds = (Date.now() - startedAt.current) / 1000;
    setStatus('transcribing');

    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
    } catch {
      uri = null;
    }
    resetAudioMode();

    try {
      if (token !== session.current) return;
      if (!uri) {
        fail({ kind: 'other', message: 'The recording failed. Please try again.' });
        return;
      }
      if (seconds < MIN_RECORDING_SECONDS) {
        fail({ kind: 'too-short', message: 'That was too short. Tap the mic and speak a little longer.' });
        return;
      }
      const { backendUrlOverride } = await getSettings();
      const result = await transcribeAudio(
        { uri, name: RECORDING_NAME, mimeType: RECORDING_MIME },
        backendUrlOverride
      );
      if (token !== session.current) return;
      finish(result.transcript, result.detected_language || null, 'mixed');
    } catch (err) {
      if (token !== session.current) return;
      fail({
        kind: err instanceof ApiError && err.status === 422 ? 'no-speech' : 'other',
        message:
          err instanceof ApiError ? err.message : 'Could not turn the recording into text. Please try again.',
      });
    } finally {
      deleteRecording(uri);
    }
  }

  // --- Public controls ---

  async function start(options: StartOptions) {
    if (active.current) return;
    const token = ++session.current;
    active.current = options.mode;
    onFinished.current = options.onFinished;
    languageLabel.current = options.languageLabel ?? 'this language';
    finalRef.current = '';
    interimRef.current = '';
    setMode(options.mode);
    setFinalText('');
    setInterimText('');
    setError(null);
    setDetectedLanguage(null);
    setElapsed(0);
    setStatus('starting');

    let granted = false;
    try {
      granted = await ensurePermission(options.mode);
    } catch {
      granted = false;
    }
    if (token !== session.current) return;
    if (!granted) {
      fail({ kind: 'permission', message: MIC_DENIED_HELP });
      return;
    }
    setPermission('granted');

    if (options.mode === 'quick') startQuick(options.lang, options.continuous ?? true);
    else await startMixed(token);
  }

  /** Stops listening/recording and produces the final text (Mixed mode uploads it). */
  function stop() {
    if (active.current === 'quick') {
      clearTimers();
      setStatus('stopping');
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        // Fall through to the fallback below.
      }
      const token = session.current;
      stopFallback.current = setTimeout(() => {
        if (token !== session.current || active.current !== 'quick') return;
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {}
        finish(joinText(finalRef.current, interimRef.current), null, 'quick');
      }, STOP_GRACE_MS);
    } else if (active.current === 'mixed') {
      void stopAndTranscribe();
    }
  }

  function abortNative(was: Active) {
    if (was === 'quick') {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {}
    }
    if (was === 'mixed') {
      try {
        recorder.stop().catch(() => {});
      } catch {}
      resetAudioMode();
    }
  }

  /** Throws away the current capture and returns to idle. */
  function cancel() {
    session.current += 1;
    const was = active.current;
    active.current = null;
    clearTimers();
    onFinished.current = undefined;
    abortNative(was);
    setStatus('idle');
    setFinalText('');
    setInterimText('');
    setError(null);
    setElapsed(0);
    setDetectedLanguage(null);
  }

  const teardown = useEffectEvent(() => {
    session.current += 1;
    const was = active.current;
    active.current = null;
    clearTimers();
    onFinished.current = undefined;
    abortNative(was);
  });

  useEffect(() => () => teardown(), []);

  return {
    status,
    mode,
    /** Final text so far plus the live (interim) words. */
    transcript: joinText(finalText, interimText),
    elapsed,
    maxSeconds: MAX_RECORDING_SECONDS,
    error,
    detectedLanguage,
    permission,
    isCapturing: status === 'listening' || status === 'recording',
    isBusy:
      status === 'starting' ||
      status === 'listening' ||
      status === 'recording' ||
      status === 'stopping' ||
      status === 'transcribing',
    start,
    stop,
    cancel,
  };
}

export type VoiceCapture = ReturnType<typeof useVoiceCapture>;
