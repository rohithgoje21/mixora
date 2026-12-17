import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppSettings } from './types';

const KEY = 'mixed-translator:settings';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultLanguage: 'English',
  backendUrlOverride: null,
  theme: 'system',
};

export async function getSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const updated = { ...current, ...patch };
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
  return updated;
}
