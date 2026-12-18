import { StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import { useT } from '@/src/i18n';
import type { ConversationTurn } from '@/src/storage/types';
import type { Side } from './sides';

type Props = { turn: ConversationTurn; reader: Side };

/** One turn: the translation large, what was actually said small underneath. */
export function ChatBubble({ turn, reader }: Props) {
  const t = useT();
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const tint = useThemeColor({}, 'tint');
  const mine = turn.speaker === reader;

  return (
    <View
      style={[
        styles.bubble,
        mine
          ? [styles.mine, { backgroundColor: `${tint}22`, borderColor: tint }]
          : [styles.theirs, { backgroundColor: card, borderColor: border }],
      ]}
      accessible
      accessibilityLabel={t('conversation.bubbleA11y', {
        speaker: mine ? t('conversation.youSaid') : t('conversation.theySaid'),
        original: turn.original,
        translation: turn.translation,
      })}>
      <Text style={[styles.translation, { color: text }]} selectable>
        {turn.translation}
      </Text>
      <Text style={[styles.original, { color: mutedText }]} selectable>
        {mine ? `${t('conversation.youSaid')} ` : ''}
        {turn.original}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '88%',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 4,
    gap: 4,
  },
  mine: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  theirs: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  translation: {
    fontSize: 19,
    lineHeight: 26,
    fontWeight: '600',
  },
  original: {
    fontSize: 13,
    lineHeight: 18,
  },
});
