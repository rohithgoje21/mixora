import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import { isRtlLanguage } from '@/src/constants/rtl';

type Props = { original: string; translation: string; target: string };

/** One paragraph of the result: the original (muted, smaller) above its translation. */
export const ResultParagraphRow = memo(function ResultParagraphRow({
  original,
  translation,
  target,
}: Props) {
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const rtl = isRtlLanguage(target);

  return (
    <View style={[styles.row, { borderColor: border }]}>
      <Text style={[styles.original, { color: mutedText }]} selectable>
        {original}
      </Text>
      <Text
        style={[
          styles.translation,
          { color: text },
          rtl && { writingDirection: 'rtl', textAlign: 'right' },
        ]}
        selectable>
        {translation}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  original: { fontSize: 13, lineHeight: 18 },
  translation: { fontSize: 16, lineHeight: 23 },
});
