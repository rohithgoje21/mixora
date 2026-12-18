import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ApiError, getWords } from '@/src/api/client';
import type { WordInfo } from '@/src/api/types';
import { isRtlLanguage } from '@/src/constants/rtl';
import { t as translateKey, useT } from '@/src/i18n';
import { cachedOnPhone } from '@/src/utils/requestCache';
import { speakText, stopSpeaking } from '@/src/utils/speech';
import { BottomSheet } from './BottomSheet';
import { useThemeColor } from './Themed';

type Props = {
  // The translated sentence to explain; null = closed.
  sentence: string | null;
  language: string;
  bcp47: string;
  explanationLanguage: string;
  canSpeak: boolean;
  backendUrlOverride?: string | null;
  onClose: () => void;
};

type State =
  | { status: 'loading' }
  | { status: 'ready'; words: WordInfo[] }
  | { status: 'error'; message: string };

export function WordsSheet({
  sentence,
  language,
  bcp47,
  explanationLanguage,
  canSpeak,
  backendUrlOverride,
  onClose,
}: Props) {
  const t = useT();
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');

  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const rtl = isRtlLanguage(language);

  useEffect(() => {
    if (!sentence) return;
    let active = true;
    const key = ['words', sentence, language, explanationLanguage].join('|');
    cachedOnPhone(key, () =>
      getWords(
        { sentence, language, explanation_language: explanationLanguage },
        backendUrlOverride
      )
    )
      .then((words) => active && setState({ status: 'ready', words }))
      .catch(
        (err) =>
          active &&
          setState({
            status: 'error',
            message: err instanceof ApiError ? err.message : translateKey('common.somethingWrong'),
          })
      );
    return () => {
      active = false;
      setState({ status: 'loading' });
    };
  }, [sentence, language, explanationLanguage, backendUrlOverride, attempt]);

  async function speakWord(index: number, word: string) {
    stopSpeaking();
    if (speaking === index) {
      setSpeaking(null);
      return;
    }
    const result = await speakText(word, bcp47, language, () =>
      setSpeaking((cur) => (cur === index ? null : cur))
    );
    if (result.ok) setSpeaking(index);
  }

  function close() {
    stopSpeaking();
    setSpeaking(null);
    onClose();
  }

  return (
    <BottomSheet
      visible={!!sentence}
      title={t('results.wordByWord')}
      subtitle={sentence ?? undefined}
      onClose={close}>
      {state.status === 'loading' && <ActivityIndicator color={tint} style={styles.spinner} />}

      {state.status === 'error' && (
        <View>
          <Text style={{ color: danger }}>{state.message}</Text>
          <Pressable
            onPress={() => setAttempt((n) => n + 1)}
            accessibilityRole="button"
            style={styles.retry}>
            <Text style={{ color: tint, fontWeight: '700' }}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      )}

      {state.status === 'ready' &&
        state.words.map((word, index) => (
          <View key={index} style={[styles.row, { borderColor: border }]}>
            <View style={styles.main}>
              <Text style={[styles.word, { color: text }, rtl && styles.rtl]}>{word.text}</Text>
              {word.romanized ? (
                <Text style={[styles.romanized, { color: mutedText }]}>{word.romanized}</Text>
              ) : null}
              <Text style={[styles.meaning, { color: text }]}>
                {word.meaning}
                {word.part_of_speech ? (
                  <Text style={{ color: mutedText }}> · {word.part_of_speech}</Text>
                ) : null}
              </Text>
              {word.note ? (
                <Text style={[styles.note, { color: mutedText }]}>{word.note}</Text>
              ) : null}
            </View>
            {canSpeak && (
              <Pressable
                onPress={() => speakWord(index, word.text)}
                accessibilityRole="button"
                accessibilityLabel={t('results.readWordAloud', { word: word.romanized ?? word.text })}
                hitSlop={8}
                style={styles.speak}>
                <Ionicons
                  name={speaking === index ? 'stop-circle-outline' : 'volume-medium-outline'}
                  size={22}
                  color={tint}
                />
              </Pressable>
            )}
          </View>
        ))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  spinner: {
    marginVertical: 24,
  },
  retry: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: {
    flex: 1,
    paddingRight: 8,
  },
  word: {
    fontSize: 18,
    fontWeight: '700',
  },
  romanized: {
    fontSize: 14,
    fontStyle: 'italic',
    marginTop: 2,
  },
  meaning: {
    fontSize: 15,
    marginTop: 4,
  },
  note: {
    fontSize: 13,
    marginTop: 2,
  },
  rtl: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  speak: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
