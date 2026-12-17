const RTL_LANGUAGES = new Set(['Arabic', 'Urdu']);

export function isRtlLanguage(name: string): boolean {
  return RTL_LANGUAGES.has(name);
}
