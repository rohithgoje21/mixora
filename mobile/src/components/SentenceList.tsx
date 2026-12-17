import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { SentenceResult } from '@/src/api/types';
import { isRtlLanguage } from '@/src/constants/rtl';
import { speakText, stopSpeaking } from '@/src/utils/speech';
import { IconButton } from './IconButton';
import { LanguageChip } from './LanguageChip';
import { useThemeColor } from './Themed';

type Props = {
  sentences: SentenceResult[];
  targetLanguage: string;
  targetBcp47: string;
  highlightedLanguage: string | null;
  onVoiceMissing: (message: string) => void;
};

export function SentenceList({
  sentences,
  targetLanguage,
  targetBcp47,
  highlightedLanguage,
  onVoiceMissing,
}: Props) {
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);

  async function handleCopy(index: number, text: string) {
    await Clipboard.setStringAsync(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex((cur) => (cur === index ? null : cur)), 1500);
  }

  async function handleSpeak(index: number, text: string) {
    if (speakingIndex === index) {
      stopSpeaking();
      setSpeakingIndex(null);
      return;
    }
    stopSpeaking();
    const result = await speakText(text, targetBcp47, targetLanguage, () =>
      setSpeakingIndex((cur) => (cur === index ? null : cur))
    );
    if (!result.ok) {
      onVoiceMissing(result.message);
      return;
    }
    setSpeakingIndex(index);
  }

  return (
    <View>
      {sentences.map((sentence, index) => {
        const faded =
          highlightedLanguage !== null && highlightedLanguage !== sentence.detected_language;
        const originalRtl = isRtlLanguage(sentence.detected_language);
        const translationRtl = isRtlLanguage(targetLanguage);

        return (
          <View
            key={index}
            style={[styles.item, { borderColor: border }, faded && styles.faded]}>
            <LanguageChip language={sentence.detected_language} />
            <Text
              style={[
                styles.original,
                { color: mutedText },
                originalRtl && styles.rtl,
              ]}>
              {sentence.original}
            </Text>
            <Text style={[styles.translation, { color: text }, translationRtl && styles.rtl]}>
              {sentence.translation}
            </Text>
            <View style={styles.actions}>
              <IconButton
                icon={copiedIndex === index ? 'checkmark' : 'copy-outline'}
                label={copiedIndex === index ? 'Copied' : 'Copy sentence'}
                compact
                onPress={() => handleCopy(index, sentence.translation)}
              />
              <IconButton
                icon={speakingIndex === index ? 'stop-circle-outline' : 'volume-medium-outline'}
                label={speakingIndex === index ? 'Stop' : 'Read sentence aloud'}
                compact
                onPress={() => handleSpeak(index, sentence.translation)}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
  },
  faded: {
    opacity: 0.35,
  },
  original: {
    fontSize: 14,
    marginTop: 8,
    marginBottom: 4,
  },
  translation: {
    fontSize: 16,
    lineHeight: 22,
  },
  rtl: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  actions: {
    flexDirection: 'row',
    marginTop: 6,
    marginLeft: -8,
  },
});
