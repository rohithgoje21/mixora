import { ScrollView, StyleSheet, Text, View } from 'react-native';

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
  const mutedText = useThemeColor({}, 'mutedText');

  if (languages.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: mutedText }]}>Detected languages</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {languages.map((language) => (
          <LanguageChip
            key={language}
            language={language}
            selected={selected === language}
            dimmed={selected !== null && selected !== language}
            note={englishLetters?.includes(language) ? 'English letters' : undefined}
            onPress={() => onSelect(selected === language ? null : language)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
  },
  heading: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
});
