import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from './Themed';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
  compact?: boolean;
  // Icon above the label, sharing a row equally with its neighbours.
  stacked?: boolean;
  // Shorter visible text; screen readers still hear `label`.
  shortLabel?: string;
};

/** A labelled icon button with a >=44px touch target and an accessible label. */
export function IconButton({ icon, label, onPress, color, compact, stacked, shortLabel }: Props) {
  const tint = useThemeColor({}, 'tint');
  const iconColor = color ?? tint;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        stacked && styles.stackedButton,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.content, stacked && styles.stackedContent]}>
        <Ionicons name={icon} size={20} color={iconColor} />
        {!compact && (
          <Text
            style={[styles.label, stacked && styles.stackedLabel, { color: iconColor }]}
            numberOfLines={stacked ? 2 : 1}
            adjustsFontSizeToFit={stacked}
            minimumFontScale={0.8}>
            {shortLabel ?? label}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pressed: {
    opacity: 0.6,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  stackedButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  stackedContent: {
    flexDirection: 'column',
    alignSelf: 'stretch',
    gap: 2,
  },
  stackedLabel: {
    fontSize: 12,
    lineHeight: 15,
    textAlign: 'center',
  },
});
