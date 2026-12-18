import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getLanguages } from "@/src/api/client";
import type { Language } from "@/src/api/types";
import { HistoryDetail } from "@/src/components/HistoryDetail";
import { HistoryRow } from "@/src/components/HistoryRow";
import { useThemeColor } from "@/src/components/Themed";
import { useT } from "@/src/i18n";
import {
  clearHistory,
  deleteHistoryEntry,
  getHistory,
  toggleFavourite,
} from "@/src/storage/history";
import { getSettings } from "@/src/storage/settings";
import type { HistoryEntry } from "@/src/storage/types";

export default function HistoryScreen() {
  const t = useT();
  const background = useThemeColor({}, "background");
  const text = useThemeColor({}, "text");
  const mutedText = useThemeColor({}, "mutedText");
  const border = useThemeColor({}, "border");
  const card = useThemeColor({}, "card");
  const tint = useThemeColor({}, "tint");
  const danger = useThemeColor({}, "danger");

  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [query, setQuery] = useState("");
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [selected, setSelected] = useState<HistoryEntry | null>(null);
  const [backendUrlOverride, setBackendUrlOverride] = useState<string | null>(
    null,
  );
  const [languages, setLanguages] = useState<Language[]>([]);

  const load = useCallback(async () => {
    setEntries(await getHistory());
    const { backendUrlOverride: url } = await getSettings();
    setBackendUrlOverride(url);
    getLanguages(url)
      .then(setLanguages)
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (favouritesOnly && !e.favourite) return false;
      if (!q) return true;
      return (
        e.inputText.toLowerCase().includes(q) ||
        e.result.translation.toLowerCase().includes(q)
      );
    });
  }, [entries, query, favouritesOnly]);

  async function handleDelete(id: string) {
    Alert.alert(t("history.deleteTitle"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => setEntries(await deleteHistoryEntry(id)),
      },
    ]);
  }

  function handleClearAll() {
    const savedCount = entries.filter((e) => e.favourite).length;
    Alert.alert(
      t("history.clearTitle"),
      savedCount > 0
        ? t(
            savedCount === 1
              ? "history.clearKeepsSaved.one"
              : "history.clearKeepsSaved.other",
            { count: savedCount },
          )
        : t("history.cannotUndo"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("history.clearAll"),
          style: "destructive",
          onPress: async () => setEntries(await clearHistory()),
        },
      ],
    );
  }

  async function handleToggleFavourite(id: string) {
    setEntries(await toggleFavourite(id));
  }

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: background }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.header}>
        <Text style={[styles.heading, { color: text }]}>
          {t("history.title")}
        </Text>
        {entries.length > 0 && (
          <Pressable
            onPress={handleClearAll}
            accessibilityRole="button"
            accessibilityLabel={t("history.clearTitle")}
            style={styles.clearButton}
          >
            <Text style={{ color: danger, fontWeight: "600" }}>
              {t("history.clearAll")}
            </Text>
          </Pressable>
        )}
      </View>

      <View
        style={[
          styles.searchBox,
          { backgroundColor: card, borderColor: border },
        ]}
      >
        <Ionicons name="search" size={18} color={mutedText} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("history.search")}
          placeholderTextColor={mutedText}
          style={[styles.searchInput, { color: text }]}
          accessibilityLabel={t("history.search")}
        />
      </View>

      <View style={styles.filterRow}>
        {(["All", "Saved"] as const).map((label) => {
          const isActive = (label === "Saved") === favouritesOnly;
          return (
            <Pressable
              key={label}
              onPress={() => setFavouritesOnly(label === "Saved")}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={[
                styles.filterChip,
                { borderColor: isActive ? tint : border },
              ]}
            >
              <Text
                style={{
                  color: isActive ? tint : mutedText,
                  fontWeight: "600",
                }}
              >
                {label === "All" ? t("history.all") : t("history.saved")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: mutedText }]}>
            {entries.length === 0
              ? t("history.empty")
              : favouritesOnly && !query.trim()
                ? t("history.emptySaved")
                : t("history.noMatch")}
          </Text>
        }
        renderItem={({ item }) => (
          <HistoryRow
            entry={item}
            onPress={() => setSelected(item)}
            onLongPress={() => handleDelete(item.id)}
            onToggleFavourite={() => handleToggleFavourite(item.id)}
          />
        )}
      />

      <Modal
        visible={selected !== null}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView style={[styles.screen, { backgroundColor: background }]}>
          <View style={styles.header}>
            <Text style={[styles.heading, { color: text }]}>
              {selected?.kind === "conversation"
                ? t("history.conversation")
                : t("history.translation")}
            </Text>
            <Pressable
              onPress={() => setSelected(null)}
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              style={styles.clearButton}
            >
              <Ionicons name="close" size={26} color={mutedText} />
            </Pressable>
          </View>
          {selected && (
            <FlatList
              data={[selected]}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <HistoryDetail
                  entry={item}
                  languages={languages}
                  backendUrlOverride={backendUrlOverride}
                />
              )}
            />
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
  },
  clearButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
  },
  filterChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  empty: {
    textAlign: "center",
    marginTop: 48,
    fontSize: 14,
  },
});
