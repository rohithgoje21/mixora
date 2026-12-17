import AsyncStorage from '@react-native-async-storage/async-storage';

import type { TranslateResult } from '@/src/api/types';
import type { HistoryEntry } from './types';

const KEY = 'mixed-translator:history';
const MAX_ENTRIES = 200;

export async function getHistory(): Promise<HistoryEntry[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as HistoryEntry[];
  } catch {
    return [];
  }
}

async function save(entries: HistoryEntry[]): Promise<HistoryEntry[]> {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
  return entries;
}

export async function addHistoryEntry(entry: {
  inputText: string;
  targetLanguage: string;
  targetBcp47: string;
  result: TranslateResult;
}): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  const newEntry: HistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    inputText: entry.inputText,
    targetLanguage: entry.targetLanguage,
    targetBcp47: entry.targetBcp47,
    detectedLanguages: entry.result.detected_languages,
    result: entry.result,
    favourite: false,
  };
  const updated = [newEntry, ...existing].slice(0, MAX_ENTRIES);
  return save(updated);
}

export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  return save(existing.filter((e) => e.id !== id));
}

export async function clearHistory(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export async function toggleFavourite(id: string): Promise<HistoryEntry[]> {
  const existing = await getHistory();
  const updated = existing.map((e) => (e.id === id ? { ...e, favourite: !e.favourite } : e));
  return save(updated);
}
