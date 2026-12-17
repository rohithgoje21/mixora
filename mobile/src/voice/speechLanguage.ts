import type { Language } from '@/src/api/types';

/** The phone's own language as a BCP-47 tag, e.g. "te-IN". */
export function phoneLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en-US';
  } catch {
    return 'en-US';
  }
}

function primarySubtag(bcp47: string): string {
  return bcp47.split('-')[0].toLowerCase();
}

/** The Mixora language whose `bcp47` matches the tag (exactly, else by its first part). */
export function findLanguageByBcp47(languages: Language[], bcp47: string): Language | undefined {
  const exact = languages.find((l) => l.bcp47.toLowerCase() === bcp47.toLowerCase());
  return exact ?? languages.find((l) => primarySubtag(l.bcp47) === primarySubtag(bcp47));
}
