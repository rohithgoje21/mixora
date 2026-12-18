import { useSyncExternalStore } from 'react';

import { getSettings, updateSettings } from '@/src/storage/settings';
import type { AppLanguage, AppLanguageSetting } from '@/src/storage/types';
import { dictionaries, type StringKey } from './strings';

export type { AppLanguage, AppLanguageSetting, StringKey };

/** The menu languages the app itself can show, in their own script. */
export const APP_LANGUAGES: { value: AppLanguage; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'te', label: 'తెలుగు' },
];

/** The phone's own language, if the app has menus in it; else English. */
export function phoneLanguage(): AppLanguage {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    if (locale.startsWith('hi')) return 'hi';
    if (locale.startsWith('te')) return 'te';
  } catch {
    // Intl missing: fall through to English.
  }
  return 'en';
}

let current: AppLanguage = phoneLanguage();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function apply(setting: AppLanguageSetting) {
  const next = setting === 'system' ? phoneLanguage() : setting;
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

/** Reads the saved choice; call once when a root component starts. */
export async function loadAppLanguage(): Promise<void> {
  apply((await getSettings()).appLanguage);
}

export async function setAppLanguage(setting: AppLanguageSetting): Promise<void> {
  apply(setting);
  await updateSettings({ appLanguage: setting });
}

export function currentAppLanguage(): AppLanguage {
  return current;
}

/**
 * The text for `key` in the current menu language (English if missing),
 * with `{name}` placeholders filled from `params`.
 * Plain function, so non-React code (error messages) can use it too.
 */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const text = dictionaries[current][key] ?? dictionaries.en[key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  );
}

/** Use in components: re-renders them when the menu language changes. */
export function useT(): typeof t {
  useSyncExternalStore(subscribe, currentAppLanguage);
  return t;
}
