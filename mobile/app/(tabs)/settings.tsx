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
import {
  APP_LANGUAGES,
  setAppLanguage,
  useT,
  type AppLanguageSetting,
  type StringKey,
} from '@/src/i18n';
import { BackupError, exportHistory, importHistory } from '@/src/storage/backup';
import { getSettings, updateSettings } from '@/src/storage/settings';
import type { RomanizedMode, ThemePreference } from '@/src/storage/types';
import { checkForUpdateNow, currentVersion, type AvailableUpdate } from '@/src/update/checkForUpdate';
import { sendTestError } from '@/src/utils/crashReporting';

const THEME_OPTIONS: { label: StringKey; value: ThemePreference }[] = [
  { label: 'settings.theme.system', value: 'system' },
  { label: 'settings.theme.light', value: 'light' },
  { label: 'settings.theme.dark', value: 'dark' },
];

const ROMANIZED_OPTIONS: { label: StringKey; value: RomanizedMode }[] = [
  { label: 'settings.romanized.under', value: 'under' },
  { label: 'settings.romanized.instead', value: 'instead' },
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
        t('backup.failedTitle'),
        err instanceof BackupError ? err.message : t('common.somethingWrong')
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
          t('backup.restoredTitle'),
          added === 0
            ? t('backup.restored.none')
            : added === 1
              ? t('backup.restored.one')
              : t('backup.restored.other', { count: added })
        );
      }
    } catch (err) {
      Alert.alert(
        t('backup.restoreFailedTitle'),
        err instanceof BackupError ? err.message : t('common.somethingWrong')
      );
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: border }]}>
        <Text style={[styles.heading, { color: text }]}>{t('tabs.settings')}</Text>
      </View>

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

        <Section title={t('settings.defaultTarget')} mutedColor={mutedText}>
          <Pressable
            onPress={() => setPickerOpen('default')}
            accessibilityRole="button"
            style={[styles.row, { borderColor: border, backgroundColor: card }]}>
            <Text style={{ color: text, fontSize: 15 }}>{defaultLanguage}</Text>
            <Ionicons name="chevron-forward" size={18} color={mutedText} />
          </Pressable>
        </Section>

        <Section title={t('settings.englishLetters')} mutedColor={mutedText}>
          <View style={[styles.row, { borderColor: border, backgroundColor: card }]}>
            <Text style={{ color: text, fontSize: 15, flexShrink: 1 }}>
              {t('settings.showRomanized')}
            </Text>
            <Switch
              value={showRomanized}
              onValueChange={handleShowRomanized}
              accessibilityLabel={t('settings.showRomanized')}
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
                    {t(option.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.helper, { color: mutedText }]}>
            {t('settings.romanizedHelp')}
          </Text>
        </Section>

        <Section title={t('settings.wordMeaningsIn')} mutedColor={mutedText}>
          <Pressable
            onPress={() => setPickerOpen('explanation')}
            accessibilityRole="button"
            accessibilityLabel={t('settings.explainA11y', { language: explanationLanguage })}
            style={[styles.row, { borderColor: border, backgroundColor: card }]}>
            <Text style={{ color: text, fontSize: 15 }}>{explanationLanguage}</Text>
            <Ionicons name="chevron-forward" size={18} color={mutedText} />
          </Pressable>
          <Text style={[styles.helper, { color: mutedText }]}>
            {t('settings.wordMeaningsHelp')}
          </Text>
        </Section>

        <Section title={t('settings.backendUrl')} mutedColor={mutedText}>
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
            accessibilityLabel={t('settings.backendUrlA11y')}
          />
          <Text style={[styles.helper, { color: mutedText }]}>
            {t('settings.backendUrlHelp')}
          </Text>
          <Pressable
            onPress={handleTestConnection}
            accessibilityRole="button"
            style={[styles.testButton, { borderColor: border }]}>
            {testStatus === 'testing' ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text style={{ color: tint, fontWeight: '700' }}>{t('settings.testConnection')}</Text>
            )}
          </Pressable>
          {testStatus === 'ok' && (
            <Text style={{ color: success, marginTop: 6 }}>{t('settings.connected')}</Text>
          )}
          {testStatus === 'fail' && (
            <Text style={{ color: danger, marginTop: 6 }}>
              {t('settings.connectFailed')}
            </Text>
          )}
        </Section>

        <Section title={t('settings.theme')} mutedColor={mutedText}>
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
                    {t(option.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title={t('settings.yourData')} mutedColor={mutedText}>
          <Text style={[styles.helper, { color: mutedText, marginTop: 0 }]}>
            {t('settings.yourDataHelp')}
          </Text>
          <View style={styles.buttonRow}>
            <Pressable
              onPress={handleBackup}
              disabled={backupBusy}
              accessibilityRole="button"
              style={[styles.testButton, styles.halfButton, { borderColor: border }]}>
              <Ionicons name="cloud-upload-outline" size={18} color={tint} />
              <Text style={{ color: tint, fontWeight: '700' }}>{t('settings.backUp')}</Text>
            </Pressable>
            <Pressable
              onPress={handleRestore}
              disabled={backupBusy}
              accessibilityRole="button"
              style={[styles.testButton, styles.halfButton, { borderColor: border }]}>
              <Ionicons name="cloud-download-outline" size={18} color={tint} />
              <Text style={{ color: tint, fontWeight: '700' }}>{t('settings.restore')}</Text>
            </Pressable>
          </View>
        </Section>

        <Section title={t('settings.about')} mutedColor={mutedText}>
          <Text style={{ color: text, fontSize: 15 }}>
            Mixora v{currentVersion()}
          </Text>
          <Text style={[styles.helper, { color: mutedText }]}>
            {t('settings.aboutText')}
          </Text>
          <Pressable
            onPress={handleCheckForUpdate}
            disabled={updateStatus === 'checking'}
            accessibilityRole="button"
            style={[styles.testButton, { borderColor: border }]}>
            {updateStatus === 'checking' ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text style={{ color: tint, fontWeight: '700' }}>{t('settings.checkUpdates')}</Text>
            )}
          </Pressable>
          {updateStatus === 'latest' && (
            <Text style={{ color: success, marginTop: 6 }}>{t('settings.latestVersion')}</Text>
          )}
          {updateStatus === 'fail' && (
            <Text style={{ color: danger, marginTop: 6 }}>
              {t('settings.updateFailed')}
            </Text>
          )}
          {updateStatus === 'available' && update && (
            <View style={{ marginTop: 6 }}>
              <Text style={{ color: text }}>{t('settings.updateAvailable', { version: update.version })}</Text>
              <Pressable
                onPress={() => Linking.openURL(update.pageUrl)}
                accessibilityRole="link"
                style={styles.privacyLink}>
                <Text style={{ color: tint, fontWeight: '700' }}>{t('settings.download')}</Text>
              </Pressable>
            </View>
          )}
          <Pressable
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
            accessibilityRole="link"
            style={styles.privacyLink}>
            <Text style={{ color: tint, fontWeight: '600' }}>{t('settings.privacy')}</Text>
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
        title={
          pickerOpen === 'explanation' ? t('settings.pickerExplain') : t('settings.defaultTarget')
        }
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
