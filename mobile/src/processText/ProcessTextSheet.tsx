import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { closeProcessText, replaceText, type ProcessTextProps } from 'process-text-action';

import { getLanguages } from '@/src/api/client';
import type { Language, TranslateResult } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { ResultCard } from '@/src/components/ResultCard';
import { ToastHost } from '@/src/components/Toast';
import { useThemeColor } from '@/src/components/Themed';
import { ThemePreferenceProvider } from '@/src/hooks/ThemePreferenceContext';
import { loadAppLanguage, useT } from '@/src/i18n';
import { getSettings } from '@/src/storage/settings';
import { DAILY_LIMIT } from '@/src/storage/usage';
import { MAX_INPUT_LENGTH, translateAndSave } from '@/src/translation/translateAndSave';

type Status = 'loading' | 'success' | 'error' | 'limit-reached';

/**
 * Root component for Android's "Translate with Mixora" text-selection
 * action. Rendered by ProcessTextActivity as a sheet over the other app --
 * outside Expo Router, so it brings its own providers.
 */
export function ProcessTextSheet(props: ProcessTextProps) {
  useEffect(() => {
    loadAppLanguage();
  }, []);

  return (
    <SafeAreaProvider>
      <ThemePreferenceProvider>
        <Sheet
          text={props.text ?? ''}
          readOnly={props.readOnly ?? true}
          fromClipboard={props.fromClipboard ?? false}
        />
      </ThemePreferenceProvider>
    </SafeAreaProvider>
  );
}

function Sheet({ text: initialText, readOnly, fromClipboard }: ProcessTextProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');

  // From the Quick Settings tile the text is whatever was copied. Android
  // only lets the app in front read the clipboard, so read it after the
  // sheet is showing, and retry briefly in case focus arrives late.
  const [selectedText, setSelectedText] = useState(fromClipboard ? '' : initialText);
  const [textReady, setTextReady] = useState(!fromClipboard);
  useEffect(() => {
    if (!fromClipboard) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function read(attempt: number) {
      const value = await Clipboard.getStringAsync().catch(() => '');
      if (cancelled) return;
      if (!value.trim() && attempt < 3) {
        timer = setTimeout(() => read(attempt + 1), 300);
        return;
      }
      setSelectedText(value);
      setTextReady(true);
    }
    timer = setTimeout(() => read(0), 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fromClipboard]);

  const isEmpty = !selectedText.trim();
  const isTooLong = selectedText.length > MAX_INPUT_LENGTH;

  const [targetLanguage, setTargetLanguage] = useState<string | null>(null);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [backendUrlOverride, setBackendUrlOverride] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [status, setStatus] = useState<Status>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<TranslateResult | null>(null);
  const [historyId, setHistoryId] = useState<string | undefined>(undefined);
  // Ignores a slower, older response after the user switches language.
  const latestRequest = useRef(0);

  // Languages load before the first translation so History gets the right
  // speech code for the target language.
  useEffect(() => {
    (async () => {
      const settings = await getSettings();
      setBackendUrlOverride(settings.backendUrlOverride);
      try {
        setLanguages(await getLanguages(settings.backendUrlOverride));
      } catch {
        // The translation request below reports the connection problem.
      }
      setTargetLanguage(settings.defaultLanguage);
    })();
  }, []);

  // Translates straight away, then again whenever the user picks another language.
  const translateInto = useEffectEvent((language: string) => {
    if (!isEmpty && !isTooLong) runTranslation(language);
  });
  useEffect(() => {
    if (targetLanguage && textReady) translateInto(targetLanguage);
  }, [targetLanguage, textReady]);

  const targetBcp47 = languages.find((l) => l.name === targetLanguage)?.bcp47 ?? 'en-IN';

  async function runTranslation(language: string) {
    const requestId = ++latestRequest.current;
    setStatus('loading');
    setErrorMessage(null);
    const outcome = await translateAndSave({
      text: selectedText,
      targetLanguages: [language],
      targetBcp47: languages.find((l) => l.name === language)?.bcp47 ?? 'en-IN',
      backendUrlOverride,
    });
    if (requestId !== latestRequest.current) return;
    if (outcome.status === 'success') {
      setResult(outcome.result);
      setHistoryId(outcome.historyId);
    }
    if (outcome.status === 'error') setErrorMessage(outcome.message);
    setStatus(outcome.status);
  }

  async function openInMixora() {
    // Built by hand: React Native's URLSearchParams is only partly implemented.
    let query = `text=${encodeURIComponent(selectedText.slice(0, MAX_INPUT_LENGTH))}`;
    if (targetLanguage) query += `&target=${encodeURIComponent(targetLanguage)}`;
    try {
      await Linking.openURL(`mixora:///?${query}`);
    } finally {
      closeProcessText();
    }
  }

  const canReplace = !readOnly && status === 'success' && !!result;

  return (
    <View style={styles.root}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => closeProcessText()}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
      />

      <View
        style={[
          styles.sheet,
          { backgroundColor: background, paddingBottom: insets.bottom + 16 },
        ]}>
        <View style={[styles.handle, { backgroundColor: border }]} />

        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: text }]}>Mixora</Text>
          <Pressable
            onPress={() => closeProcessText()}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={12}
            style={styles.iconButton}>
            <Ionicons name="close" size={24} color={mutedText} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={[styles.selectedBox, { backgroundColor: card, borderColor: border }]}>
            <Text style={[styles.selectedText, { color: mutedText }]} numberOfLines={4}>
              {!textReady
                ? t('sheet.reading')
                : isEmpty
                  ? fromClipboard
                    ? t('sheet.nothingCopied')
                    : t('sheet.noText')
                  : selectedText}
            </Text>
          </View>

          {isTooLong ? (
            <View style={[styles.messageBox, { borderColor: border }]}>
              <Text style={{ color: text }}>
                {t('sheet.tooLong', {
                  length: selectedText.length.toLocaleString(),
                  max: MAX_INPUT_LENGTH.toLocaleString(),
                })}
              </Text>
            </View>
          ) : isEmpty ? null : (
            <>
              <Pressable
                onPress={() => setPickerOpen(true)}
                disabled={!targetLanguage}
                accessibilityRole="button"
                accessibilityLabel={t('sheet.targetLanguage', {
                  language: targetLanguage ?? t('sheet.loadingShort'),
                })}
                style={[styles.languageButton, { borderColor: border, backgroundColor: card }]}>
                <Text style={[styles.languageLabel, { color: text }]} numberOfLines={1}>
                  {t('sheet.translateInto')}{' '}
                  <Text style={{ fontWeight: '700' }}>{targetLanguage ?? '...'}</Text>
                </Text>
                <Ionicons name="chevron-down" size={18} color={mutedText} />
              </Pressable>

              {status === 'loading' && (
                <View style={styles.loading}>
                  <ActivityIndicator color={tint} />
                  <Text style={{ color: mutedText, marginTop: 8 }}>{t('sheet.translating')}</Text>
                </View>
              )}

              {status === 'limit-reached' && (
                <View style={[styles.messageBox, { borderColor: border }]}>
                  <Text style={{ color: mutedText }}>
                    {t('sheet.limitReached', { limit: DAILY_LIMIT })}
                  </Text>
                </View>
              )}

              {status === 'error' && (
                <View style={[styles.messageBox, { borderColor: danger }]}>
                  <Text style={{ color: danger }}>{errorMessage}</Text>
                  <Pressable
                    onPress={() => targetLanguage && runTranslation(targetLanguage)}
                    accessibilityRole="button"
                    style={styles.retryButton}>
                    <Text style={{ color: tint, fontWeight: '700' }}>{t('common.retry')}</Text>
                  </Pressable>
                </View>
              )}

              {status === 'success' && result && (
                <ResultCard
                  key={historyId}
                  historyId={historyId}
                  result={result}
                  targetBcp47={targetBcp47}
                  inputText={selectedText}
                  backendUrlOverride={backendUrlOverride}
                />
              )}
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {canReplace && (
            <Pressable
              onPress={() => result && replaceText(result.translation)}
              accessibilityRole="button"
              style={[styles.primaryButton, { backgroundColor: primaryFill }]}>
              <Ionicons name="swap-horizontal" size={18} color="#fff" />
              <Text style={styles.primaryLabel}>{t('sheet.replace')}</Text>
            </Pressable>
          )}
          {!isEmpty && (
            <Pressable
              onPress={openInMixora}
              accessibilityRole="button"
              style={[styles.secondaryButton, { borderColor: border }]}>
              <Ionicons name="open-outline" size={18} color={tint} />
              <Text style={[styles.secondaryLabel, { color: tint }]}>{t('sheet.openInMixora')}</Text>
            </Pressable>
          )}
        </View>
      </View>

      <LanguagePickerModal
        visible={pickerOpen}
        languages={languages}
        selected={targetLanguage ?? ''}
        onSelect={setTargetLanguage}
        onClose={() => setPickerOpen(false)}
      />
      <ToastHost bottomOffset={96} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  selectedBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
  },
  selectedText: {
    fontSize: 14,
    lineHeight: 20,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginTop: 12,
    minHeight: 48,
  },
  languageLabel: {
    fontSize: 15,
    flexShrink: 1,
    marginRight: 8,
  },
  loading: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  messageBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  retryButton: {
    marginTop: 8,
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  footer: {
    gap: 10,
    paddingTop: 12,
  },
  primaryButton: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
});
