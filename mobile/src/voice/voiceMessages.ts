import type { ExpoSpeechRecognitionErrorCode } from 'expo-speech-recognition';

export type VoiceErrorKind =
  | 'permission'
  | 'language'
  | 'no-speech'
  | 'network'
  | 'unavailable'
  | 'too-short'
  | 'other';

export type VoiceError = { kind: VoiceErrorKind; message: string };

export const MIC_REASON = 'Mixora needs the microphone to turn your speech into text.';

export const MIC_DENIED_HELP =
  'Microphone access is turned off. To turn it on, open Settings → Apps → Mixora → Permissions → Microphone → Allow.';

export const NO_SPEECH_MESSAGE = "I didn't catch anything. Tap the mic and try again.";

/** Turns an Android speech recognizer error into something an ordinary user can act on. */
export function recognizerError(
  code: ExpoSpeechRecognitionErrorCode,
  languageLabel: string
): VoiceError {
  switch (code) {
    case 'language-not-supported':
      return {
        kind: 'language',
        message: `Voice typing in ${languageLabel} isn't available on this phone. Pick another language, or add it in your phone's voice typing settings (Google → Speech → Languages).`,
      };
    case 'no-speech':
    case 'speech-timeout':
      return { kind: 'no-speech', message: NO_SPEECH_MESSAGE };
    case 'not-allowed':
      return { kind: 'permission', message: MIC_DENIED_HELP };
    case 'network':
      return {
        kind: 'network',
        message: 'Voice typing needs an internet connection for this language. Check your connection and try again.',
      };
    case 'service-not-allowed':
      return {
        kind: 'unavailable',
        message:
          "This phone has no speech recognizer turned on. Install or enable the Google app (or 'Speech Recognition & Synthesis') and try again.",
      };
    case 'busy':
      return { kind: 'other', message: 'The speech recognizer is busy. Wait a moment and try again.' };
    case 'audio-capture':
      return {
        kind: 'other',
        message: 'Could not use the microphone. Close other apps that may be using it and try again.',
      };
    default:
      return { kind: 'other', message: 'Voice typing stopped unexpectedly. Please try again.' };
  }
}
