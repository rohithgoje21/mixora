// Languages written right to left (Perso-Arabic script) among our targets.
const RTL_LANGUAGES = new Set(['Arabic', 'Urdu', 'Kashmiri', 'Sindhi']);

// Targets already written in English letters: "Show in English letters" is
// pointless for these, so it's hidden.
const LATIN_SCRIPT_LANGUAGES = new Set(['English', 'Spanish', 'French', 'German']);

export function isRtlLanguage(name: string): boolean {
  return RTL_LANGUAGES.has(name);
}

export function isLatinScriptLanguage(name: string): boolean {
  return LATIN_SCRIPT_LANGUAGES.has(name);
}
