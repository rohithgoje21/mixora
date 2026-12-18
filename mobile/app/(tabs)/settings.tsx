import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkHealth, getLanguages } from '@/src/api/client';
import type { Language } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { useThemeColor } from '@/src/components/Themed';
import { PRIVACY_POLICY_URL } from '@/src/constants/links';
import { useThemePreference } from '@/src/hooks/ThemePreferenceContext';
import { APP_LANGUAGES, setAppLanguage, useT, type AppLanguageSetting } from '@/src/i18n';
import { BackupError, exportHistory, importHistory } from '@/src/storage/backup';
import { getSettings, updateSettings } from '@/src/storage/settings';
import type { RomanizedMode, ThemePreference } from '@/src/storage/types';
import { checkForUpdateNow, currentVersion, type AvailableUpdate } from '@/src/update/checkForUpdate';
import { sendTestError } from '@/src/utils/crashReporting';

const THEME_OPTIONS: { label: string; value: ThemePreference }[] = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

const ROMANIZED_OPTIONS: { label: string; value: RomanizedMode }[] = [
  { label: 'Under the script', value: 'under' },
  { label: 'Instead of the script', value: 'instead' },
];

export default function SettingsScreen() {
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');
  const success = useThemeColor({}, 'success');
  const { preference, setPreference } = useThemePreference();
  const t = useT();
  const [appLanguage, setAppLanguageState] = useState<AppLanguageSetting>('system');

  const [defaultLanguage, setDefaultLanguage] = useState('English');
  const [languages, setLanguages] = useState<Language[]>([]);
  const [pickerOpen, setPickerOpen] = useState<'default' | 'explanation' | null>(null);
  const [explanationLanguage, setExplanationLanguage] = useState('English');
  const [showRomanized, setShowRomanized] = useState(false);
  const [romanizedMode, setRomanizedMode] = useState<RomanizedMode>('under');
  const [urlInput, setUrlInput] = useState('');
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [updateStatus, setUpdateStatus] = useState<
    'idle' | 'checking' | 'latest' | 'available' | 'fail'
  >('idle');
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    getSettings().then((settings) => {
      setDefaultLanguage(settings.defaultLanguage);
      setAppLanguageState(settings.appLanguage);
      setExplanationLanguage(settings.explanationLanguage);
      setShowRomanized(settings.showRomanized);
      setRomanizedMode(settings.romanizedMode);
      setUrlInput(settings.backendUrlOverride ?? '');
      getLanguages(settings.backendUrlOverride).then(setLanguages).catch(() => {});
    });
  }, []);

  async function handleSelectDefaultLanguage(language: string) {
    setDefaultLanguage(language);
    await updateSettings({ defaultLanguage: language });
  }

  async function handleSelectExplanationLanguage(language: string) {
    setExplanationLanguage(language);
    await updateSettings({ explanationLanguage: language });
  }

  async function handleShowRomanized(value: boolean) {
    setShowRomanized(value);
    await updateSettings({ showRomanized: value });
  }

  async function handleRomanizedMode(value: RomanizedMode) {
    setRomanizedMode(value);
    await updateSettings({ romanizedMode: value });
  }

  async function handleUrlBlur() {
    const trimmed = urlInput.trim();
    await updateSettings({ backendUrlOverride: trimmed || null });
    setTestStatus('idle');
  }

  async function handleTestConnection() {
    setTestStatus('testing');
    try {
      const ok = await checkHealth(urlInput.trim() || null);
      setTestStatus(ok ? 'ok' : 'fail');
    } catch {
      setTestStatus('fail');
    }
  }

  async function handleCheckForUpdate() {
    setUpdateStatus('checking');
    try {
      const found = await checkForUpdateNow();
      setUpdate(found);
      setUpdateStatus(found ? 'available' : 'latest');
    } catch {
      setUpdateStatus('fail');
    }
  }

  async function handleBackup() {
    setBackupBusy(true);
    try {
      await exportHistory();
    } catch (err) {
      Alert.alert(
        'Couldn’t back up',
        err instanceof BackupError ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleRestore() {
    setBackupBusy(true);
    try {
      const added = await importHistory();
      if (added !== null) {
        Alert.alert(
          'Restored',
          added === 0
            ? 'Everything in that backup was already in your History.'
            : `${added} ${added === 1 ? 'translation was' : 'translations were'} added to your History.`
        );
      }
    } catch (err) {
      Alert.alert(
        'Couldn’t restore',
        err instanceof BackupError ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['top', 'bottom']}>
      <Text style={[styles.heading, { color: text }]}>Settings</Text>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Section title={t('settings.appLanguage')} mutedColor={mutedText}>
          <View style={[styles.themeRow, { flexWrap: 'wrap' }]}>
            {[
              { value: 'system' as const, label: t('settings.appLanguagePhone') },
              ...APP_LANGUAGES,
            ].map((option) => {
              const isActive = appLanguage === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    setAppLanguageState(option.value);
                    setAppLanguage(option.value);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  style={[styles.themeChip, { borderColor: isActive ? tint : border }]}>
                  <Text style={{ color: isActive ? tint : mutedText, fontWeight: '600' }}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.helper, { color: mutedText }]}>{t('settings.appLanguageHelp')}</Text>
        </Section>

        <Section title="Default target language" mutedColor={mutedText}>
          <Pressable
            onPress={() => setPickerOpen('default')}
            accessibilityRole="button"
            style={[styles.row, { borderColor: border, backgroundColor: card }]}>
            <Text style={{ color: text, fontSize: 15 }}>{defaultLanguage}</Text>
            <Ionicons name="chevron-forward" size={18} color={mutedText} />
          </Pressable>
        </Section>

        <Section title="English letters" mutedColor={mutedText}>
          <View style={[styles.row, { borderColor: border, backgroundColor: card }]}>
            <Text style={{ color: text, fontSize: 15, flexShrink: 1 }}>
              Show translations in English letters
            </Text>
            <Switch
              value={showRomanized}
              onValueChange={handleShowRomanized}
              accessibilityLabel="Show translations in English letters"
            />
          </View>
          <View style={[styles.themeRow, { marginTop: 10, flexWrap: 'wrap' }]}>
            {ROMANIZED_OPTIONS.map((option) => {
              const isActive = romanizedMode === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => handleRomanizedMode(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  style={[styles.themeChip, { borderColor: isActive ? tint : border }]}>
                  <Text style={{ color: isActive ? tint : mutedText, fontWeight: '600' }}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.helper, { color: mutedText }]}>
            For people who speak a language but can’t read its script, e.g. విజయం as
            “vijayam”. Read aloud always uses the real script.
          </Text>
        </Section>

        <Section title="Word meanings in" mutedColor={mutedText}>
          <Pressable
            onPress={() => setPickerOpen('explanation')}
            accessibilityRole="button"
            accessibilityLabel={`Explain words in ${explanationLanguage}`}
            style={[styles.row, { borderColor: border, backgroundColor: card }]}>
            <Text style={{ color: text, fontSize: 15 }}>{explanationLanguage}</Text>
            <Ionicons name="chevron-forward" size={18} color={mutedText} />
          </Pressable>
          <Text style={[styles.helper, { color: mutedText }]}>
            The language used to explain each word in “Word by word”.
          </Text>
        </Section>

        <Section title="Backend URL" mutedColor={mutedText}>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            onBlur={handleUrlBlur}
            placeholder="http://192.168.1.5:8000"
            placeholderTextColor={mutedText}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[styles.input, { color: text, borderColor: border, backgroundColor: card }]}
            accessibilityLabel="Backend URL override"
          />
          <Text style={[styles.helper, { color: mutedText }]}>
            Leave blank to use the app’s built-in server address.
          </Text>
          <Pressable
            onPress={handleTestConnection}
            accessibilityRole="button"
            style={[styles.testButton, { borderColor: border }]}>
            {testStatus === 'testing' ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text style={{ color: tint, fontWeight: '700' }}>Test connection</Text>
            )}
          </Pressable>
          {testStatus === 'ok' && (
            <Text style={{ color: success, marginTop: 6 }}>Connected successfully.</Text>
          )}
          {testStatus === 'fail' && (
            <Text style={{ color: danger, marginTop: 6 }}>
              Could not reach the server at that address.
            </Text>
          )}
        </Section>

        <Section title="Theme" mutedColor={mutedText}>
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map((option) => {
              const isActive = preference === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setPreference(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  style={[
                    styles.themeChip,
                    { borderColor: isActive ? tint : border },
                  ]}>
                  <Text style={{ color: isActive ? tint : mutedText, fontWeight: '600' }}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Your data" mutedColor={mutedText}>
          <Text style={[styles.helper, { color: mutedText, marginTop: 0 }]}>
            History and saved translations stay on this phone. Keep a backup file (in Drive,
            Files or email) to move them to a new phone.
          </Text>
          <View style={styles.buttonRow}>
            <Pressable
              onPress={handleBackup}
              disabled={backupBusy}
              accessibilityRole="button"
              style={[styles.testButton, styles.halfButton, { borderColor: border }]}>
              <Ionicons name="cloud-upload-outline" size={18} color={tint} />
              <Text style={{ color: tint, fontWeight: '700' }}>Back up</Text>
            </Pressable>
            <Pressable
              onPress={handleRestore}
              disabled={backupBusy}
              accessibilityRole="button"
              style={[styles.testButton, styles.halfButton, { borderColor: border }]}>
              <Ionicons name="cloud-download-outline" size={18} color={tint} />
              <Text style={{ color: tint, fontWeight: '700' }}>Restore</Text>
            </Pressable>
          </View>
        </Section>

        <Section title="About" mutedColor={mutedText}>
          <Text style={{ color: text, fontSize: 15 }}>
            Mixora v{currentVersion()}
          </Text>
          <Text style={[styles.helper, { color: mutedText }]}>
            Paste text that mixes several languages, pick one target language, and get a clean
            translation. Free and open source.
          </Text>
          <Pressable
            onPress={handleCheckForUpdate}
            disabled={updateStatus === 'checking'}
            accessibilityRole="button"
            style={[styles.testButton, { borderColor: border }]}>
            {updateStatus === 'checking' ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text style={{ color: tint, fontWeight: '700' }}>Check for updates</Text>
            )}
          </Pressable>
          {updateStatus === 'latest' && (
            <Text style={{ color: success, marginTop: 6 }}>You have the latest version.</Text>
          )}
          {updateStatus === 'fail' && (
            <Text style={{ color: danger, marginTop: 6 }}>
              Couldn’t check right now. Check your internet connection and try again.
            </Text>
          )}
          {updateStatus === 'available' && update && (
            <View style={{ marginTop: 6 }}>
              <Text style={{ color: text }}>Mixora {update.version} is available.</Text>
              <Pressable
                onPress={() => Linking.openURL(update.pageUrl)}
                accessibilityRole="link"
                style={styles.privacyLink}>
                <Text style={{ color: tint, fontWeight: '700' }}>Download it</Text>
              </Pressable>
            </View>
          )}
          <Pressable
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
            accessibilityRole="link"
            style={styles.privacyLink}>
            <Text style={{ color: tint, fontWeight: '600' }}>Privacy policy</Text>
          </Pressable>
        </Section>

        {__DEV__ && (
          <Section title="Developer" mutedColor={mutedText}>
            <Pressable
              onPress={() => {
                sendTestError();
                Alert.alert('Sent', 'A test error was sent to crash reporting.');
              }}
              accessibilityRole="button"
              style={[styles.testButton, { borderColor: border }]}>
              <Text style={{ color: tint, fontWeight: '700' }}>Send test error</Text>
            </Pressable>
          </Section>
        )}
      </ScrollView>

      <LanguagePickerModal
        visible={pickerOpen !== null}
        title={pickerOpen === 'explanation' ? 'Explain words in' : 'Default target language'}
        languages={languages}
        selected={pickerOpen === 'explanation' ? explanationLanguage : defaultLanguage}
        onSelect={
          pickerOpen === 'explanation'
            ? handleSelectExplanationLanguage
            : handleSelectDefaultLanguage
        }
        onClose={() => setPickerOpen(null)}
      />
    </SafeAreaView>
  );
}

function Section({
  title,
  mutedColor,
  children,
}: {
  title: string;
  mutedColor: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: mutedColor }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 8,
    paddingBottom: 48,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 48,
    fontSize: 15,
  },
  helper: {
    fontSize: 12,
    marginTop: 6,
  },
  testButton: {
    marginTop: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  halfButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 8,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  privacyLink: {
    marginTop: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
});
