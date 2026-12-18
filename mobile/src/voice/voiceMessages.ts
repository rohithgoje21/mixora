import type { ExpoSpeechRecognitionErrorCode } from 'expo-speech-recognition';

import { t } from '@/src/i18n';

export type VoiceErrorKind =
  | 'permission'
  | 'language'
  | 'no-speech'
  | 'network'
  | 'unavailable'
  | 'too-short'
  | 'other';

export type VoiceError = { kind: VoiceErrorKind; message: string };

export const micReason = () => t('voice.micReason');

export const micDeniedHelp = () => t('voice.micDenied');

export const noSpeechMessage = () => t('voice.noSpeech');

/** Turns an Android speech recognizer error into something an ordinary user can act on. */
export function recognizerError(
  code: ExpoSpeechRecognitionErrorCode,
  languageLabel: string
): VoiceError {
  switch (code) {
    case 'language-not-supported':
      return {
        kind: 'language',
        message: t('voice.errLanguage', { language: languageLabel }),
      };
    case 'no-speech':
    case 'speech-timeout':
      return { kind: 'no-speech', message: noSpeechMessage() };
    case 'not-allowed':
      return { kind: 'permission', message: micDeniedHelp() };
    case 'network':
      return {
        kind: 'network',
        message: t('voice.errNetwork'),
      };
    case 'service-not-allowed':
      return {
        kind: 'unavailable',
        message: t('voice.errNoRecognizer'),
      };
    case 'busy':
      return { kind: 'other', message: t('voice.errBusy') };
    case 'audio-capture':
      return {
        kind: 'other',
        message: t('voice.errAudio'),
      };
    default:
      return { kind: 'other', message: t('voice.errUnknown') };
  }
}
