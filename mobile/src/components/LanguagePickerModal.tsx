import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import type { Language } from '@/src/api/types';
import { useThemeColor } from './Themed';

type Props = {
  visible: boolean;
  languages: Language[];
  selected: string;
  onSelect: (language: string) => void;
  onClose: () => void;
};

export function LanguagePickerModal({ visible, languages, selected, onSelect, onClose }: Props) {
  const background = useThemeColor({}, 'background');
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <View />
      </Pressable>
      <View style={[styles.sheet, { backgroundColor: background }]}>
        <View style={[styles.header, { borderColor: border }]}>
          <Text style={[styles.title, { color: text }]}>Translate into</Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.closeButton}
            hitSlop={8}>
            <Ionicons name="close" size={24} color={mutedText} />
          </Pressable>
        </View>
        <FlatList
          data={languages}
          keyExtractor={(item) => item.name}
          renderItem={({ item }) => {
            const isSelected = item.name === selected;
            return (
              <Pressable
                onPress={() => {
                  onSelect(item.name);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={[styles.row, { borderColor: border }]}>
                <Text style={[styles.rowLabel, { color: text }]}>
                  {item.name} · {item.native_name}
                </Text>
                {isSelected && <Ionicons name="checkmark" size={20} color={tint} />}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    maxHeight: '75%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
  },
  rowLabel: {
    fontSize: 16,
  },
});
