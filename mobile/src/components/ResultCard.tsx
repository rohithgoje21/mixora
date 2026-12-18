import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useEffectEvent, useState } from "react";
import { Pressable, Share, StyleSheet, Switch, Text, View } from "react-native";

import { reportTranslation, romanize } from "@/src/api/client";
import type {
  Alternative,
  Capabilities,
  Tone,
  TranslateResult,
} from "@/src/api/types";
import { useT } from "@/src/i18n";
import { BASIC_CAPABILITIES } from "@/src/hooks/useCapabilities";
import { isLatinScriptLanguage, isRtlLanguage } from "@/src/constants/rtl";
import { setFavourite } from "@/src/storage/history";
import { getSettings, updateSettings } from "@/src/storage/settings";
import type { RomanizedMode } from "@/src/storage/types";
import { hasVoiceFor, speakText, stopSpeaking } from "@/src/utils/speech";
import { AlternativesSheet } from "./AlternativesSheet";
import { DetectedLanguagesRow } from "./DetectedLanguagesRow";
import { ExplainSheet } from "./ExplainSheet";
import { IconButton } from "./IconButton";
import { ReportModal } from "./ReportModal";
import { SentenceList } from "./SentenceList";
import { useThemeColor } from "./Themed";
import { WordsSheet } from "./WordsSheet";

type Props = {
  // Give the card a `key` that changes with each new translation, so its
  // local edits (alternatives picked) start fresh.
  result: TranslateResult;
  targetBcp47: string;
  inputText: string;
  backendUrlOverride?: string | null;
  capabilities?: Capabilities;
  tone?: Tone;
  // The History entry this result was saved as: shows the Save star.
  historyId?: string;
  initiallySaved?: boolean;
  onSavedChange?: (saved: boolean) => void;
};

type DisplayMode = "full" | "sentences";

/** Swaps one sentence's translation for a picked alternative, in the
 * sentence list and in the full translation. */
function withAlternative(
  result: TranslateResult,
  index: number,
  alt: Alternative,
): TranslateResult {
  const old = result.sentences[index];
  const sentences = result.sentences.map((s, i) =>
    i === index
      ? { ...s, translation: alt.translation, romanized: alt.romanized ?? null }
      : s,
  );
  const translation = result.translation.includes(old.translation)
    ? result.translation.replace(old.translation, () => alt.translation)
    : sentences.map((s) => s.translation).join(" ");
  let romanized = result.romanized;
  if (romanized) {
    romanized =
      old.romanized && alt.romanized && romanized.includes(old.romanized)
        ? romanized.replace(old.romanized, () => alt.romanized as string)
        : sentences.map((s) => s.romanized ?? "").join(" ");
  }
  return { ...result, sentences, translation, romanized };
}

export function ResultCard({
  result,
  targetBcp47,
  inputText,
  backendUrlOverride,
  capabilities = BASIC_CAPABILITIES,
  tone = "natural",
  historyId,
  initiallySaved = false,
  onSavedChange,
}: Props) {
  const t = useT();
  const card = useThemeColor({}, "card");
  const border = useThemeColor({}, "border");
  const tint = useThemeColor({}, "tint");
  const text = useThemeColor({}, "text");
  const mutedText = useThemeColor({}, "mutedText");

  const [current, setCurrent] = useState(result);
  const [view, setView] = useState<DisplayMode>("full");
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(true);
  const [showRomanized, setShowRomanized] = useState(false);
  const [romanizedMode, setRomanizedMode] = useState<RomanizedMode>("under");
  const [explanationLanguage, setExplanationLanguage] = useState("English");
  const [alternativesFor, setAlternativesFor] = useState<number | null>(null);
  const [wordsFor, setWordsFor] = useState<number | null>(null);
  const [explainFor, setExplainFor] = useState<number | null>(null);
  const [saved, setSaved] = useState(initiallySaved);

  const target = current.target_language;
  const rtl = isRtlLanguage(target);
  const canRomanize = capabilities.romanize && !isLatinScriptLanguage(target);
  const romanizedVisible = canRomanize && showRomanized;

  useEffect(() => {
    let active = true;
    getSettings().then((settings) => {
      if (!active) return;
      setShowRomanized(settings.showRomanized);
      setRomanizedMode(settings.romanizedMode);
      setExplanationLanguage(settings.explanationLanguage);
    });
    hasVoiceFor(targetBcp47).then((available) => {
      if (!active) return;
      setVoiceAvailable(available);
    });
    return () => {
      active = false;
    };
  }, [targetBcp47]);

  // Fetch English letters on demand when the result came without them.
  const missingRomanized = useEffectEvent(() =>
    current.romanized
      ? null
      : [current.translation, ...current.sentences.map((s) => s.translation)],
  );

  useEffect(() => {
    if (!romanizedVisible) return;
    const texts = missingRomanized();
    if (!texts) return;
    let active = true;
    romanize(texts, target, backendUrlOverride)
      .then(([full, ...perSentence]) => {
        if (!active) return;
        setCurrent((prev) => ({
          ...prev,
          romanized: full,
          sentences: prev.sentences.map((s, i) => ({
            ...s,
            romanized: perSentence[i] ?? null,
          })),
        }));
      })
      .catch(
        () =>
          active && setVoiceWarning(t("results.romanizeFailed")),
      );
    return () => {
      active = false;
    };
  }, [romanizedVisible, target, backendUrlOverride, t]);

  const shownText =
    romanizedVisible && romanizedMode === "instead" && current.romanized
      ? current.romanized
      : current.translation;

  async function toggleRomanized(value: boolean) {
    setShowRomanized(value);
    await updateSettings({ showRomanized: value });
  }

  async function handleCopy() {
    await Clipboard.setStringAsync(shownText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleShare() {
    try {
      await Share.share({ message: shownText });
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
    // Always the native script, so pronunciation stays right.
    const spoken = await speakText(
      current.translation,
      targetBcp47,
      target,
      () => setSpeaking(false),
    );
    if (!spoken.ok) {
      setVoiceWarning(spoken.message);
      return;
    }
    setSpeaking(true);
  }

  async function toggleSaved() {
    if (!historyId) return;
    const next = !saved;
    setSaved(next);
    onSavedChange?.(next);
    await setFavourite(historyId, next);
  }

  function handleSelectLanguage(language: string | null) {
    setHighlighted(language);
    if (language !== null) setView("sentences");
  }

  const alternativesSentence =
    alternativesFor !== null
      ? (current.sentences[alternativesFor] ?? null)
      : null;
  const wordsSentence =
    wordsFor !== null
      ? (current.sentences[wordsFor]?.translation ?? null)
      : null;
  const explainSentence =
    explainFor !== null ? (current.sentences[explainFor] ?? null) : null;
  const englishLetterLanguages = current.sentences
    .filter((s) => s.english_letters)
    .map((s) => s.detected_language);

  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
      <View style={styles.topRow}>
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setView("full")}
            accessibilityRole="tab"
            accessibilityState={{ selected: view === "full" }}
            style={[styles.tab, view === "full" && { borderColor: tint }]}
          >
            <Text
              style={[
                styles.tabLabel,
                { color: view === "full" ? tint : mutedText },
              ]}
            >
              {t("results.fullText")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setView("sentences")}
            accessibilityRole="tab"
            accessibilityState={{ selected: view === "sentences" }}
            style={[styles.tab, view === "sentences" && { borderColor: tint }]}
          >
            <Text
              style={[
                styles.tabLabel,
                { color: view === "sentences" ? tint : mutedText },
              ]}
            >
              {t("results.sentenceBySentence")}
            </Text>
          </Pressable>
        </View>
        {historyId && (
          <Pressable
            onPress={toggleSaved}
            accessibilityRole="button"
            accessibilityLabel={
              saved ? t("results.removeSaved") : t("results.save")
            }
            accessibilityState={{ selected: saved }}
            hitSlop={8}
            style={styles.star}
          >
            <Ionicons
              name={saved ? "star" : "star-outline"}
              size={22}
              color={saved ? tint : mutedText}
            />
          </Pressable>
        )}
      </View>

      <DetectedLanguagesRow
        languages={current.detected_languages}
        selected={highlighted}
        onSelect={handleSelectLanguage}
        englishLetters={englishLetterLanguages}
      />

      <View style={styles.content}>
        {view === "full" ? (
          <View>
            {!(
              romanizedVisible &&
              romanizedMode === "instead" &&
              current.romanized
            ) && (
              <Text
                selectable
                style={[styles.fullText, { color: text }, rtl && styles.rtl]}
              >
                {current.translation}
              </Text>
            )}
            {romanizedVisible && current.romanized ? (
              <Text
                selectable
                style={
                  romanizedMode === "instead"
                    ? [styles.fullText, { color: text }]
                    : [styles.romanized, { color: mutedText }]
                }
              >
                {current.romanized}
              </Text>
            ) : null}
          </View>
        ) : (
          <SentenceList
            sentences={current.sentences}
            targetLanguage={target}
            targetBcp47={targetBcp47}
            highlightedLanguage={highlighted}
            onVoiceMissing={setVoiceWarning}
            canSpeak={voiceAvailable}
            showRomanized={romanizedVisible}
            romanizedMode={romanizedMode}
            onMoreOptions={
              capabilities.alternatives ? setAlternativesFor : undefined
            }
            onWordByWord={
              capabilities.engine !== "unknown" ? setWordsFor : undefined
            }
            onExplain={capabilities.explain ? setExplainFor : undefined}
          />
        )}
      </View>

      {view === "sentences" && capabilities.engine !== "unknown" && (
        <Text style={[styles.hint, { color: mutedText }]}>
          {t("results.tapSentenceHint")}
        </Text>
      )}

      {canRomanize && (
        <View style={[styles.toggleRow, { borderColor: border }]}>
          <Text style={[styles.toggleLabel, { color: text }]}>
            {t("results.showEnglishLetters")}
          </Text>
          <Switch
            value={showRomanized}
            onValueChange={toggleRomanized}
            accessibilityLabel={t("results.showEnglishLetters")}
          />
        </View>
      )}

      {!voiceAvailable && (
        <Text style={[styles.warning, { color: mutedText }]}>
          {t("results.noVoice", { language: target })}
        </Text>
      )}
      {voiceWarning && (
        <Text style={[styles.warning, { color: mutedText }]}>
          {voiceWarning}
        </Text>
      )}

      <View style={[styles.actions, { borderColor: border }]}>
        <IconButton
          icon={copied ? "checkmark" : "copy-outline"}
          label={copied ? t("results.copied") : t("results.copy")}
          onPress={handleCopy}
        />
        <IconButton
          icon="share-social-outline"
          label={t("results.share")}
          onPress={handleShare}
        />
        {voiceAvailable && (
          <IconButton
            icon={speaking ? "stop-circle-outline" : "volume-high-outline"}
            label={speaking ? t("results.stop") : t("results.readAloud")}
            onPress={handleSpeak}
          />
        )}
        <IconButton
          icon="flag-outline"
          label={t("results.report")}
          onPress={() => setReportOpen(true)}
        />
      </View>

      <AlternativesSheet
        sentence={alternativesSentence}
        targetLanguage={target}
        tone={tone}
        showRomanized={romanizedVisible}
        backendUrlOverride={backendUrlOverride}
        onPick={(alt) => {
          if (alternativesFor !== null)
            setCurrent((prev) => withAlternative(prev, alternativesFor, alt));
          setAlternativesFor(null);
        }}
        onClose={() => setAlternativesFor(null)}
      />

      <WordsSheet
        sentence={wordsSentence}
        language={target}
        bcp47={targetBcp47}
        explanationLanguage={explanationLanguage}
        canSpeak={voiceAvailable}
        backendUrlOverride={backendUrlOverride}
        onClose={() => setWordsFor(null)}
      />

      <ExplainSheet
        sentence={explainSentence?.original ?? null}
        language={explainSentence?.detected_language ?? ""}
        explanationLanguage={explanationLanguage}
        backendUrlOverride={backendUrlOverride}
        onClose={() => setExplainFor(null)}
      />

      <ReportModal
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmit={(reason) =>
          reportTranslation(
            {
              original_text: inputText,
              target_language: target,
              translation: current.translation,
              reason,
            },
            backendUrlOverride,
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
    overflow: "hidden",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  tabs: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  star: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  tab: {
    borderBottomWidth: 2,
    borderColor: "transparent",
    paddingBottom: 8,
    marginRight: 8,
    minHeight: 44,
    justifyContent: "flex-end",
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  content: {
    marginTop: 12,
  },
  fullText: {
    fontSize: 16,
    lineHeight: 24,
  },
  romanized: {
    fontSize: 15,
    lineHeight: 22,
    fontStyle: "italic",
    marginTop: 8,
  },
  rtl: {
    writingDirection: "rtl",
    textAlign: "right",
  },
  hint: {
    fontSize: 12,
    marginTop: 8,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 48,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  warning: {
    fontSize: 12,
    marginTop: 8,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
});
