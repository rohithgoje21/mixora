import * as Clipboard from 'expo-clipboard';
import { useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, buildDocx, getLanguages } from '@/src/api/client';
import type { Language } from '@/src/api/types';
import { LanguagePickerModal } from '@/src/components/LanguagePickerModal';
import { useThemeColor } from '@/src/components/Themed';
import { shareDocx } from '@/src/document/documentFiles';
import { ProgressCard } from '@/src/document/ProgressCard';
import { ResultParagraphRow } from '@/src/document/ResultParagraphRow';
import { useDocumentTranslation } from '@/src/document/useDocumentTranslation';
import { useT } from '@/src/i18n';
import { ActionButton } from '@/src/photo/ActionButton';
import { useServerFeature } from '@/src/photo/useServerFeature';
import { getSettings } from '@/src/storage/settings';
import { DAILY_LIMIT } from '@/src/storage/usage';

export default function DocumentScreen() {
  const t = useT();
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');

  // `target`: chosen on the Translate tab; else the default target language.
  const params = useLocalSearchParams<{ target?: string }>();
  const { available, recheck } = useServerFeature('documents');
  const {
    phase,
    doc,
    job,
    message,
    results,
    chooseDocument,
    cancel,
    retry,
    translateInto,
  } = useDocumentTranslation();

  const [target, setTarget] = useState<string | null>(params.target ?? null);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingDocx, setSavingDocx] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const settings = await getSettings();
      if (!active) return;
      setTarget((current) => current ?? settings.defaultLanguage);
      try {
        const list = await getLanguages(settings.backendUrlOverride);
        if (active) setLanguages(list);
      } catch {
        // The picker just stays empty; translating will show the real error.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const busy = phase === 'extracting' || phase === 'translating';
  const finished = phase === 'done' && !!job && !!doc;
  // The document was translated into another language than the one now picked.
  const targetChanged = !!doc && !!job && !!target && job.target !== target && !busy;
  const translationText = results.map((r) => r.translation).join('\n\n');

  function handleChoose() {
    if (!target) return;
    setActionError(null);
    chooseDocument(target);
  }

  async function handleCopy() {
    await Clipboard.setStringAsync(translationText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleShareText() {
    setActionError(null);
    try {
      await Share.share({ message: translationText, title: doc?.name });
    } catch {
      setActionError(t('document.shareFailed'));
    }
  }

  async function handleSaveDocx() {
    if (!doc || !job) return;
    setActionError(null);
    setSavingDocx(true);
    try {
      const { backendUrlOverride } = await getSettings();
      const title = `${doc.name} (${job.target})`;
      const bytes = await buildDocx({ title, paragraphs: results }, backendUrlOverride);
      await shareDocx(bytes, title);
    } catch (err) {
      setActionError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : t('document.saveFailed')
      );
    } finally {
      setSavingDocx(false);
    }
  }

  const header = (
    <View style={styles.header}>
      <Pressable
        onPress={() => setPickerOpen(true)}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={t('document.targetA11y', {
          language: target ?? t('document.loading'),
        })}
        accessibilityState={{ disabled: busy }}
        style={[
          styles.languageButton,
          { borderColor: border, backgroundColor: card },
          busy && styles.disabled,
        ]}>
        <Text style={[styles.languageLabel, { color: text }]} numberOfLines={1}>
          {t('document.translateIntoLabel')} <Text style={styles.bold}>{target ?? '…'}</Text>
        </Text>
        <Ionicons name="chevron-down" size={18} color={mutedText} />
      </Pressable>

      {!busy && (
        <ActionButton
          icon="document-text-outline"
          label={doc ? t('document.chooseAnother') : t('document.choose')}
          onPress={handleChoose}
          disabled={!target}
          primary={!doc}
        />
      )}
      {!doc && !busy && (
        <Text style={[styles.note, { color: mutedText }]}>
          {t('document.formats')}
        </Text>
      )}

      {message && phase !== 'error' && (
        <Text style={[styles.body, { color: text }]}>{message}</Text>
      )}

      {phase === 'limit-reached' && (
        <View style={[styles.box, { borderColor: border }]}>
          <Text style={[styles.body, { color: mutedText }]}>
            {t('screens.limitReached', { limit: DAILY_LIMIT })}
          </Text>
        </View>
      )}

      {phase === 'extracting' && (
        <ProgressCard label={t('document.reading')} progress={null} onCancel={cancel} />
      )}
      {phase === 'translating' && job && (
        <ProgressCard
          label={t('document.translatingPart', {
            part: Math.min(job.done + 1, job.chunks.length),
            total: job.chunks.length,
          })}
          progress={job.done / job.chunks.length}
          onCancel={cancel}
        />
      )}

      {phase === 'error' && (
        <View style={[styles.box, { borderColor: danger }]}>
          <Text style={[styles.body, { color: danger }]}>{message}</Text>
          <Pressable
            onPress={() => target && retry(target)}
            accessibilityRole="button"
            accessibilityLabel={t('common.retry')}
            style={styles.linkButton}>
            <Text style={[styles.linkLabel, { color: tint }]}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      )}

      {phase === 'stopped' && job && (
        <View style={[styles.box, { borderColor: border }]}>
          <Text style={[styles.body, { color: text }]}>
            {t('document.stopped', { done: job.done, total: job.chunks.length })}
          </Text>
          {!targetChanged && (
            <Pressable
              onPress={() => target && retry(target)}
              accessibilityRole="button"
              accessibilityLabel={t('document.resumeA11y')}
              style={styles.linkButton}>
              <Text style={[styles.linkLabel, { color: tint }]}>{t('document.resume')}</Text>
            </Pressable>
          )}
        </View>
      )}

      {targetChanged && target && (
        <ActionButton
          icon="language-outline"
          label={t('document.translateInto', { language: target })}
          onPress={() => translateInto(target)}
          primary
        />
      )}

      {doc && (doc.truncated || doc.ocrUsed) && (
        <View style={[styles.box, { borderColor: border, backgroundColor: card }]}>
          {doc.truncated && (
            <Text style={[styles.note, { color: mutedText }]}>
              {t('document.truncated')}
            </Text>
          )}
          {doc.ocrUsed && (
            <Text style={[styles.note, { color: mutedText }]}>
              {t('document.ocrUsed')}
            </Text>
          )}
        </View>
      )}

      {finished && (
        <View style={styles.actions}>
          <SmallAction
            icon={copied ? 'checkmark' : 'copy-outline'}
            label={copied ? t('document.copied') : t('document.copyAll')}
            accessibilityLabel={t('document.copyAllA11y')}
            onPress={handleCopy}
          />
          <SmallAction
            icon="share-outline"
            label={t('document.shareText')}
            accessibilityLabel={t('document.shareTextA11y')}
            onPress={handleShareText}
          />
          <SmallAction
            icon="document-outline"
            label={savingDocx ? t('document.saving') : t('document.saveDocx')}
            accessibilityLabel={t('document.saveDocxA11y')}
            onPress={handleSaveDocx}
            busy={savingDocx}
          />
        </View>
      )}
      {actionError && <Text style={[styles.body, { color: danger }]}>{actionError}</Text>}

      {doc && results.length > 0 && (
        <Text style={[styles.sectionTitle, { color: text }]}>
          {doc.name}
          {job ? ` → ${job.target}` : ''}
        </Text>
      )}
    </View>
  );

  if (available !== true) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['bottom']}>
        <View style={styles.content}>
          {available === null ? (
            <View style={styles.centered}>
              <ActivityIndicator color={tint} />
              <Text style={[styles.body, { color: mutedText }]}>{t('screens.checkingServer')}</Text>
            </View>
          ) : (
            <View style={[styles.box, { borderColor: border, backgroundColor: card }]}>
              <Text style={[styles.body, { color: text }]}>
                {t('document.unavailable')}
              </Text>
              <Pressable
                onPress={recheck}
                accessibilityRole="button"
                accessibilityLabel={t('screens.checkAgain')}
                style={styles.linkButton}>
                <Text style={[styles.linkLabel, { color: tint }]}>{t('screens.checkAgain')}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['bottom']}>
      <FlatList
        data={results}
        keyExtractor={(_, index) => String(index)}
        renderItem={({ item }) => (
          <ResultParagraphRow
            original={item.original}
            translation={item.translation}
            target={job?.target ?? ''}
          />
        )}
        ListHeaderComponent={header}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      />
      <LanguagePickerModal
        visible={pickerOpen}
        languages={languages}
        selected={target ?? ''}
        onSelect={setTarget}
        onClose={() => setPickerOpen(false)}
      />
    </SafeAreaView>
  );
}

type SmallActionProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  busy?: boolean;
};

function SmallAction({ icon, label, accessibilityLabel, onPress, busy }: SmallActionProps) {
  const tint = useThemeColor({}, 'tint');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!busy, busy: !!busy }}
      style={[styles.smallAction, { borderColor: border, backgroundColor: card }]}>
      {busy ? (
        <ActivityIndicator size="small" color={tint} />
      ) : (
        <Ionicons name={icon} size={18} color={tint} />
      )}
      <Text style={[styles.smallActionLabel, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  header: { gap: 14, marginBottom: 4 },
  centered: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  languageLabel: { fontSize: 15, flexShrink: 1, marginRight: 8 },
  bold: { fontWeight: '700' },
  disabled: { opacity: 0.5 },
  note: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 21 },
  box: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  linkButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkLabel: { fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  smallAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
  },
  smallActionLabel: { fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 6 },
});
