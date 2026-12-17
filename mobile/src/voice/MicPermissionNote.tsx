import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import type { MicPermission } from './useVoiceCapture';
import { MIC_DENIED_HELP, MIC_REASON } from './voiceMessages';

type Props = { permission: MicPermission; compact?: boolean };

/**
 * Before the first tap: why Mixora wants the microphone (shown alongside the
 * system prompt). After a denial: how to turn it back on.
 */
export function MicPermissionNote({ permission, compact }: Props) {
  const mutedText = useThemeColor({}, 'mutedText');
  const danger = useThemeColor({}, 'danger');
  const tint = useThemeColor({}, 'tint');

  if (permission === 'granted') return null;

  if (permission === 'unknown') {
    return (
      <View style={styles.row}>
        <Ionicons name="mic-outline" size={14} color={mutedText} />
        <Text style={[styles.text, { color: mutedText }]}>{MIC_REASON}</Text>
      </View>
    );
  }

  return (
    <View style={styles.denied}>
      {!compact && <Text style={[styles.text, { color: danger }]}>{MIC_DENIED_HELP}</Text>}
      <Pressable
        onPress={() => Linking.openSettings()}
        accessibilityRole="button"
        accessibilityLabel="Open app settings to allow the microphone"
        style={styles.settingsButton}
        hitSlop={8}>
        <Ionicons name="settings-outline" size={16} color={tint} />
        <Text style={[styles.settingsLabel, { color: tint }]}>Open settings</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    fontSize: 13,
    flexShrink: 1,
  },
  denied: {
    gap: 4,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    alignSelf: 'flex-start',
  },
  settingsLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
});
