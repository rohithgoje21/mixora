import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getLanguages, translate } from '@/src/api/client';
import type { Language } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { useThemeColor } from '@/src/components/Themed';
import { ConversationHalf, type HalfMessage } from '@/src/conversation/ConversationHalf';
import { otherSide, type Side } from '@/src/conversation/sides';
import { useCapabilities } from '@/src/hooks/useCapabilities';
import { t as translateNow, useT } from '@/src/i18n';
import { addConversationEntry } from '@/src/storage/history';
import { DEFAULT_SETTINGS, getSettings, updateSettings } from '@/src/storage/settings';
import type { ConversationTurn } from '@/src/storage/types';
import { DAILY_LIMIT, hasReachedDailyLimit, recordTranslation } from '@/src/storage/usage';
import { speakText, stopSpeaking } from '@/src/utils/speech';
import { useVoiceCapture } from '@/src/voice/useVoiceCapture';

const MAX_TEXT_LENGTH = 5000;
const NO_MESSAGES: Record<Side, HalfMessage | null> = { top: null, bottom: null };

type Languages = { top: string; bottom: string };

export default function ConversationScreen() {
  useKeepAwake();
  const t = useT();
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');

  const caps = useCapabilities();
  const capture = useVoiceCapture();

  const [languages, setLanguages] = useState<Language[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [backendUrl, setBackendUrl] = useState<string | null>(null);
  const [langs, setLangs] = useState<Languages>(DEFAULT_SETTINGS.conversationLanguages);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [speaker, setSpeaker] = useState<Side | null>(null);
  const [translating, setTranslating] = useState(false);
  const [messages, setMessages] = useState(NO_MESSAGES);
  const [mixed, setMixed] = useState<Record<Side, boolean>>({ top: false, bottom: false });
  const [pickerFor, setPickerFor] = useState<Side | null>(null);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Bumped by "Clear" so a translation still in flight doesn't land in the new conversation.
  const generation = useRef(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const settings = await getSettings();
      if (!alive) return;
      setLangs(settings.conversationLanguages);
      setBackendUrl(settings.backendUrlOverride);
      try {
        const list = await getLanguages(settings.backendUrlOverride);
        if (alive) setLanguages(list);
      } catch (err) {
        if (alive) {
          setLoadError(
            err instanceof ApiError ? err.message : translateNow('conversation.loadFailed')
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  useEffect(() => () => stopSpeaking(), []);

  const ready = languages.length > 0;
  const busy = capture.isBusy || translating;

  function setMessage(side: Side, message: HalfMessage | null) {
    setMessages((current) => ({ ...current, [side]: message }));
  }

  function micDisabled(side: Side): boolean {
    if (!ready) return true;
    if (speaker === side && capture.isCapturing) return false; // it's the Stop button
    return busy;
  }

  function messageFor(side: Side): HalfMessage | null {
    if (speaker === side && capture.status === 'error' && capture.error) {
      return { text: capture.error.message, isError: true };
    }
    return messages[side];
  }

  async function translateTurn(side: Side, spoken: string) {
    const other = otherSide(side);
    const from = langs[side];
    const to = langs[other];
    const gen = generation.current;
    setTranslating(true);
    try {
      if (await hasReachedDailyLimit(1)) {
        setMessage(side, {
          text: t('screens.limitReached', { limit: DAILY_LIMIT }),
          isError: true,
        });
        return;
      }
      const result = await translate(spoken.slice(0, MAX_TEXT_LENGTH), to, backendUrl);
      await recordTranslation(1);
      if (gen !== generation.current) return;
      setTurns((current) => [
        ...current,
        { speaker: side, original: spoken, translation: result.translation, fromLanguage: from, toLanguage: to },
      ]);
      setSaved(false);
      const target = languages.find((l) => l.name === to);
      const speech = await speakText(result.translation, target?.bcp47 ?? 'en-IN', to);
      if (!speech.ok && gen === generation.current) {
        setMessage(other, { text: speech.message, isError: false });
      }
    } catch (err) {
      if (gen !== generation.current) return;
      setMessage(side, {
        text: err instanceof ApiError ? err.message : t('common.somethingWrong'),
        isError: true,
      });
    } finally {
      setTranslating(false);
    }
  }

  function handleMic(side: Side) {
    if (speaker === side && capture.isCapturing) {
      capture.stop();
      return;
    }
    if (busy || !ready) return;
    stopSpeaking();
    setSpeaker(side);
    setMessages(NO_MESSAGES);
    setNotice(null);
    const language = languages.find((l) => l.name === langs[side]);
    capture.start({
      mode: mixed[side] && caps.transcribe ? 'mixed' : 'quick',
      lang: language?.bcp47,
      languageLabel: langs[side],
      // Finish when they pause, like an interpreter; they can also tap Stop.
      continuous: false,
      onFinished: ({ text: spoken }) => {
        void translateTurn(side, spoken);
      },
    });
  }

  function handleSelectLanguage(name: string) {
    if (!pickerFor) return;
    const next = { ...langs, [pickerFor]: name };
    setLangs(next);
    setMessages(NO_MESSAGES);
    updateSettings({ conversationLanguages: next });
  }

  async function saveConversation(): Promise<boolean> {
    try {
      await addConversationEntry(turns, langs);
      setSaved(true);
      setNotice(t('conversation.savedToHistory'));
      return true;
    } catch {
      setNotice(t('conversation.saveFailed'));
      return false;
    }
  }

  function clearConversation() {
    generation.current += 1;
    capture.cancel();
    stopSpeaking();
    setTurns([]);
    setMessages(NO_MESSAGES);
    setSpeaker(null);
    setSaved(false);
    setNotice(null);
  }

  function handleClear() {
    Alert.alert(t('conversation.clearTitle'), t('conversation.clearMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('conversation.clear'), style: 'destructive', onPress: clearConversation },
    ]);
  }

  function leave() {
    capture.cancel();
    stopSpeaking();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function handleClose() {
    if (turns.length === 0 || saved) {
      leave();
      return;
    }
    Alert.alert(t('conversation.leaveTitle'), t('conversation.leaveMessage'), [
      { text: t('conversation.stay'), style: 'cancel' },
      {
        text: t('conversation.saveAndLeave'),
        onPress: async () => {
          if (await saveConversation()) leave();
        },
      },
      { text: t('conversation.leave'), style: 'destructive', onPress: leave },
    ]);
  }

  function renderHalf(side: Side) {
    return (
      <ConversationHalf
        side={side}
        language={langs[side]}
        otherLanguage={langs[otherSide(side)]}
        turns={turns}
        capture={capture}
        isSpeaker={speaker === side}
        busy={busy}
        translating={translating}
        micDisabled={micDisabled(side)}
        mixed={mixed[side]}
        showMixedToggle={caps.transcribe}
        message={messageFor(side)}
        onPressLanguage={() => setPickerFor(side)}
        onPressMic={() => handleMic(side)}
        onToggleMixed={() => setMixed((current) => ({ ...current, [side]: !current[side] }))}
      />
    );
  }

  const canSave = turns.length > 0 && !saved && !busy;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['top', 'bottom']}>
      {renderHalf('top')}

      <View style={[styles.middleBar, { borderColor: border, backgroundColor: card }]}>
        <Pressable
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel={t('conversation.closeA11y')}
          style={styles.barButton}
          hitSlop={4}>
          <Ionicons name="close" size={24} color={text} />
        </Pressable>
        <Text
          style={[styles.barTitle, { color: notice ? tint : mutedText }]}
          numberOfLines={1}
          accessibilityLiveRegion="polite">
          {notice ?? t('conversation.title')}
        </Text>
        <Pressable
          onPress={() => void saveConversation()}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityLabel={t('conversation.saveA11y')}
          accessibilityState={{ disabled: !canSave }}
          style={[styles.barButton, styles.barTextButton, !canSave && styles.disabled]}>
          <Ionicons name={saved ? 'checkmark-done' : 'bookmark-outline'} size={20} color={tint} />
          <Text style={[styles.barLabel, { color: tint }]}>{saved ? t('conversation.saved') : t('conversation.save')}</Text>
        </Pressable>
        <Pressable
          onPress={handleClear}
          disabled={turns.length === 0}
          accessibilityRole="button"
          accessibilityLabel={t('conversation.clearA11y')}
          accessibilityState={{ disabled: turns.length === 0 }}
          style={[styles.barButton, styles.barTextButton, turns.length === 0 && styles.disabled]}>
          <Ionicons name="trash-outline" size={20} color={danger} />
          <Text style={[styles.barLabel, { color: danger }]}>{t('conversation.clear')}</Text>
        </Pressable>
      </View>

      {renderHalf('bottom')}

      {!ready && (
        <View style={[styles.loadingOverlay, { backgroundColor: background }]}>
          {loadError ? (
            <>
              <Text style={[styles.loadError, { color: danger }]}>{loadError}</Text>
              <Pressable
                onPress={() => {
                  setLoadError(null);
                  setReloadKey((k) => k + 1);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('conversation.retryA11y')}
                style={[styles.retryButton, { backgroundColor: primaryFill }]}>
                <Text style={styles.retryLabel}>{t('common.retry')}</Text>
              </Pressable>
              <Pressable
                onPress={leave}
                accessibilityRole="button"
                accessibilityLabel={t('conversation.goBackA11y')}
                style={styles.backButton}>
                <Text style={[styles.barLabel, { color: tint }]}>{t('conversation.goBack')}</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color={tint} size="large" accessibilityLabel={t('conversation.loadingA11y')} />
          )}
        </View>
      )}

      <LanguagePickerModal
        title={t('conversation.pickerTitle')}
        visible={pickerFor !== null}
        languages={languages}
        selected={pickerFor ? langs[pickerFor] : ''}
        onSelect={handleSelectLanguage}
        onClose={() => setPickerFor(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  middleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    minHeight: 52,
  },
  barButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barTextButton: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
  },
  barTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    marginHorizontal: 6,
  },
  barLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadError: {
    fontSize: 15,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 48,
    minWidth: 140,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  backButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
});
