import * as Clipboard from 'expo-clipboard';
import { type ComponentRef, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getLanguages } from '@/src/api/client';
import type { Language, Tone, TranslateResult } from '@/src/api/types';
import { BottomSheet } from '@/src/components/BottomSheet';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { ResultCard } from '@/src/components/ResultCard';
import { useThemeColor } from '@/src/components/Themed';
import { useCapabilities } from '@/src/hooks/useCapabilities';
import { useT, type StringKey } from '@/src/i18n';
import {
  deliverIncomingText,
  subscribeToIncomingText,
  type IncomingText,
} from '@/src/share/incomingText';
import { getSettings, updateSettings } from '@/src/storage/settings';
import { DAILY_LIMIT } from '@/src/storage/usage';
import { MAX_INPUT_LENGTH, translateAndSave } from '@/src/translation/translateAndSave';
import { UpdateBanner } from '@/src/update/UpdateBanner';
import { VoiceInputModal } from '@/src/voice/VoiceInputModal';

type Status = 'idle' | 'loading' | 'success' | 'error' | 'limit-reached';

const TONES: { value: Tone; label: StringKey; hint: StringKey }[] = [
  { value: 'natural', label: 'translate.tone.natural', hint: 'translate.tone.natural.hint' },
  { value: 'formal', label: 'translate.tone.formal', hint: 'translate.tone.formal.hint' },
  { value: 'casual', label: 'translate.tone.casual', hint: 'translate.tone.casual.hint' },
  { value: 'simple', label: 'translate.tone.simple', hint: 'translate.tone.simple.hint' },
];

export default function TranslateScreen() {
  const t = useT();
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');

  // Set by "Open in Mixora" from the text-selection sheet.
  const params = useLocalSearchParams<{ text?: string; target?: string }>();

  const [inputText, setInputText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [multiMode, setMultiMode] = useState(false);
  const [multiTargets, setMultiTargets] = useState<string[]>([]);
  const [tone, setTone] = useState<Tone>('natural');
  // A ref, not state: an in-flight refresh() must see it flip immediately
  // when a link has already chosen the target language.
  const defaultLanguageApplied = useRef(false);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [backendUrlOverride, setBackendUrlOverride] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [toneOpen, setToneOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // A closing sheet hands focus back to the text box, which pops the
  // keyboard up; drop focus whenever a sheet opens.
  const sheetOpen = pickerOpen || toneOpen || voiceOpen;
  useEffect(() => {
    if (!sheetOpen) return;
    inputRef.current?.blur();
    Keyboard.dismiss();
  }, [sheetOpen]);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [results, setResults] = useState<TranslateResult[]>([]);
  const [historyId, setHistoryId] = useState<string | undefined>(undefined);
  const [historySaved, setHistorySaved] = useState(false);
  const [activeResult, setActiveResult] = useState(0);
  // Changes with every translation, so result cards start fresh.
  const [resultId, setResultId] = useState(0);

  const capabilities = useCapabilities(backendUrlOverride);
  const canMulti = capabilities.max_targets > 1;
  const useMulti = canMulti && multiMode && multiTargets.length > 0;
  const targets = useMulti ? multiTargets : [targetLanguage];

  // Re-reads settings and the language list every time this tab gains
  // focus (so a change in Settings takes effect right away), but only
  // applies the default target language once, when the app opens.
  const refresh = useCallback(async () => {
    const settings = await getSettings();
    setBackendUrlOverride(settings.backendUrlOverride);
    setTone(settings.tone);
    setMultiTargets(settings.multiTargets);
    if (!defaultLanguageApplied.current) {
      defaultLanguageApplied.current = true;
      setTargetLanguage(settings.defaultLanguage);
      setMultiMode(settings.multiTargetMode);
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

  function bcp47For(language: string, list: Language[] = languages): string {
    return list.find((l) => l.name === language)?.bcp47 ?? 'en-IN';
  }

  async function runTranslation(textToTranslate: string, targetList: string[]) {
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
      targetLanguages: targetList,
      targetBcp47: bcp47For(targetList[0], list),
      backendUrlOverride: settings.backendUrlOverride,
      tone: capabilities.tone ? settings.tone : undefined,
      romanize: capabilities.romanize && settings.showRomanized,
    });
    if (outcome.status === 'success') {
      setResults(outcome.results);
      setHistoryId(outcome.historyId);
      setHistorySaved(false);
      setActiveResult(0);
      setResultId((id) => id + 1);
    }
    if (outcome.status === 'error') setErrorMessage(outcome.message);
    setStatus(outcome.status);
  }

  // Text arriving from another app -- shared into Mixora, a photo's text, or
  // "Open in Mixora" from the text-selection sheet. Translates straight
  // away, into the given target or else the default target language.
  const translateIncomingText = useEffectEvent(async ({ text: incoming, target }: IncomingText) => {
    // Set before awaiting, so an in-flight refresh() can't override the target.
    defaultLanguageApplied.current = true;
    const language = target ?? (await getSettings()).defaultLanguage;
    const incomingText = incoming.slice(0, MAX_INPUT_LENGTH);
    setMultiMode(false);
    setTargetLanguage(language);
    setInputText(incomingText);
    runTranslation(incomingText, [language]);
  });

  useEffect(() => subscribeToIncomingText((incoming) => translateIncomingText(incoming)), []);

  useEffect(() => {
    if (!params.text) return;
    // Consume the params so the same link can be opened again later.
    router.setParams({ text: undefined, target: undefined });
    deliverIncomingText({ text: params.text, target: params.target });
  }, [params.text, params.target]);

  async function handlePaste() {
    const clipboardText = await Clipboard.getStringAsync();
    if (clipboardText) setInputText(clipboardText.slice(0, MAX_INPUT_LENGTH));
  }

  function handleClear() {
    setInputText('');
    setResults([]);
    setStatus('idle');
  }

  function handleTranslate() {
    inputRef.current?.blur();
    Keyboard.dismiss();
    if (inputText.trim()) runTranslation(inputText, targets);
  }

  function handleVoiceText(spoken: string) {
    setVoiceOpen(false);
    setInputText((current) =>
      (current.trim() ? `${current.trimEnd()}\n${spoken}` : spoken).slice(0, MAX_INPUT_LENGTH)
    );
  }

  async function chooseTone(value: Tone) {
    setTone(value);
    setToneOpen(false);
    await updateSettings({ tone: value });
  }

  async function changeMultiMode(value: boolean) {
    setMultiMode(value);
    await updateSettings({ multiTargetMode: value });
  }

  async function chooseMany(names: string[]) {
    setMultiTargets(names);
    await updateSettings({ multiTargets: names, multiTargetMode: true });
  }

  async function shareAll() {
    const message = results.map((r) => `${r.target_language}:\n${r.translation}`).join('\n\n');
    try {
      await Share.share({ message });
    } catch {
      // user cancelled the share sheet
    }
  }

  const targetLabel = targets.join(', ');
  const toneLabel = t(TONES.find((o) => o.value === tone)?.label ?? 'translate.tone.natural');
  const shown = results[activeResult] ?? results[0];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: border }]}>
        <Text style={[styles.heading, { color: text }]}>Mixora</Text>
        <Text style={[styles.subheading, { color: mutedText }]}>
          {t('translate.subheading')}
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
              ref={inputRef}
              value={inputText}
              onChangeText={(value) => setInputText(value.slice(0, MAX_INPUT_LENGTH))}
              placeholder={t('translate.placeholder')}
              placeholderTextColor={mutedText}
              style={[styles.input, { color: text }]}
              multiline
              textAlignVertical="top"
              accessibilityLabel={t('translate.inputLabel')}
            />
            <View style={styles.inputFooter}>
              <Text style={[styles.counter, { color: mutedText }]}>
                {inputText.length} / {MAX_INPUT_LENGTH}
              </Text>
              <View style={styles.inputButtons}>
                <Pressable
                  onPress={handlePaste}
                  accessibilityRole="button"
                  accessibilityLabel={t('translate.pasteLabel')}
                  style={styles.smallButton}
                  hitSlop={8}>
                  <Ionicons name="clipboard-outline" size={18} color={tint} />
                  <Text style={[styles.smallButtonLabel, { color: tint }]}>{t('translate.paste')}</Text>
                </Pressable>
                <Pressable
                  onPress={handleClear}
                  accessibilityRole="button"
                  accessibilityLabel={t('translate.clearLabel')}
                  style={styles.smallButton}
                  hitSlop={8}>
                  <Ionicons name="close-circle-outline" size={18} color={mutedText} />
                  <Text style={[styles.smallButtonLabel, { color: mutedText }]}>{t('translate.clear')}</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.tools}>
            <ToolButton icon="mic-outline" label={t('translate.speak')} onPress={() => setVoiceOpen(true)} />
            {capabilities.ocr && (
              <ToolButton
                icon="camera-outline"
                label={t('translate.photo')}
                onPress={() =>
                  router.push({ pathname: '/photo', params: { target: targets[0] } })
                }
              />
            )}
            {capabilities.documents && (
              <ToolButton
                icon="document-text-outline"
                label={t('translate.document')}
                onPress={() =>
                  router.push({ pathname: '/document', params: { target: targets[0] } })
                }
              />
            )}
            <ToolButton
              icon="people-outline"
              label={t('translate.conversation')}
              onPress={() => router.push('/conversation')}
            />
          </View>

          <View style={styles.languageRow}>
            <Pressable
              onPress={() => setPickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('translate.targetLabel', { language: targetLabel })}
              style={[styles.languageButton, { borderColor: border, backgroundColor: card }]}>
              <View style={styles.buttonTextColumn}>
                <Text style={[styles.buttonCaption, { color: mutedText }]} numberOfLines={1}>
                  {t('translate.translateInto')}
                </Text>
                <Text style={[styles.buttonValue, { color: text }]} numberOfLines={1}>
                  {targetLabel}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={18} color={mutedText} />
            </Pressable>
            {capabilities.tone && (
              <Pressable
                onPress={() => setToneOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('translate.toneLabel', { tone: toneLabel })}
                style={[styles.toneButton, { borderColor: border, backgroundColor: card }]}>
                <Ionicons name="color-wand-outline" size={18} color={tint} />
                <View style={styles.buttonTextColumn}>
                  <Text style={[styles.buttonCaption, { color: mutedText }]} numberOfLines={1}>
                    {t('translate.toneTitle')}
                  </Text>
                  <Text style={[styles.buttonValue, { color: text }]} numberOfLines={1}>
                    {toneLabel}
                  </Text>
                </View>
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={handleTranslate}
            disabled={!inputText.trim() || status === 'loading'}
            accessibilityRole="button"
            accessibilityLabel={t('translate.button')}
            style={[
              styles.translateButton,
              { backgroundColor: primaryFill },
              (!inputText.trim() || status === 'loading') && styles.disabledButton,
            ]}>
            {status === 'loading' ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.translateButtonLabel}>{t('translate.button')}</Text>
            )}
          </Pressable>

          {status === 'limit-reached' && (
            <View style={[styles.errorBox, { borderColor: border }]}>
              <Text style={{ color: mutedText }}>
                {t('translate.limitReached', { limit: DAILY_LIMIT })}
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
                <Text style={{ color: tint, fontWeight: '700' }}>{t('common.retry')}</Text>
              </Pressable>
            </View>
          )}

          {status === 'success' && results.length > 1 && (
            <View style={styles.resultTabs}>
              {results.map((r, index) => (
                <Pressable
                  key={r.target_language}
                  onPress={() => setActiveResult(index)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: index === activeResult }}
                  style={[
                    styles.resultTab,
                    { borderColor: index === activeResult ? tint : border },
                    index === activeResult && { backgroundColor: card },
                  ]}>
                  <Text
                    style={{
                      color: index === activeResult ? tint : mutedText,
                      fontWeight: '700',
                    }}>
                    {r.target_language}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={shareAll}
                accessibilityRole="button"
                accessibilityLabel={t('translate.shareAllLabel')}
                style={styles.shareAll}>
                <Ionicons name="share-social-outline" size={18} color={tint} />
                <Text style={{ color: tint, fontWeight: '700' }}>{t('translate.shareAll')}</Text>
              </Pressable>
            </View>
          )}

          {status === 'success' && shown && (
            <ResultCard
              key={`${resultId}-${shown.target_language}`}
              result={shown}
              targetBcp47={bcp47For(shown.target_language)}
              inputText={inputText}
              backendUrlOverride={backendUrlOverride}
              capabilities={capabilities}
              tone={tone}
              historyId={historyId}
              initiallySaved={historySaved}
              onSavedChange={setHistorySaved}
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
        multiMode={multiMode}
        onMultiModeChange={canMulti ? changeMultiMode : undefined}
        selectedMany={multiTargets}
        onSelectMany={canMulti ? chooseMany : undefined}
        maxSelected={capabilities.max_targets}
      />

      <BottomSheet visible={toneOpen} title={t('translate.toneTitle')} onClose={() => setToneOpen(false)}>
        {TONES.map((option) => (
          <Pressable
            key={option.value}
            onPress={() => chooseTone(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: option.value === tone }}
            style={[styles.toneOption, { borderColor: border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toneOptionLabel, { color: text }]}>{t(option.label)}</Text>
              <Text style={{ color: mutedText, fontSize: 13 }}>{t(option.hint)}</Text>
            </View>
            {option.value === tone && <Ionicons name="checkmark" size={20} color={tint} />}
          </Pressable>
        ))}
      </BottomSheet>

      <VoiceInputModal
        visible={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onDone={handleVoiceText}
        languages={languages}
      />
      <UpdateBanner />
    </SafeAreaView>
  );
}

function ToolButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const tint = useThemeColor({}, 'tint');
  const text = useThemeColor({}, 'text');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tool,
        { backgroundColor: card, borderColor: border },
        pressed && styles.pressed,
      ]}>
      <Ionicons name={icon} size={22} color={tint} />
      <Text
        style={[styles.toolLabel, { color: text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  content: {
    padding: 20,
    paddingTop: 16,
    paddingBottom: 48,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
  },
  subheading: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  inputCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
  },
  input: {
    minHeight: 140,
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
  tools: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
  },
  tool: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 4,
    paddingVertical: 10,
    minHeight: 64,
  },
  toolLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  languageRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  languageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 56,
  },
  buttonTextColumn: {
    flexShrink: 1,
    marginRight: 8,
  },
  buttonCaption: {
    fontSize: 12,
  },
  buttonValue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 1,
  },
  toneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 56,
    maxWidth: '45%',
  },
  toneOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 56,
  },
  toneOptionLabel: {
    fontSize: 16,
    fontWeight: '600',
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
  resultTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  resultTab: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
  },
  shareAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
    minHeight: 44,
  },
});
