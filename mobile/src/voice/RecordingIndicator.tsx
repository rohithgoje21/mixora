import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import { useT } from '@/src/i18n';

type Props = { label: string };

/** A pulsing red dot with a label, shown while the microphone is on. */
export function RecordingIndicator({ label }: Props) {
  const t = useT();
  const danger = useThemeColor({}, 'danger');
  const text = useThemeColor({}, 'text');
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.25,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLabel={t('voice.micOn', { label })}>
      <Animated.View style={[styles.dot, { backgroundColor: danger, opacity }]} />
      <Text style={[styles.label, { color: text }]}>{label}</Text>
    </View>
  );
}

export function formatSeconds(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
});
