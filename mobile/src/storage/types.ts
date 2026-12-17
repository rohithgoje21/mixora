import type { TranslateResult } from '@/src/api/types';

export type HistoryEntry = {
  id: string;
  createdAt: string; // ISO timestamp
  inputText: string;
  targetLanguage: string;
  targetBcp47: string;
  detectedLanguages: string[];
  result: TranslateResult;
  favourite: boolean;
};

export type ThemePreference = 'system' | 'light' | 'dark';

export type AppSettings = {
  defaultLanguage: string;
  backendUrlOverride: string | null;
  theme: ThemePreference;
};
