import { StyleSheet, Text, View } from 'react-native';

import { useT } from '@/src/i18n';
import { useThemeColor } from './Themed';
import { LanguageChip } from './LanguageChip';

type Props = {
  languages: string[];
  selected: string | null;
  onSelect: (language: string | null) => void;
  // Languages that were typed in English letters (Hinglish, Tenglish...).
  englishLetters?: string[];
};

export function DetectedLanguagesRow({ languages, selected, onSelect, englishLetters }: Props) {
  const t = useT();
  const mutedText = useThemeColor({}, 'mutedText');

  if (languages.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: mutedText }]}>{t('results.detectedLanguages')}</Text>
      <View style={styles.chips}>
        {languages.map((language) => (
          <LanguageChip
            key={language}
            language={language}
            selected={selected === language}
            dimmed={selected !== null && selected !== language}
            note={englishLetters?.includes(language) ? t('results.englishLetters') : undefined}
            onPress={() => onSelect(selected === language ? null : language)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  heading: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
});
