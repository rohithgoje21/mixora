import type { Tone, TranslateResult } from '@/src/api/types';

export type ConversationTurn = {
  speaker: 'top' | 'bottom';
  original: string;
  translation: string;
  fromLanguage: string; // what the speaker reads/hears
  toLanguage: string; // what the other person reads/hears
};

export type HistoryEntry = {
  id: string;
  createdAt: string; // ISO timestamp
  // Missing on entries saved before Version 2 -- treat as 'translation'.
  kind?: 'translation' | 'conversation';
  inputText: string;
  targetLanguage: string; // for multi-target: the names joined with ", "
  targetBcp47: string;
  detectedLanguages: string[];
  result: TranslateResult; // the first (or only) target's result
  // Every target's result, when translated into several languages at once.
  results?: TranslateResult[];
  conversation?: ConversationTurn[];
  favourite: boolean;
};

export type ThemePreference = 'system' | 'light' | 'dark';

// Languages the app's own menus can be shown in.
export type AppLanguage = 'en' | 'hi' | 'te';
export type AppLanguageSetting = 'system' | AppLanguage;

export type RomanizedMode = 'under' | 'instead';

export type AppSettings = {
  defaultLanguage: string;
  backendUrlOverride: string | null;
  theme: ThemePreference;
  appLanguage: AppLanguageSetting;
  // Version 2
  showRomanized: boolean;
  romanizedMode: RomanizedMode;
  explanationLanguage: string;
  tone: Tone;
  multiTargetMode: boolean;
  multiTargets: string[];
  speechLanguage: string | null; // Quick voice mode; null = phone's language
  conversationLanguages: { top: string; bottom: string };
};
