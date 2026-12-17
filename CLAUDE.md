# Mixora: Mixed Translator — project decisions

Android app. Users paste text that mixes several languages in one paragraph
(for example Telugu, Hindi, Spanish, French, German, English, Japanese,
Chinese, Arabic and Korean sentences together), pick ONE target language, and
get the whole text translated into that language.

## How the app works (3 parts)

The phone sends text to the backend. The backend asks Gemini to translate it,
checks the reply, and sends clean JSON back. The Gemini API key never
leaves the server.

```
mobile (Expo / React Native)  --POST /translate-->  backend (FastAPI)  --API call-->  Gemini
                               <--JSON-------------                    <--JSON-------
```

## Tech stack

- `mobile/`: React Native with Expo (latest SDK), TypeScript, Expo Router.
  Must run in Expo Go for now (no custom native modules yet).
- `backend/`: Python 3.11+, FastAPI, Pydantic v2, the official `google-genai`
  Python SDK (Gemini API, free tier). Runs in Docker.
- The phone app NEVER holds the Gemini API key. Only the backend has it,
  read from `backend/.env`.
- Switched from the Anthropic/Claude API to Gemini's free tier (2026-12-17)
  because the Anthropic account had no credit balance. **Trade-off to know:**
  Gemini's free tier lets Google use submitted text to improve their
  products (unlike Anthropic's API, or Gemini's paid tier). Reflected
  honestly in `privacy-policy/index.html`. Switch `GEMINI_API_KEY` to an
  Anthropic key and restore `app/translator.py`'s tool-use version (see git
  history before this date) if that trade-off stops being acceptable.

## How translation works

- The app sends `POST /translate` with `{text, target_language}`.
- The backend makes ONE Gemini API call and returns JSON: each sentence with
  its original text, detected language and translation, plus the full joined
  translation.
- The model name comes from `GEMINI_MODEL` in `.env` (default
  `gemini-3.5-flash-lite`, ~2s replies on the free tier. `gemini-4-hydrogen`
  is newer but was frequently overloaded on the free tier when tested
  2026-12-17 -- 47-56s replies, occasional 503s -- so it is not the default).

## Release

- Published on Google Play. Android package name: `com.rohithgoje.mixora`
  (app name "Mixora" on the home screen, Play Store listing title "Mixora:
  Mixed Translator" -- the package name can never change after publishing).
- Must target Android API level 36 or higher and request only the permissions
  it really uses.

## Version 1 features (only these for now)

1. Paste or type text, pick a target language, tap Translate
2. Language tags per sentence (coloured chips) and a sentence-by-sentence view
3. Copy, share, read aloud
4. History saved on the phone; settings for default language and backend URL

## Supported target languages (17)

English, Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali,
Gujarati, Urdu, Spanish, French, German, Japanese, Chinese (Simplified),
Korean, Arabic.

## Test text

Use this paragraph to test every step. It has 10 languages.

```
కష్టపడితే ఏదైనా సాధించవచ్చు. सफलता उन्हीं को मिलती है जो कभी हार नहीं मानते। Nunca dejes de perseguir tus sueños. Le succès vient avec la patience et la persévérance. Wer an sich glaubt, kann Großes erreichen. Every day is a new opportunity to learn something valuable. 明日は今日よりもっと良くなるかもしれません。努力是通往成功的关键。 الصبر والعمل الجاد يقودان إلى النجاح. 포기하지 않으면 언젠가는 꿈을 이룰 수 있습니다.
```

## Coding rules

- Small files, clear names.
- Comments only where logic isn't obvious.
- No secrets in code — secrets live in `.env` files, never committed.
- Ask before adding a new library.

## Build plan (for picking up where we left off)

| # | Step | Status |
|---|------|--------|
| 0 | Project setup and CLAUDE.md | done |
| 1 | Backend translation API | done |
| 2 | Backend tests and Docker | done |
| 3 | Expo app and Translate screen | done |
| 4 | Language tags and sentence view | done |
| 5 | Copy, share, read aloud | done |
| 6 | History and settings | done |
| 7 | Polish and edge cases | done |
| 8 | Deploy backend and build APK | docs + configs ready (`docs/DEPLOY.md`, `mobile/eas.json`); not executed — needs your own Azure/Render + Expo account login |
| 9 | Publish on Google Play | docs + privacy policy page ready (`docs/PUBLISH.md`, `privacy-policy/index.html`); not executed — needs your own Google Play Console account |

Update the Status column as each step finishes.

Note on "done" for 3-7: verified with `npx tsc --noEmit`, `npx expo-doctor` and
`npx expo export` (clean Metro bundle, 0 errors) -- not yet run on a physical
phone, since that needs Expo Go and a live Anthropic API key. Before trusting
it fully, run it for real: `cd backend && uvicorn app.main:app --reload`,
then `cd mobile && npx expo start` and scan the QR code with Expo Go.
