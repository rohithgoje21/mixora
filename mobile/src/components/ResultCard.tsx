import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { reportTranslation } from '@/src/api/client';
import type { TranslateResult } from '@/src/api/types';
import { isRtlLanguage } from '@/src/constants/rtl';
import { speakText, stopSpeaking } from '@/src/utils/speech';
import { DetectedLanguagesRow } from './DetectedLanguagesRow';
import { IconButton } from './IconButton';
import { ReportModal } from './ReportModal';
import { SentenceList } from './SentenceList';
import { useThemeColor } from './Themed';

type Props = {
  result: TranslateResult;
  targetBcp47: string;
  inputText: string;
  backendUrlOverride?: string | null;
};

type DisplayMode = 'full' | 'sentences';

export function ResultCard({ result, targetBcp47, inputText, backendUrlOverride }: Props) {
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const tint = useThemeColor({}, 'tint');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');

  const [view, setView] = useState<DisplayMode>('full');
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const rtl = isRtlLanguage(result.target_language);

  async function handleCopy() {
    await Clipboard.setStringAsync(result.translation);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleShare() {
    try {
      await Share.share({ message: result.translation });
    } catch {
      // user cancelled the share sheet -- nothing to do
    }
  }

  async function handleSpeak() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const spoken = await speakText(result.translation, targetBcp47, result.target_language, () =>
      setSpeaking(false)
    );
    if (!spoken.ok) {
      setVoiceWarning(spoken.message);
      return;
    }
    setSpeaking(true);
  }

  function handleSelectLanguage(language: string | null) {
    setHighlighted(language);
    if (language !== null) setView('sentences');
  }

  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
      <View style={styles.tabs}>
        <Pressable
          onPress={() => setView('full')}
          style={[styles.tab, view === 'full' && { borderColor: tint }]}>
          <Text style={[styles.tabLabel, { color: view === 'full' ? tint : mutedText }]}>
            Full text
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setView('sentences')}
          style={[styles.tab, view === 'sentences' && { borderColor: tint }]}>
          <Text style={[styles.tabLabel, { color: view === 'sentences' ? tint : mutedText }]}>
            Sentence by sentence
          </Text>
        </Pressable>
      </View>

      <DetectedLanguagesRow
        languages={result.detected_languages}
        selected={highlighted}
        onSelect={handleSelectLanguage}
      />

      <View style={styles.content}>
        {view === 'full' ? (
          <Text selectable style={[styles.fullText, { color: text }, rtl && styles.rtl]}>
            {result.translation}
          </Text>
        ) : (
          <SentenceList
            sentences={result.sentences}
            targetLanguage={result.target_language}
            targetBcp47={targetBcp47}
            highlightedLanguage={highlighted}
            onVoiceMissing={setVoiceWarning}
          />
        )}
      </View>

      {voiceWarning && (
        <Text style={[styles.warning, { color: mutedText }]}>{voiceWarning}</Text>
      )}

      <View style={[styles.actions, { borderColor: border }]}>
        <IconButton
          icon={copied ? 'checkmark' : 'copy-outline'}
          label={copied ? 'Copied' : 'Copy'}
          onPress={handleCopy}
        />
        <IconButton icon="share-social-outline" label="Share" onPress={handleShare} />
        <IconButton
          icon={speaking ? 'stop-circle-outline' : 'volume-high-outline'}
          label={speaking ? 'Stop' : 'Read aloud'}
          onPress={handleSpeak}
        />
        <IconButton icon="flag-outline" label="Report" onPress={() => setReportOpen(true)} />
      </View>

      <ReportModal
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmit={(reason) =>
          reportTranslation(
            {
              original_text: inputText,
              target_language: result.target_language,
              translation: result.translation,
              reason,
            },
            backendUrlOverride
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginTop: 16,
    overflow: 'hidden',
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tab: {
    borderBottomWidth: 2,
    borderColor: 'transparent',
    paddingBottom: 8,
    marginRight: 8,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    marginTop: 12,
  },
  fullText: {
    fontSize: 16,
    lineHeight: 24,
  },
  rtl: {
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  warning: {
    fontSize: 12,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
});
