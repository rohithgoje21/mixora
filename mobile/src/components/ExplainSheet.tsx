import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError, explainSentence } from '@/src/api/client';
import type { ExplainResult } from '@/src/api/types';
import { t as translateKey, useT } from '@/src/i18n';
import { cachedOnPhone } from '@/src/utils/requestCache';
import { BottomSheet } from './BottomSheet';
import { useThemeColor } from './Themed';

type Props = {
  // The original sentence to explain; null = closed.
  sentence: string | null;
  language: string;
  explanationLanguage: string;
  backendUrlOverride?: string | null;
  onClose: () => void;
};

type State =
  | { status: 'loading' }
  | { status: 'ready'; result: ExplainResult }
  | { status: 'error'; message: string };

/** "Explain": what a sentence really means, with its slang and idioms. */
export function ExplainSheet({
  sentence,
  language,
  explanationLanguage,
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

  useEffect(() => {
    if (!sentence) return;
    let active = true;
    const key = ['explain', sentence, language, explanationLanguage].join('|');
    cachedOnPhone(key, () =>
      explainSentence(
        { sentence, language, explanation_language: explanationLanguage },
        backendUrlOverride
      )
    )
      .then((result) => active && setState({ status: 'ready', result }))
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

  return (
    <BottomSheet
      visible={!!sentence}
      title={t('results.explain')}
      subtitle={sentence ?? undefined}
      onClose={onClose}>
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

      {state.status === 'ready' && (
        <View>
          <Text style={[styles.heading, { color: mutedText }]}>{t('results.whatItMeans')}</Text>
          <Text style={[styles.meaning, { color: text }]}>{state.result.meaning}</Text>

          {state.result.notes.length > 0 && (
            <Text style={[styles.heading, styles.notesHeading, { color: mutedText }]}>
              {t('results.wordsToKnow')}
            </Text>
          )}
          {state.result.notes.map((note, index) => (
            <View key={index} style={[styles.note, { borderColor: border }]}>
              <Text style={[styles.phrase, { color: text }]}>{note.phrase}</Text>
              <Text style={[styles.explanation, { color: text }]}>{note.explanation}</Text>
            </View>
          ))}
        </View>
      )}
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
  heading: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  notesHeading: {
    marginTop: 20,
  },
  meaning: {
    fontSize: 16,
    lineHeight: 24,
  },
  note: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  phrase: {
    fontSize: 16,
    fontWeight: '700',
  },
  explanation: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 2,
  },
});
