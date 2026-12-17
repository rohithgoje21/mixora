// Mirrors docs/API_V2.md -- change both together.

export type LanguageGroup = 'indian' | 'other';

export type Language = {
  name: string;
  native_name: string;
  bcp47: string;
  script?: string;
  group?: LanguageGroup;
  beta?: boolean;
};

export type Tone = 'natural' | 'formal' | 'casual' | 'simple';

export type SentenceResult = {
  original: string;
  detected_language: string;
  translation: string;
  romanized?: string | null;
};

export type TranslateResult = {
  target_language: string;
  sentences: SentenceResult[];
  translation: string;
  romanized?: string | null;
  detected_languages: string[];
};

export type MultiTranslateResult = {
  results: TranslateResult[];
};

export type Capabilities = {
  engine: string;
  tone: boolean;
  alternatives: boolean;
  alternative_notes: boolean;
  word_details: boolean;
  romanize: boolean;
  ocr: boolean;
  transcribe: boolean;
  documents: boolean;
  max_targets: number;
};

export type Alternative = {
  translation: string;
  note: string | null;
  romanized: string | null;
};

export type WordInfo = {
  text: string;
  romanized: string | null;
  meaning: string;
  part_of_speech: string | null;
  note: string | null;
};

export type ImageTextResult = {
  extracted_text: string;
  result: TranslateResult | null;
};

export type TranscribeResult = {
  transcript: string;
  detected_language: string;
};

export type ExtractedDocument = {
  paragraphs: string[];
  truncated: boolean;
  pages: number;
  ocr_used: boolean;
};

export type UploadFile = {
  uri: string;
  name: string;
  mimeType: string;
};
