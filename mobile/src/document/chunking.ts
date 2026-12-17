// Splits a document into chunks for /translate-paragraphs (at most 40
// paragraphs and 5,000 characters per request; we aim for ~3,000).

export const CHUNK_CHARS = 3000;
export const CHUNK_MAX_PARAGRAPHS = 40;

/** A piece of text sent for translation: a whole paragraph, or part of a long one. */
export type Unit = { paragraph: number; text: string };

// Sentence ends in the scripts we support: Latin, Devanagari danda,
// CJK full stops, Arabic/Urdu question mark.
const ENDS = '.!?।॥。！？؟';
// CJK sentence ends need no space after them.
const CJK_ENDS = '。！？';
const CLOSERS = '"\'”’)]';
const isSpace = (ch: string) => /\s/.test(ch);

// Lossless: the pieces joined together give back exactly `text`.
function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  let i = 0;
  while (i < text.length) {
    if (!ENDS.includes(text[i])) {
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < text.length && (ENDS.includes(text[j]) || CLOSERS.includes(text[j]))) j += 1;
    const followedBySpace = j < text.length && isSpace(text[j]);
    while (j < text.length && isSpace(text[j])) j += 1;
    // "3.14" or "e.g.x" is not a sentence end; "end. Next" and "終わり。次" are.
    if (followedBySpace || CJK_ENDS.includes(text[i]) || j >= text.length) {
      sentences.push(text.slice(start, j));
      start = j;
    }
    i = j;
  }
  if (start < text.length) sentences.push(text.slice(start));
  return sentences;
}

// Last resort for a single "sentence" longer than the limit: cut at the
// last space before the limit (or hard-cut text with no spaces).
function hardSplit(text: string, maxChars: number): string[] {
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > maxChars) {
    const space = rest.lastIndexOf(' ', maxChars - 1);
    const cut = space > maxChars / 2 ? space + 1 : maxChars;
    pieces.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) pieces.push(rest);
  return pieces;
}

/** Splits one over-long paragraph into pieces of at most `maxChars`, at sentence boundaries. */
export function splitLongParagraph(text: string, maxChars = CHUNK_CHARS): string[] {
  if (text.length <= maxChars) return [text];
  const pieces: string[] = [];
  let current = '';
  for (const sentence of splitSentences(text).flatMap((s) => hardSplit(s, maxChars))) {
    if (current && current.length + sentence.length > maxChars) {
      pieces.push(current);
      current = '';
    }
    current += sentence;
  }
  if (current) pieces.push(current);
  return pieces.map((p) => p.trim()).filter(Boolean);
}

/** Groups paragraphs into chunks of units at paragraph boundaries. */
export function buildChunks(
  paragraphs: string[],
  maxChars = CHUNK_CHARS,
  maxCount = CHUNK_MAX_PARAGRAPHS
): Unit[][] {
  const units: Unit[] = paragraphs.flatMap((text, paragraph) =>
    splitLongParagraph(text, maxChars).map((piece) => ({ paragraph, text: piece }))
  );
  const chunks: Unit[][] = [];
  let current: Unit[] = [];
  let chars = 0;
  for (const unit of units) {
    if (current.length > 0 && (chars + unit.text.length > maxChars || current.length >= maxCount)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(unit);
    chars += unit.text.length;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

// Scripts written without spaces between sentences.
const NO_SPACE_LANGUAGES = /^(Japanese|Chinese)/i;

/**
 * Puts translated units back together, one string per original paragraph
 * (pieces of a split paragraph are re-joined). Paragraphs not translated
 * yet come back as null.
 */
export function joinTranslations(
  paragraphCount: number,
  units: Unit[],
  translations: string[],
  targetLanguage: string
): (string | null)[] {
  const joiner = NO_SPACE_LANGUAGES.test(targetLanguage) ? '' : ' ';
  const parts: string[][] = Array.from({ length: paragraphCount }, () => []);
  const expected = new Array<number>(paragraphCount).fill(0);
  units.forEach((unit, i) => {
    expected[unit.paragraph] += 1;
    if (i < translations.length) parts[unit.paragraph].push(translations[i].trim());
  });
  return parts.map((pieces, i) =>
    pieces.length === expected[i] && pieces.length > 0 ? pieces.join(joiner) : null
  );
}
