# Mixora backend API (Version 2)

The contract between `backend/` and `mobile/src/api/`. Change both sides
together.

## Common rules

- Every POST endpoint uses the `require_app_key` and `rate_limit` guards.
- Errors are JSON `{"detail": "<friendly message>"}`. The app shows
  `detail` as is, so it must be readable by ordinary users.
- Status codes:

  | Code | Meaning |
  |---|---|
  | 413 | File too large / audio too long |
  | 415 | Unsupported file type |
  | 422 | Invalid input |
  | 429 | Rate limited |
  | 502 | Engine failed |
  | 503 | Feature not available on this server |
  | 504 | Timed out |
- Language identifiers are the English `name` from `/languages`, for
  example `"Telugu"` or `"Chinese (Simplified)"`.
- Never store uploaded images, audio or documents. Process them in memory
  or a temp file, then delete it in a `finally` block.

## GET /languages

Returns all 30 target languages: the Indian group first, in list order,
then the other group.

```json
[{"name": "Telugu", "native_name": "తెలుగు", "bcp47": "te-IN",
  "script": "Telugu", "group": "indian", "beta": false}]
```

- `group` is `"indian"` or `"other"`.
- `beta` is true for Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri,
  Santali and Sindhi.
- The new language names are exactly: `Assamese`, `Bodo`, `Dogri`,
  `Kashmiri`, `Konkani`, `Maithili`, `Manipuri`, `Nepali`, `Odia`,
  `Punjabi`, `Sanskrit`, `Santali`, `Sindhi`.
  - Use `native_name` "মৈতৈলোন্" for Manipuri.
  - The native script for Santali is Ol Chiki.

## GET /capabilities

What this server and engine support. The app hides anything that is
`false`.

```json
{"engine": "gemini", "tone": true, "alternatives": true,
 "alternative_notes": true, "word_details": true, "romanize": true,
 "explain": true, "ocr": true, "transcribe": false, "documents": true, "max_targets": 3}
```

- `transcribe` is true only if Whisper is enabled (`WHISPER_ENABLED`) and
  its model loaded.
- `ocr` is true only if the `tesseract` binary is found.
- For the open-source engine: `tone`, `alternative_notes`,
  `word_details` and `explain` are false; `alternatives` and `romanize` are true
  (alternatives are the model's other beam-search results).

## POST /translate

```json
{"text": "...", "target_language": "Telugu",
 "tone": "natural", "romanize": false}
```

- `text`: 1-5000 characters.
- `tone`: one of `natural` (default), `formal`, `casual` or `simple`. If
  the engine does not support tone, it is ignored.
- `romanize`: default false.
- Instead of `target_language`, send `"target_languages": ["Telugu",
  "Hindi", "English"]`, with 1-3 unique items. Send exactly one of the two
  fields, otherwise the request fails with 422.

Single-target response:

```json
{"target_language": "Telugu",
 "sentences": [{"original": "...", "detected_language": "Spanish",
                "translation": "...", "romanized": "vijayam ...",
                "english_letters": false}],
 "translation": "...", "romanized": "...",
 "detected_languages": ["Spanish"]}
```

- `romanized` (on each sentence and on the whole) is null unless
  `romanize` is true **and** the target language is not written in Latin
  script.
- `english_letters` is true when the original sentence is a language with
  its own script typed in English letters (Hinglish, Tenglish...: "nenu
  late avtha" detected as Telugu). Worked out by the backend from the
  letters used, so it works with every engine.

Multi-target response:

```json
{"results": [<single-target response>, ...]}
```

- Results come in the same order as `target_languages`.
- The source is split and detected once, and that is reused for every
  target. The remaining targets run in parallel.

## POST /romanize

Converts text to easy-to-read English letters, with no engine call. The
app uses this when the user turns on "Show in English letters" after a
result is already on screen.

```json
{"texts": ["విజయం", "..."], "language": "Telugu"}
```

- Up to 50 texts, 20,000 characters in total.
- Returns `{"romanized": ["vijayam", "..."]}` in the same order. A text
  already in Latin script comes back unchanged.

## POST /alternatives

```json
{"sentence": "<original sentence>", "target_language": "Telugu",
 "current_translation": "...", "tone": "natural"}
```

```json
{"alternatives": [{"translation": "...", "note": "more formal",
                   "romanized": null}]}
```

- Up to 3 items, each different from `current_translation`.
- `note` is 3-5 words, or null for the open-source engine.
- `romanized` is always filled for non-Latin-script targets.
- Results are cached in memory, keyed by (sentence, target, tone).

## POST /words

```json
{"sentence": "<a translated sentence>", "language": "Telugu",
 "explanation_language": "English"}
```

```json
{"words": [{"text": "విజయం", "romanized": "vijayam", "meaning": "success",
            "part_of_speech": "noun", "note": "Common word ..."}]}
```

- Fixed phrases stay together as one item.
- Chinese is segmented with jieba; Japanese with fugashi.
- `part_of_speech` and `note` are null for the open-source engine.
- Results are cached in memory, keyed by (sentence, language,
  explanation_language).

## POST /explain

```json
{"sentence": "<an original sentence>", "language": "English",
 "explanation_language": "English"}
```

```json
{"meaning": "They mean the exam was very easy.",
 "notes": [{"phrase": "piece of cake",
            "explanation": "An idiom for something very easy."}]}
```

- `language` is the sentence's detected language (any name).
- `explanation_language` must be a supported language (default English).
- `notes`: up to 4 slang words, idioms or cultural references; may be
  empty.
- 503 when the engine can't explain (`explain` false in /capabilities).
- Results are cached in memory.

## POST /translate-image (multipart/form-data)

Fields:
- `file`: JPEG or PNG, 5 MB or less.
- `target_language`
- `translate`: `"true"` (default) or `"false"`.
- `romanize`, `tone`: optional.

```json
{"extracted_text": "...", "result": <single-target response or null>}
```

- `result` is null when `translate=false`, or when no text was found. In
  that case `extracted_text` is `""`.
- The app calls it with `translate=false`, lets the user fix the text,
  then calls `/translate`.
- The whole request takes about 10 s at most.

## POST /transcribe (multipart/form-data)

Fields: `file` (audio: m4a/aac/mp4/wav/webm/ogg, 5 MB or less).

```json
{"transcript": "...", "detected_language": "Telugu"}
```

| Code | When |
|---|---|
| 503 | Whisper is disabled |
| 413 | Audio longer than 60 s |
| 504 | Transcription takes over 30 s |
| 422 | No speech found |

`detected_language` is a `/languages` name if it is one of them, otherwise
Whisper's own language name.

## POST /extract-document (multipart/form-data)

Fields: `file` (PDF, DOCX or TXT, 10 MB or less).

```json
{"paragraphs": ["...", "..."], "truncated": false, "pages": 3,
 "ocr_used": false}
```

- Extraction tools: pypdf for PDF; pypdfium2 + Tesseract for PDF pages
  with no text layer; python-docx for DOCX; UTF-8 for TXT, with a latin-1
  fallback.
- Limit: the first 10 pages or 20,000 characters. If more was dropped,
  `truncated` is true.
- Empty paragraphs are removed.
- If no text is found, it fails with 422.

## POST /translate-paragraphs

Translates one chunk of a document. The app groups paragraphs into chunks
of about 3,000 characters, shows "Translating part N of M", and can cancel
between chunks.

```json
{"paragraphs": ["...", "..."], "target_language": "Telugu",
 "tone": "natural"}
```

- 1-40 paragraphs, 5,000 characters in total.
- Returns `{"translations": ["...", "..."]}`, one per paragraph, in the
  same order.

## POST /document-docx

```json
{"title": "notice.pdf (Telugu)",
 "paragraphs": [{"original": "...", "translation": "..."}]}
```

- Returns a `.docx` file
  (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`)
  built with python-docx.
- The document has a title, then for each paragraph the original in grey
  and the translation in normal text.

## POST /compare

Only when the server sets `ENABLE_COMPARE=true`; otherwise 404. Runs the
same text through both engines (Gemini and the self-hosted open-source
engine) in parallel, for evaluation. Not used by the app.

```json
{"text": "...", "target_language": "Telugu", "tone": "natural",
 "romanize": false}
```

```json
{"target_language": "Telugu",
 "results": [
   {"engine": "gemini", "result": <single-target response>,
    "error": null, "seconds": 2.1},
   {"engine": "opensource", "result": null,
    "error": "This language pair is not installed ...", "seconds": 0.1}]}
```

- One engine failing does not fail the request: its `result` is null and
  `error` holds the friendly message.
