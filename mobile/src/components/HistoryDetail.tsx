import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Language } from '@/src/api/types';
import { useCapabilities } from '@/src/hooks/useCapabilities';
import type { HistoryEntry } from '@/src/storage/types';
import { useT } from '@/src/i18n';
import { ResultCard } from './ResultCard';
import { useThemeColor } from './Themed';

type Props = {
  entry: HistoryEntry;
  languages: Language[];
  backendUrlOverride: string | null;
};

/** One History entry: a translation (one tab per target language) or a
 * saved conversation. */
export function HistoryDetail({ entry, languages, backendUrlOverride }: Props) {
  const t = useT();
  const capabilities = useCapabilities(backendUrlOverride);
  const [active, setActive] = useState(0);
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');

  if (entry.kind === 'conversation' && entry.conversation) {
    return (
      <View>
        <Text style={[styles.meta, { color: mutedText }]}>{entry.targetLanguage}</Text>
        {entry.conversation.map((turn, index) => (
          <View
            key={index}
            style={[
              styles.bubble,
              { backgroundColor: card, borderColor: border },
              turn.speaker === 'top' ? styles.left : styles.right,
            ]}>
            <Text style={[styles.original, { color: mutedText }]}>{turn.original}</Text>
            <Text style={[styles.translation, { color: text }]}>{turn.translation}</Text>
            <Text style={[styles.direction, { color: mutedText }]}>
              → {turn.toLanguage}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  const results = entry.results ?? [entry.result];
  const shown = results[active] ?? results[0];
  const bcp47 =
    languages.find((l) => l.name === shown.target_language)?.bcp47 ??
    (active === 0 ? entry.targetBcp47 : 'en-IN');

  return (
    <View>
      <Text style={[styles.inputLabel, { color: mutedText }]}>{t('history.original')}</Text>
      <Text selectable style={[styles.input, { color: text }]}>
        {entry.inputText}
      </Text>
      {results.length > 1 && (
        <View style={styles.tabs}>
          {results.map((r, index) => (
            <Pressable
              key={r.target_language}
              onPress={() => setActive(index)}
              accessibilityRole="tab"
              accessibilityState={{ selected: index === active }}
              style={[styles.tab, { borderColor: index === active ? tint : border }]}>
              <Text style={{ color: index === active ? tint : mutedText, fontWeight: '700' }}>
                {r.target_language}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <ResultCard
        key={`${entry.id}-${shown.target_language}`}
        result={shown}
        targetBcp47={bcp47}
        inputText={entry.inputText}
        backendUrlOverride={backendUrlOverride}
        capabilities={capabilities}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  meta: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  bubble: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    maxWidth: '88%',
  },
  left: {
    alignSelf: 'flex-start',
  },
  right: {
    alignSelf: 'flex-end',
  },
  original: {
    fontSize: 13,
  },
  translation: {
    fontSize: 17,
    lineHeight: 24,
    marginTop: 4,
  },
  direction: {
    fontSize: 11,
    marginTop: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 4,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  tab: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
  },
});
