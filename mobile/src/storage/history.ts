import AsyncStorage from '@react-native-async-storage/async-storage';

import type { TranslateResult } from '@/src/api/types';
import type { ConversationTurn, HistoryEntry } from './types';

const KEY = 'mixed-translator:history';
// Saved (starred) entries never count towards this and are never dropped.
const MAX_UNSAVED_ENTRIES = 200;

export async function getHistory(): Promise<HistoryEntry[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as HistoryEntry[];
  } catch {
    return [];
  }
}

export async function saveHistory(entries: HistoryEntry[]): Promise<HistoryEntry[]> {
  let unsaved = 0;
  const kept = entries.filter((e) => e.favourite || ++unsaved <= MAX_UNSAVED_ENTRIES);
  await AsyncStorage.setItem(KEY, JSON.stringify(kept));
  return kept;
}

const save = saveHistory;

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function prepend(entry: HistoryEntry): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  return save([entry, ...existing]);
}

/** Saves one translation; pass several results for a multi-target
 * translation. Returns the new entry's id. */
export async function addHistoryEntry(entry: {
  inputText: string;
  targetBcp47: string;
  results: TranslateResult[];
}): Promise<string> {
  const [first] = entry.results;
  const id = newId();
  await prepend({
    id,
    createdAt: new Date().toISOString(),
    kind: 'translation',
    inputText: entry.inputText,
    targetLanguage: entry.results.map((r) => r.target_language).join(', '),
    targetBcp47: entry.targetBcp47,
    detectedLanguages: first.detected_languages,
    result: first,
    results: entry.results.length > 1 ? entry.results : undefined,
    favourite: false,
  });
  return id;
}

/** Saves a whole conversation as one History entry. */
export async function addConversationEntry(
  turns: ConversationTurn[],
  languages: { top: string; bottom: string }
): Promise<HistoryEntry[]> {
  const inputText = turns.map((t) => t.original).join('\n');
  const translation = turns.map((t) => t.translation).join('\n');
  return prepend({
    id: newId(),
    createdAt: new Date().toISOString(),
    kind: 'conversation',
    inputText,
    targetLanguage: `${languages.bottom} ↔ ${languages.top}`,
    targetBcp47: 'en-IN',
    detectedLanguages: [],
    result: {
      target_language: languages.top,
      sentences: [],
      translation,
      detected_languages: [],
    },
    conversation: turns,
    favourite: false,
  });
}

export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  return save(existing.filter((e) => e.id !== id));
}

/** Clears History but keeps saved (starred) entries. */
export async function clearHistory(): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  return save(existing.filter((e) => e.favourite));
}

export async function setFavourite(id: string, favourite: boolean): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  return save(existing.map((e) => (e.id === id ? { ...e, favourite } : e)));
}

export async function toggleFavourite(id: string): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  const updated = existing.map((e) => (e.id === id ? { ...e, favourite: !e.favourite } : e));
  return save(updated);
}
