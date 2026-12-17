import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useThemeColor } from './Themed';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
};

export function ReportModal({ visible, onClose, onSubmit }: Props) {
  const background = useThemeColor({}, 'background');
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function handleSubmit() {
    setStatus('sending');
    try {
      await onSubmit(reason);
      setStatus('sent');
      setTimeout(() => {
        setStatus('idle');
        setReason('');
        onClose();
      }, 1200);
    } catch {
      setStatus('error');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: background, borderColor: border }]}>
          <Text style={[styles.title, { color: text }]}>Report this translation</Text>
          <Text style={[styles.subtitle, { color: mutedText }]}>
            Tell us what's wrong (optional), so we can look into it.
          </Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="What's wrong with this translation?"
            placeholderTextColor={mutedText}
            style={[styles.input, { color: text, borderColor: border }]}
            multiline
            numberOfLines={3}
            maxLength={500}
            accessibilityLabel="Reason for reporting"
          />
          {status === 'sent' && <Text style={{ color: tint }}>Thanks, we'll look into it.</Text>}
          {status === 'error' && (
            <Text style={{ color: danger }}>Could not send the report. Try again.</Text>
          )}
          <View style={styles.row}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={styles.button}
              disabled={status === 'sending'}>
              <Text style={{ color: mutedText, fontWeight: '600' }}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              accessibilityRole="button"
              style={styles.button}
              disabled={status === 'sending'}>
              <Text style={{ color: tint, fontWeight: '700' }}>
                {status === 'sending' ? 'Sending...' : 'Submit'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
    marginTop: 4,
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});
