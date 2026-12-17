import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getLanguages } from '@/src/api/client';
import type { Language, TranslateResult } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { ResultCard } from '@/src/components/ResultCard';
import { useThemeColor } from '@/src/components/Themed';
import { getSettings } from '@/src/storage/settings';
import { DAILY_LIMIT } from '@/src/storage/usage';
import { MAX_INPUT_LENGTH, translateAndSave } from '@/src/translation/translateAndSave';

type Status = 'idle' | 'loading' | 'success' | 'error' | 'limit-reached';

export default function TranslateScreen() {
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');

  // Set by "Open in Mixora" from the text-selection sheet.
  const params = useLocalSearchParams<{ text?: string; target?: string }>();

  const [inputText, setInputText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  // A ref, not state: an in-flight refresh() must see it flip immediately
  // when a link has already chosen the target language.
  const defaultLanguageApplied = useRef(false);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [backendUrlOverride, setBackendUrlOverride] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<TranslateResult | null>(null);

  // Re-reads the backend URL and language list every time this tab gains
  // focus (so a change in Settings takes effect right away), but only
  // applies the default target language once, when the app opens.
  const refresh = useCallback(async () => {
    const settings = await getSettings();
    setBackendUrlOverride(settings.backendUrlOverride);
    if (!defaultLanguageApplied.current) {
      defaultLanguageApplied.current = true;
      setTargetLanguage(settings.defaultLanguage);
    }
    try {
      const list = await getLanguages(settings.backendUrlOverride);
      setLanguages(list);
    } catch {
      // The Translate button will surface the same connection error when pressed.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useEffect(() => {
    if (!params.text) return;
    const incomingText = params.text.slice(0, MAX_INPUT_LENGTH);
    const incomingTarget = params.target;
    // Consume the params so the same link can be opened again later.
    router.setParams({ text: undefined, target: undefined });
    setInputText(incomingText);
    if (incomingTarget) {
      defaultLanguageApplied.current = true;
      setTargetLanguage(incomingTarget);
    }
    runTranslation(incomingText, incomingTarget ?? targetLanguage);
  }, [params.text, params.target]);

  async function handlePaste() {
    const clipboardText = await Clipboard.getStringAsync();
    if (clipboardText) setInputText(clipboardText.slice(0, MAX_INPUT_LENGTH));
  }

  function handleClear() {
    setInputText('');
    setResult(null);
    setStatus('idle');
  }

  function handleTranslate() {
    if (inputText.trim()) runTranslation(inputText, targetLanguage);
  }

  async function runTranslation(textToTranslate: string, language: string) {
    setStatus('loading');
    setErrorMessage(null);
    // Read fresh: when a link opens the app cold, refresh() may not have
    // loaded the backend URL or the language list yet.
    const settings = await getSettings();
    const list = languages.length
      ? languages
      : await getLanguages(settings.backendUrlOverride).catch(() => []);
    const outcome = await translateAndSave({
      text: textToTranslate,
      targetLanguage: language,
      targetBcp47: list.find((l) => l.name === language)?.bcp47 ?? 'en-IN',
      backendUrlOverride: settings.backendUrlOverride,
    });
    if (outcome.status === 'success') setResult(outcome.result);
    if (outcome.status === 'error') setErrorMessage(outcome.message);
    setStatus(outcome.status);
  }

  const targetBcp47 =
    languages.find((l) => l.name === targetLanguage)?.bcp47 ?? 'en-IN';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: text }]}>Mixora</Text>
        <Text style={[styles.subheading, { color: mutedText }]}>
          Paste text in any mix of languages and translate it all at once.
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={[styles.inputCard, { backgroundColor: card, borderColor: border }]}>
            <TextInput
              value={inputText}
              onChangeText={(value) => setInputText(value.slice(0, MAX_INPUT_LENGTH))}
              placeholder="Paste or type mixed-language text here..."
              placeholderTextColor={mutedText}
              style={[styles.input, { color: text }]}
              multiline
              textAlignVertical="top"
              accessibilityLabel="Text to translate"
            />
            <View style={styles.inputFooter}>
              <Text style={[styles.counter, { color: mutedText }]}>
                {inputText.length} / {MAX_INPUT_LENGTH}
              </Text>
              <View style={styles.inputButtons}>
                <Pressable
                  onPress={handlePaste}
                  accessibilityRole="button"
                  accessibilityLabel="Paste from clipboard"
                  style={styles.smallButton}
                  hitSlop={8}>
                  <Ionicons name="clipboard-outline" size={18} color={tint} />
                  <Text style={[styles.smallButtonLabel, { color: tint }]}>Paste</Text>
                </Pressable>
                <Pressable
                  onPress={handleClear}
                  accessibilityRole="button"
                  accessibilityLabel="Clear text"
                  style={styles.smallButton}
                  hitSlop={8}>
                  <Ionicons name="close-circle-outline" size={18} color={mutedText} />
                  <Text style={[styles.smallButtonLabel, { color: mutedText }]}>Clear</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Target language: ${targetLanguage}`}
            style={[styles.languageButton, { borderColor: border, backgroundColor: card }]}>
            <Text style={[styles.languageButtonLabel, { color: text }]} numberOfLines={1}>
              Translate into: <Text style={{ fontWeight: '700' }}>{targetLanguage}</Text>
            </Text>
            <Ionicons name="chevron-down" size={18} color={mutedText} />
          </Pressable>

          <Pressable
            onPress={handleTranslate}
            disabled={!inputText.trim() || status === 'loading'}
            accessibilityRole="button"
            accessibilityLabel="Translate"
            style={[
              styles.translateButton,
              { backgroundColor: tint },
              (!inputText.trim() || status === 'loading') && styles.disabledButton,
            ]}>
            {status === 'loading' ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.translateButtonLabel}>Translate</Text>
            )}
          </Pressable>

          {status === 'limit-reached' && (
            <View style={[styles.errorBox, { borderColor: border }]}>
              <Text style={{ color: mutedText }}>
                You've reached today's limit of {DAILY_LIMIT} translations. Please try again
                tomorrow.
              </Text>
            </View>
          )}

          {status === 'error' && (
            <View style={[styles.errorBox, { borderColor: danger }]}>
              <Text style={{ color: danger }}>{errorMessage}</Text>
              <Pressable
                onPress={handleTranslate}
                accessibilityRole="button"
                style={styles.retryButton}>
                <Text style={{ color: tint, fontWeight: '700' }}>Retry</Text>
              </Pressable>
            </View>
          )}

          {status === 'success' && result && (
            <ResultCard
              result={result}
              targetBcp47={targetBcp47}
              inputText={inputText}
              backendUrlOverride={backendUrlOverride}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <LanguagePickerModal
        visible={pickerOpen}
        languages={languages}
        selected={targetLanguage}
        onSelect={setTargetLanguage}
        onClose={() => setPickerOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  content: {
    padding: 20,
    paddingTop: 8,
    paddingBottom: 48,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
  },
  subheading: {
    fontSize: 15,
    marginTop: 4,
  },
  inputCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
  },
  input: {
    minHeight: 160,
    fontSize: 16,
    lineHeight: 22,
  },
  inputFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  counter: {
    fontSize: 12,
  },
  inputButtons: {
    flexDirection: 'row',
    gap: 16,
  },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
  },
  smallButtonLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginTop: 16,
    minHeight: 48,
  },
  languageButtonLabel: {
    fontSize: 15,
    flexShrink: 1,
    marginRight: 8,
  },
  translateButton: {
    marginTop: 16,
    borderRadius: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  translateButtonLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  errorBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },
  retryButton: {
    marginTop: 8,
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
