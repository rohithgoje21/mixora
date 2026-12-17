import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { HistoryEntry } from '@/src/storage/types';
import { useThemeColor } from './Themed';

type Props = {
  entry: HistoryEntry;
  onPress: () => void;
  onLongPress: () => void;
  onToggleFavourite: () => void;
};

function firstLine(text: string): string {
  const line = text.split(/\r?\n/)[0].trim();
  return line.length > 80 ? `${line.slice(0, 80)}...` : line;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function HistoryRow({ entry, onPress, onLongPress, onToggleFavourite }: Props) {
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`Translation to ${entry.targetLanguage} from ${formatDate(entry.createdAt)}`}
      style={[styles.row, { borderColor: border }]}>
      <View style={styles.main}>
        <Text style={[styles.inputLine, { color: text }]} numberOfLines={1}>
          {firstLine(entry.inputText)}
        </Text>
        <Text style={[styles.meta, { color: mutedText }]}>
          {entry.kind === 'conversation' ? 'Conversation · ' : ''}
          {entry.targetLanguage} · {formatDate(entry.createdAt)}
        </Text>
      </View>
      <Pressable
        onPress={onToggleFavourite}
        accessibilityRole="button"
        accessibilityLabel={entry.favourite ? 'Remove from favourites' : 'Add to favourites'}
        hitSlop={8}
        style={styles.star}>
        <Ionicons
          name={entry.favourite ? 'star' : 'star-outline'}
          size={22}
          color={entry.favourite ? tint : mutedText}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: {
    flex: 1,
    paddingRight: 8,
  },
  inputLine: {
    fontSize: 15,
    fontWeight: '600',
  },
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
  star: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
