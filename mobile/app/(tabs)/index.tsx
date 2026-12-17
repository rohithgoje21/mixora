import * as Clipboard from 'expo-clipboard';
import { useCallback, useState } from 'react';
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
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getLanguages, translate } from '@/src/api/client';
import type { Language, TranslateResult } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { ResultCard } from '@/src/components/ResultCard';
import { useThemeColor } from '@/src/components/Themed';
import { addHistoryEntry } from '@/src/storage/history';
import { getSettings } from '@/src/storage/settings';
import { DAILY_LIMIT, hasReachedDailyLimit, recordTranslation } from '@/src/storage/usage';

const MAX_LENGTH = 5000;

type Status = 'idle' | 'loading' | 'success' | 'error' | 'limit-reached';

export default function TranslateScreen() {
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');

  const [inputText, setInputText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [hasAppliedDefaultLanguage, setHasAppliedDefaultLanguage] = useState(false);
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
    if (!hasAppliedDefaultLanguage) {
      setTargetLanguage(settings.defaultLanguage);
      setHasAppliedDefaultLanguage(true);
    }
    try {
      const list = await getLanguages(settings.backendUrlOverride);
      setLanguages(list);
    } catch {
      // The Translate button will surface the same connection error when pressed.
    }
  }, [hasAppliedDefaultLanguage]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  async function handlePaste() {
    const clipboardText = await Clipboard.getStringAsync();
    if (clipboardText) setInputText(clipboardText.slice(0, MAX_LENGTH));
  }

  function handleClear() {
    setInputText('');
    setResult(null);
    setStatus('idle');
  }

  async function handleTranslate() {
    if (!inputText.trim()) return;

    if (await hasReachedDailyLimit()) {
      setStatus('limit-reached');
      return;
    }

    setStatus('loading');
    setErrorMessage(null);
    try {
      const response = await translate(inputText, targetLanguage, backendUrlOverride);
      setResult(response);
      setStatus('success');
      await recordTranslation();
      await addHistoryEntry({ inputText, targetLanguage, targetBcp47, result: response });
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Something went wrong.');
      setStatus('error');
    }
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
              onChangeText={(value) => setInputText(value.slice(0, MAX_LENGTH))}
              placeholder="Paste or type mixed-language text here..."
              placeholderTextColor={mutedText}
              style={[styles.input, { color: text }]}
              multiline
              textAlignVertical="top"
              accessibilityLabel="Text to translate"
            />
            <View style={styles.inputFooter}>
              <Text style={[styles.counter, { color: mutedText }]}>
                {inputText.length} / {MAX_LENGTH}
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
