import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import { useT } from '@/src/i18n';

type Props = {
  label: string;
  // 0..1, or null for an indeterminate spinner.
  progress: number | null;
  onCancel: () => void;
};

/** "Translating part 3 of 7" with a progress bar and a Cancel button. */
export function ProgressCard({ label, progress, onCancel }: Props) {
  const t = useT();
  const text = useThemeColor({}, 'text');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');

  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
      <View style={styles.row}>
        {progress === null && <ActivityIndicator color={tint} />}
        <Text style={[styles.label, { color: text }]} accessibilityLiveRegion="polite">
          {label}
        </Text>
      </View>
      {progress !== null && (
        <View
          style={[styles.track, { backgroundColor: border }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
          <View
            style={[
              styles.fill,
              { backgroundColor: tint, width: `${Math.max(4, Math.round(progress * 100))}%` },
            ]}
          />
        </View>
      )}
      <Pressable
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel={t('common.cancel')}
        style={[styles.cancel, { borderColor: border }]}>
        <Text style={[styles.cancelLabel, { color: tint }]}>{t('common.cancel')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  cancel: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: { fontSize: 15, fontWeight: '700' },
});
