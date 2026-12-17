export type Language = {
  name: string;
  native_name: string;
  bcp47: string;
};

export type SentenceResult = {
  original: string;
  detected_language: string;
  translation: string;
};

export type TranslateResult = {
  target_language: string;
  sentences: SentenceResult[];
  translation: string;
  detected_languages: string[];
};
