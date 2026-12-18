import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useThemeColor } from '@/src/components/Themed';

type Props = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  // Filled with the tint colour; otherwise an outlined button.
  primary?: boolean;
  disabled?: boolean;
};

/** A big, full-width button with an icon, used by the photo and document screens. */
export function ActionButton({ icon, label, onPress, primary, disabled }: Props) {
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const color = primary ? '#fff' : tint;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: primaryFill, borderColor: primaryFill }
          : { backgroundColor: card, borderColor: border },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[styles.label, { color }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  dimmed: { opacity: 0.6 },
});
