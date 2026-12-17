import * as Speech from 'expo-speech';

export type SpeakResult = { ok: true } | { ok: false; message: string };

function primarySubtag(bcp47: string): string {
  return bcp47.split('-')[0].toLowerCase();
}

export async function hasVoiceFor(bcp47: string): Promise<boolean> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const wanted = primarySubtag(bcp47);
    return voices.some((v) => primarySubtag(v.language) === wanted);
  } catch {
    // If the platform can't list voices, don't block speaking on it.
    return true;
  }
}

/**
 * Speaks `text` in `languageName` (using `bcp47` for the TTS engine), but
 * first checks a voice exists for it -- speaking with the wrong voice reads
 * text in the wrong accent, which is worse than not reading it at all.
 */
export async function speakText(
  text: string,
  bcp47: string,
  languageName: string,
  onDone?: () => void
): Promise<SpeakResult> {
  const available = await hasVoiceFor(bcp47);
  if (!available) {
    return {
      ok: false,
      message: `No ${languageName} voice on this phone. You can add one in your phone's text-to-speech settings.`,
    };
  }

  Speech.speak(text, { language: bcp47, onDone, onStopped: onDone, onError: onDone });
  return { ok: true };
}

export function stopSpeaking(): void {
  Speech.stop();
}
