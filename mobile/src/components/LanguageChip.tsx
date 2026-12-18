import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getLanguageColor } from '@/src/constants/languageColors';
import { useT } from '@/src/i18n';
import { useColorScheme } from './useColorScheme';

type Props = {
  language: string;
  onPress?: () => void;
  selected?: boolean;
  dimmed?: boolean;
  // Shown after the name, e.g. "English letters" for Tenglish.
  note?: string;
};

export function LanguageChip({ language, onPress, selected, dimmed, note }: Props) {
  const t = useT();
  const scheme = useColorScheme();
  const colors = getLanguageColor(language, scheme);

  const Wrapper = onPress ? Pressable : View;

  return (
    <Wrapper
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={
        onPress ? t('results.filterBy', { language }) : note ? `${language}, ${note}` : language
      }
      hitSlop={6}
      style={[
        styles.chip,
        { backgroundColor: colors.background },
        selected && { borderColor: colors.dot, borderWidth: 2 },
        dimmed && styles.dimmed,
      ]}>
      <View style={[styles.dot, { backgroundColor: colors.dot }]} />
      <Text style={[styles.label, { color: colors.foreground }]} numberOfLines={1}>
        {language}
        {note ? <Text style={styles.note}> · {note}</Text> : null}
      </Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    marginRight: 8,
    minHeight: 32,
    maxWidth: '100%',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  note: {
    fontWeight: '400',
  },
  dimmed: {
    opacity: 0.4,
  },
});
