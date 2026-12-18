import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError, getAlternatives } from '@/src/api/client';
import type { Alternative, Tone } from '@/src/api/types';
import { isRtlLanguage } from '@/src/constants/rtl';
import { t as translateKey, useT } from '@/src/i18n';
import { cachedInSession } from '@/src/utils/requestCache';
import { BottomSheet } from './BottomSheet';
import { useThemeColor } from './Themed';

type Props = {
  // null = closed
  sentence: { original: string; translation: string } | null;
  targetLanguage: string;
  tone: Tone;
  showRomanized: boolean;
  backendUrlOverride?: string | null;
  onPick: (alternative: Alternative) => void;
  onClose: () => void;
};

type State =
  | { status: 'loading' }
  | { status: 'ready'; alternatives: Alternative[] }
  | { status: 'error'; message: string };

export function AlternativesSheet({
  sentence,
  targetLanguage,
  tone,
  showRomanized,
  backendUrlOverride,
  onPick,
  onClose,
}: Props) {
  const t = useT();
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');

  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const rtl = isRtlLanguage(targetLanguage);

  useEffect(() => {
    if (!sentence) return;
    let active = true;
    const key = ['alt', sentence.original, targetLanguage, tone].join('|');
    cachedInSession(key, () =>
      getAlternatives(
        {
          sentence: sentence.original,
          target_language: targetLanguage,
          current_translation: sentence.translation,
          tone,
        },
        backendUrlOverride
      )
    )
      .then((alternatives) => active && setState({ status: 'ready', alternatives }))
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
  }, [sentence, targetLanguage, tone, backendUrlOverride, attempt]);

  return (
    <BottomSheet
      visible={!!sentence}
      title={t('results.moreOptions')}
      subtitle={sentence?.original}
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

      {state.status === 'ready' && state.alternatives.length === 0 && (
        <Text style={{ color: mutedText }}>{t('results.noAlternatives')}</Text>
      )}

      {state.status === 'ready' &&
        state.alternatives.map((alt, index) => (
          <Pressable
            key={index}
            onPress={() => onPick(alt)}
            accessibilityRole="button"
            accessibilityLabel={t('results.useAlternative', { text: alt.translation })}
            style={[styles.option, { backgroundColor: card, borderColor: border }]}>
            <Text style={[styles.translation, { color: text }, rtl && styles.rtl]}>
              {alt.translation}
            </Text>
            {showRomanized && alt.romanized ? (
              <Text style={[styles.romanized, { color: mutedText }]}>{alt.romanized}</Text>
            ) : null}
            {alt.note ? <Text style={[styles.note, { color: tint }]}>{alt.note}</Text> : null}
          </Pressable>
        ))}

      {state.status === 'ready' && state.alternatives.length > 0 && (
        <Text style={[styles.hint, { color: mutedText }]}>
          {t('results.alternativesHint')}
        </Text>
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
  option: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  translation: {
    fontSize: 16,
    lineHeight: 22,
  },
  romanized: {
    fontSize: 14,
    marginTop: 4,
    fontStyle: 'italic',
  },
  note: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  rtl: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  hint: {
    fontSize: 12,
    marginTop: 4,
  },
});
