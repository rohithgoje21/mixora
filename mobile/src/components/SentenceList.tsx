import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SentenceResult } from '@/src/api/types';
import { isRtlLanguage } from '@/src/constants/rtl';
import type { RomanizedMode } from '@/src/storage/types';
import { useT } from '@/src/i18n';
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
  canSpeak: boolean;
  showRomanized: boolean;
  romanizedMode: RomanizedMode;
  // Hidden when the server doesn't support them.
  onMoreOptions?: (index: number) => void;
  onWordByWord?: (index: number) => void;
  onExplain?: (index: number) => void;
};

export function SentenceList({
  sentences,
  targetLanguage,
  targetBcp47,
  highlightedLanguage,
  onVoiceMissing,
  canSpeak,
  showRomanized,
  romanizedMode,
  onMoreOptions,
  onWordByWord,
  onExplain,
}: Props) {
  const t = useT();
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);

  async function handleCopy(index: number, value: string) {
    await Clipboard.setStringAsync(value);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex((cur) => (cur === index ? null : cur)), 1500);
  }

  async function handleSpeak(index: number, value: string) {
    if (speakingIndex === index) {
      stopSpeaking();
      setSpeakingIndex(null);
      return;
    }
    stopSpeaking();
    const result = await speakText(value, targetBcp47, targetLanguage, () =>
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
        const romanized = showRomanized ? sentence.romanized : null;
        const replaceNative = !!romanized && romanizedMode === 'instead';

        return (
          <View key={index} style={[styles.item, { borderColor: border }, faded && styles.faded]}>
            <View style={styles.chipRow}>
              <LanguageChip
                language={sentence.detected_language}
                note={sentence.english_letters ? t('results.englishLetters') : undefined}
              />
            </View>
            <Text style={[styles.original, { color: mutedText }, originalRtl && styles.rtl]}>
              {sentence.original}
            </Text>
            <Pressable
              onPress={onWordByWord ? () => onWordByWord(index) : undefined}
              disabled={!onWordByWord}
              accessibilityRole={onWordByWord ? 'button' : 'text'}
              accessibilityHint={onWordByWord ? t('results.wordByWordHint') : undefined}>
              {!replaceNative && (
                <Text style={[styles.translation, { color: text }, translationRtl && styles.rtl]}>
                  {sentence.translation}
                </Text>
              )}
              {romanized ? (
                <Text
                  style={
                    replaceNative
                      ? [styles.translation, { color: text }]
                      : [styles.romanized, { color: mutedText }]
                  }>
                  {romanized}
                </Text>
              ) : null}
            </Pressable>
            <View style={styles.actions}>
              <IconButton
                icon={copiedIndex === index ? 'checkmark' : 'copy-outline'}
                label={copiedIndex === index ? t('results.copied') : t('results.copySentence')}
                compact
                onPress={() => handleCopy(index, sentence.translation)}
              />
              {canSpeak && (
                <IconButton
                  icon={speakingIndex === index ? 'stop-circle-outline' : 'volume-medium-outline'}
                  label={speakingIndex === index ? t('results.stop') : t('results.readSentenceAloud')}
                  compact
                  // Always the native script, so pronunciation stays right.
                  onPress={() => handleSpeak(index, sentence.translation)}
                />
              )}
              {onWordByWord && (
                <IconButton
                  icon="book-outline"
                  label={t('results.wordByWord')}
                  compact
                  onPress={() => onWordByWord(index)}
                />
              )}
              {onExplain && (
                <IconButton
                  icon="bulb-outline"
                  label={t('results.explain')}
                  onPress={() => onExplain(index)}
                />
              )}
              {onMoreOptions && (
                <IconButton
                  icon="swap-horizontal-outline"
                  label={t('results.moreOptions')}
                  onPress={() => onMoreOptions(index)}
                />
              )}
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
  chipRow: {
    flexDirection: 'row',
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
  romanized: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
    marginTop: 2,
  },
  rtl: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 6,
    marginLeft: -8,
  },
});
