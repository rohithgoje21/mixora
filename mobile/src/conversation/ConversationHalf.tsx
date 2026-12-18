import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import { useT } from '@/src/i18n';
import type { ConversationTurn } from '@/src/storage/types';
import { MicPermissionNote } from '@/src/voice/MicPermissionNote';
import { formatSeconds, RecordingIndicator } from '@/src/voice/RecordingIndicator';
import type { VoiceCapture } from '@/src/voice/useVoiceCapture';
import { ChatBubble } from './ChatBubble';
import type { Side } from './sides';

export type HalfMessage = { text: string; isError: boolean };

type Props = {
  side: Side;
  language: string;
  otherLanguage: string;
  turns: ConversationTurn[];
  capture: VoiceCapture;
  /** This half's mic started the current capture/translation. */
  isSpeaker: boolean;
  /** Someone is speaking or a translation is running. */
  busy: boolean;
  translating: boolean;
  micDisabled: boolean;
  mixed: boolean;
  showMixedToggle: boolean;
  message: HalfMessage | null;
  onPressLanguage: () => void;
  onPressMic: () => void;
  onToggleMixed: () => void;
};

/** One person's half of the screen: their language, the chat as they read it, and their mic. */
export function ConversationHalf({
  side,
  language,
  otherLanguage,
  turns,
  capture,
  isSpeaker,
  busy,
  translating,
  micDisabled,
  mixed,
  showMixedToggle,
  message,
  onPressLanguage,
  onPressMic,
  onToggleMixed,
}: Props) {
  const t = useT();
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const scrollRef = useRef<ScrollViewInstance>(null);

  const capturing = isSpeaker && capture.isCapturing;
  const who = t(side === 'top' ? 'conversation.who.top' : 'conversation.who.bottom');

  function renderStatus() {
    if (isSpeaker && capture.status === 'listening') {
      return (
        <View style={styles.statusColumn}>
          <RecordingIndicator label={t('conversation.listening')} />
          {capture.transcript ? (
            <Text style={[styles.live, { color: text }]} numberOfLines={3}>
              {capture.transcript}
            </Text>
          ) : null}
        </View>
      );
    }
    if (isSpeaker && capture.status === 'recording') {
      return (
        <RecordingIndicator
          label={t('conversation.recording', {
            elapsed: formatSeconds(capture.elapsed),
            max: formatSeconds(capture.maxSeconds),
          })}
        />
      );
    }
    const working =
      (isSpeaker &&
        (capture.status === 'starting' ||
          capture.status === 'stopping' ||
          capture.status === 'transcribing')) ||
      translating;
    if (working) {
      const label = translating
        ? t('conversation.translating')
        : capture.status === 'transcribing'
          ? t('conversation.transcribing')
          : capture.status === 'starting'
            ? t('conversation.starting')
            : t('conversation.finishing');
      return (
        <View style={styles.inline}>
          <ActivityIndicator color={tint} />
          <Text style={[styles.statusText, { color: mutedText }]}>{label}</Text>
        </View>
      );
    }
    if (busy) {
      return (
        <Text style={[styles.statusText, { color: mutedText }]}>{t('conversation.otherSpeaking')}</Text>
      );
    }
    if (message) {
      return (
        <View style={styles.statusColumn}>
          <Text style={[styles.statusText, { color: message.isError ? danger : mutedText }]}>
            {message.text}
          </Text>
          {capture.permission === 'denied' && <MicPermissionNote permission="denied" compact />}
        </View>
      );
    }
    if (capture.permission !== 'granted') return <MicPermissionNote permission={capture.permission} />;
    return (
      <Text style={[styles.statusText, { color: mutedText }]}>{t('conversation.tapMic')}</Text>
    );
  }

  return (
    <View style={[styles.half, side === 'top' && styles.flipped]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onPressLanguage}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t('conversation.languageA11y', { who, language })}
          style={[
            styles.languageButton,
            { borderColor: border, backgroundColor: card },
            busy && styles.disabled,
          ]}>
          <Ionicons name="language-outline" size={18} color={tint} />
          <Text style={[styles.languageLabel, { color: text }]} numberOfLines={1}>
            {language}
          </Text>
          <Ionicons name="chevron-down" size={16} color={mutedText} />
        </Pressable>
        {showMixedToggle && (
          <Pressable
            onPress={onToggleMixed}
            disabled={busy}
            accessibilityRole="switch"
            accessibilityState={{ checked: mixed, disabled: busy }}
            accessibilityLabel={t('conversation.mixedA11y', { who })}
            style={[
              styles.mixedToggle,
              { borderColor: mixed ? tint : border, backgroundColor: mixed ? `${tint}22` : card },
              busy && styles.disabled,
            ]}>
            <Ionicons
              name={mixed ? 'checkbox' : 'square-outline'}
              size={18}
              color={mixed ? tint : mutedText}
            />
            <Text style={[styles.mixedLabel, { color: mixed ? tint : mutedText }]}>{t('conversation.mixed')}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.chat}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
        {turns.length === 0 ? (
          <Text style={[styles.empty, { color: mutedText }]}>
            {t('conversation.empty', { language, other: otherLanguage })}
          </Text>
        ) : (
          turns.map((turn, index) => <ChatBubble key={index} turn={turn} reader={side} />)
        )}
      </ScrollView>

      <View style={[styles.bottomRow, { borderColor: border }]}>
        <View style={styles.status}>{renderStatus()}</View>
        <Pressable
          onPress={onPressMic}
          disabled={micDisabled}
          accessibilityRole="button"
          accessibilityLabel={
            capturing
              ? t('conversation.stopA11y', { who })
              : t('conversation.speakA11y', { who })
          }
          accessibilityState={{ disabled: micDisabled }}
          style={[
            styles.micButton,
            { backgroundColor: capturing ? danger : primaryFill },
            micDisabled && styles.micDisabled,
          ]}>
          <Ionicons name={capturing ? 'stop' : 'mic'} size={34} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  half: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  flipped: {
    transform: [{ rotate: '180deg' }],
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  languageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  languageLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  mixedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  mixedLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  chat: {
    flex: 1,
    marginTop: 8,
  },
  chatContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingVertical: 4,
  },
  empty: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  status: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  statusColumn: {
    gap: 4,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 13,
    lineHeight: 18,
  },
  live: {
    fontSize: 15,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  micButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micDisabled: {
    opacity: 0.35,
  },
  disabled: {
    opacity: 0.5,
  },
});
