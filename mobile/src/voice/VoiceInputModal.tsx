import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Language } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { useThemeColor } from '@/src/components/Themed';
import { useT } from '@/src/i18n';
import { useCapabilities } from '@/src/hooks/useCapabilities';
import { getSettings, updateSettings } from '@/src/storage/settings';
import { MicPermissionNote } from './MicPermissionNote';
import { formatSeconds, RecordingIndicator } from './RecordingIndicator';
import { findLanguageByBcp47, phoneLocale } from './speechLanguage';
import { useVoiceCapture, type VoiceMode } from './useVoiceCapture';

type Props = {
  visible: boolean;
  onClose: () => void;
  onDone: (text: string) => void;
  languages: Language[];
};

/**
 * "Speak to type" sheet. Quick mode uses the phone's recognizer in one
 * language with live words; Mixed mode records up to 60 s and lets the server
 * write out speech that switches languages. The text goes back to the caller
 * so the user can fix it before translating.
 */
export function VoiceInputModal({ visible, onClose, onDone, languages }: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent navigationBarTranslucent 
      animationType="slide"
      onRequestClose={onClose}>
      {/* Mounted only while open, so closing always stops the microphone. */}
      {visible && <VoiceInputSheet onClose={onClose} onDone={onDone} languages={languages} />}
    </Modal>
  );
}

function VoiceInputSheet({ onClose, onDone, languages }: Omit<Props, 'visible'>) {
  const t = useT();
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const insets = useSafeAreaInsets();

  const caps = useCapabilities();
  const capture = useVoiceCapture();
  const [chosenMode, setChosenMode] = useState<VoiceMode>('quick');
  const [speechLanguage, setSpeechLanguage] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    getSettings().then((settings) => {
      if (alive) setSpeechLanguage(settings.speechLanguage);
    });
    return () => {
      alive = false;
    };
  }, []);

  const mode: VoiceMode = caps.transcribe ? chosenMode : 'quick';
  const quickBcp47 = speechLanguage ?? phoneLocale();
  const quickLanguage = findLanguageByBcp47(languages, quickBcp47);
  const quickLabel = quickLanguage
    ? speechLanguage
      ? quickLanguage.name
      : t('voice.phoneLanguageNamed', { name: quickLanguage.name })
    : t('voice.phoneLanguageCode', { code: quickBcp47 });

  const busy = capture.isBusy;
  const canUse = capture.status === 'done' && capture.transcript.length > 0;

  function handleSelectLanguage(name: string) {
    const language = languages.find((l) => l.name === name);
    if (!language) return;
    setSpeechLanguage(language.bcp47);
    updateSettings({ speechLanguage: language.bcp47 });
  }

  function handleMic() {
    if (capture.isCapturing) {
      capture.stop();
      return;
    }
    if (busy) return;
    capture.start({
      mode,
      lang: quickBcp47,
      languageLabel: quickLanguage?.name ?? t('voice.thisLanguage'),
    });
  }

  function handleCancel() {
    capture.cancel();
    onClose();
  }

  function handleUse() {
    if (canUse) onDone(capture.transcript);
  }

  function chooseMode(next: VoiceMode) {
    if (busy || next === chosenMode) return;
    capture.cancel();
    setChosenMode(next);
  }

  const placeholder =
    capture.status === 'recording'
      ? t('voice.placeholderRecording')
      : mode === 'quick'
        ? t('voice.placeholderQuick')
        : t('voice.placeholderMixed');

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.backdrop}
        onPress={busy ? undefined : handleCancel}
        accessibilityLabel={t('voice.close')}>
        <View />
      </Pressable>
      <View style={[styles.sheet, { backgroundColor: background, paddingBottom: 16 + insets.bottom }]}>
        <View style={[styles.header, { borderColor: border }]}>
          <Text style={[styles.title, { color: text }]}>{t('voice.title')}</Text>
          <Pressable
            onPress={handleCancel}
            accessibilityRole="button"
            accessibilityLabel={t('voice.close')}
            style={styles.iconButton}
            hitSlop={8}>
            <Ionicons name="close" size={24} color={mutedText} />
          </Pressable>
        </View>

        <View style={styles.body}>
          {caps.transcribe ? (
            <View style={[styles.segment, { borderColor: border, backgroundColor: card }]}>
              {(['quick', 'mixed'] as const).map((option) => {
                const selected = mode === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => chooseMode(option)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: busy }}
                    accessibilityLabel={
                      option === 'quick' ? t('voice.quickLabel') : t('voice.mixedLabel')
                    }
                    style={[styles.segmentButton, selected && { backgroundColor: primaryFill }]}>
                    <Text style={[styles.segmentLabel, { color: selected ? '#fff' : text }]}>
                      {option === 'quick' ? t('voice.quick') : t('voice.mixed')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={[styles.note, { color: mutedText }]}>
              {t('voice.noMixed')}
            </Text>
          )}

          <Text style={[styles.note, { color: mutedText }]}>
            {mode === 'quick' ? t('voice.quickNote') : t('voice.mixedNote')}
          </Text>

          {mode === 'quick' && (
            <Pressable
              onPress={() => setPickerOpen(true)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t('voice.spokenLabel', { language: quickLabel })}
              style={[
                styles.languageButton,
                { borderColor: border, backgroundColor: card },
                busy && styles.disabled,
              ]}>
              <Text style={[styles.languageLabel, { color: text }]} numberOfLines={1}>
                {t('voice.speaking')}<Text style={styles.bold}>{quickLabel}</Text>
              </Text>
              <Ionicons name="chevron-down" size={18} color={mutedText} />
            </Pressable>
          )}

          <ScrollView
            style={[styles.transcriptBox, { borderColor: border, backgroundColor: card }]}
            contentContainerStyle={styles.transcriptContent}>
            {capture.transcript ? (
              <Text style={[styles.transcript, { color: text }]} selectable>
                {capture.transcript}
              </Text>
            ) : (
              <Text style={[styles.transcript, { color: mutedText }]}>{placeholder}</Text>
            )}
          </ScrollView>

          <View style={styles.statusRow}>
            {capture.status === 'listening' && <RecordingIndicator label={t('voice.listening')} />}
            {capture.status === 'recording' && (
              <RecordingIndicator
                label={t('voice.recording', {
                  elapsed: formatSeconds(capture.elapsed),
                  max: formatSeconds(capture.maxSeconds),
                })}
              />
            )}
            {(capture.status === 'starting' ||
              capture.status === 'stopping' ||
              capture.status === 'transcribing') && (
              <View style={styles.inline}>
                <ActivityIndicator color={tint} />
                <Text style={[styles.note, { color: mutedText }]}>
                  {capture.status === 'starting'
                    ? t('voice.starting')
                    : capture.status === 'stopping'
                      ? t('voice.finishing')
                      : t('voice.transcribing')}
                </Text>
              </View>
            )}
            {capture.status === 'done' && capture.detectedLanguage && (
              <Text style={[styles.note, { color: mutedText }]}>
                {t('voice.detected', { language: capture.detectedLanguage })}
              </Text>
            )}
          </View>

          {capture.status === 'error' && capture.error && capture.error.kind !== 'permission' && (
            <View style={[styles.errorBox, { borderColor: danger }]}>
              <Text style={{ color: danger }}>{capture.error.message}</Text>
            </View>
          )}

          <MicPermissionNote permission={capture.permission} />

          <View style={styles.micArea}>
            <Pressable
              onPress={handleMic}
              disabled={busy && !capture.isCapturing}
              accessibilityRole="button"
              accessibilityLabel={
                capture.isCapturing
                  ? t('voice.stop')
                  : mode === 'quick'
                    ? t('voice.startSpeaking')
                    : t('voice.startRecording')
              }
              style={[
                styles.micButton,
                { backgroundColor: capture.isCapturing ? danger : primaryFill },
                busy && !capture.isCapturing && styles.disabled,
              ]}>
              <Ionicons name={capture.isCapturing ? 'stop' : 'mic'} size={38} color="#fff" />
            </Pressable>
            <Text style={[styles.micLabel, { color: text }]}>
              {capture.isCapturing
                ? t('voice.stop')
                : capture.status === 'done' || capture.status === 'error'
                  ? t('voice.speakAgain')
                  : t('voice.tapToSpeak')}
            </Text>
          </View>

          <View style={styles.footer}>
            <Pressable
              onPress={handleCancel}
              accessibilityRole="button"
              accessibilityLabel={t('common.cancel')}
              style={[styles.footerButton, { borderColor: border }]}>
              <Text style={[styles.footerLabel, { color: text }]}>{t('common.cancel')}</Text>
            </Pressable>
            <Pressable
              onPress={handleUse}
              disabled={!canUse}
              accessibilityRole="button"
              accessibilityLabel={t('voice.useText')}
              accessibilityState={{ disabled: !canUse }}
              style={[
                styles.footerButton,
                { backgroundColor: primaryFill, borderColor: primaryFill },
                !canUse && styles.disabled,
              ]}>
              <Text style={[styles.footerLabel, { color: '#fff' }]}>{t('voice.useText')}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <LanguagePickerModal
        title={t('voice.pickerTitle')}
        visible={pickerOpen}
        languages={languages}
        selected={quickLanguage?.name ?? ''}
        onSelect={handleSelectLanguage}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  segment: {
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  languageLabel: {
    fontSize: 15,
    flexShrink: 1,
    marginRight: 8,
  },
  bold: {
    fontWeight: '700',
  },
  transcriptBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    minHeight: 110,
    maxHeight: 200,
  },
  transcriptContent: {
    padding: 14,
  },
  transcript: {
    fontSize: 17,
    lineHeight: 24,
  },
  statusRow: {
    minHeight: 24,
    justifyContent: 'center',
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
  },
  micArea: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  micButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
  },
  footerButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
  },
});
