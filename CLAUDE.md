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
  From Version 2 on, runs as an EAS **development build** (not Expo Go),
  since native modules added in Version 2 (text-selection, share intent,
  camera, voice, Play Integrity) can't load in Expo Go. Start it with
  `npx expo start --dev-client`. Rebuild with EAS only when a step adds a
  new native module -- Claude will say so when that happens.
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

## Version 2 — project decisions

- **Everything must be free, and open source wherever possible.** Before
  adding any library, model or service, check it is free for commercial use
  at our scale (no paid plan required) and that its licence allows
  commercial use (no CC-BY-NC or other non-commercial licence; no AGPL on
  code we ship inside the app) -- then say what licence it is.
- Version 2 features: translate from any app (Android text selection),
  share into the app, camera and photo translation, voice input, more
  Indian languages (17 -> 30), translation in English letters
  (romanization), alternative translations, word-by-word meanings, several
  target languages at once, document translation (PDF/DOCX/TXT),
  conversation mode.
- Photos and voice are processed on the **backend**, with open-source
  tools (Tesseract OCR, faster-whisper) -- not on the phone. On-device ML
  Kit only reads Latin/Chinese/Devanagari/Japanese/Korean scripts, so it
  can't read Telugu, Tamil or Arabic signboards; Tesseract on the backend
  can.
- The translation engine stays pluggable: `TRANSLATION_ENGINE` in
  `backend/.env` chooses between the current free AI provider (Gemini) and
  a self-hosted open-source engine (IndicTrans2 + Opus-MT, added later).
- New permissions (camera, microphone, file access) must be reflected in
  the privacy policy and the Play Store Data safety form before release.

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

## Version 1 build plan (for picking up where we left off)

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

## Version 2 build plan (for picking up where we left off)

| # | Step | Priority | Needs dev build | Status |
|---|------|----------|------------------|--------|
| 0 | Dev build + updated CLAUDE.md | Setup | Yes | done |
| 1 | Crash reporting (GlitchTip) | Setup | Yes | done |
| 2 | Translate from any app (text selection) | Must-have | Yes | done |
| 3 | Share into Mixora | Must-have | Yes | not started |
| 4 | Camera and photo translation (Tesseract) | Must-have | Yes | not started |
| 5 | Voice input (Android recognizer + Whisper) | Must-have | Yes | not started |
| 6 | More Indian languages (17 -> 30) | Must-have | No | not started |
| 7 | Translation in English letters (romanization) | Must-have | No | not started |
| 8 | Tone choice and alternative translations | Must-have | No | not started |
| 9 | Word-by-word meanings | Nice-to-have | No | not started |
| 10 | Several target languages at once | Nice-to-have | No | not started |
| 11 | Document translation (PDF/DOCX/TXT) | Nice-to-have | No | not started |
| 12 | Conversation mode | Nice-to-have | Yes | not started |
| 13 | Self-hosted open-source engine + Play Integrity | Release | Yes | not started |
| 14 | Release Version 2 on Google Play | Release | Yes | not started |

Update the Status column as each step finishes.

Note on "done" for 0-1: verified with `npx tsc --noEmit` and `npx
expo-doctor` (20/20), then live on the physical phone over USB (`adb
reverse` + the installed EAS `development` build connecting to `npx expo
start --dev-client`): translation still works, and the Settings "Send test
error" button fired without error (backend crash reporting was separately
confirmed end-to-end -- a forced test exception reached GlitchTip and
returned a real event id).

Two real bugs the dev-build switch surfaced, now fixed: `mobile/.npmrc`
(`legacy-peer-deps=true`) was needed because the project has a genuine
optional-peer-dependency conflict (React 19 + Expo Router's web support
packages) that broke both local `npm install` and EAS's `npm ci`; and
`expo-build-properties`'s `compileSdkVersion`/`targetSdkVersion` had to go
from 36 to 37, since SDK 58.x native modules (added by `expo-dev-client`
and `@sentry/react-native`) require compileSdk 37+.

### How "Translate with Mixora" (Prompt 2) works

- A local Expo module, `mobile/modules/process-text-action` (our own code,
  MIT), is used because the only existing library
  (react-native-process-text-intent) is abandoned and can't do
  replace-in-place.
- Its config plugin (`app.plugin.js`) generates a **separate**
  `ProcessTextActivity` at prebuild time, with a translucent theme,
  `launchMode=standard` and `taskAffinity=""`. The plugin also adds the
  `PROCESS_TEXT` intent filter to that activity, labelled "Translate with
  Mixora".
  - It must stay separate from MainActivity. MainActivity is singleTask,
    so it can't show as a sheet over the calling app or return a result.
  - It must not set `screenOrientation`, because translucent activities
    crash on Android 8.0 when one is set.
  - It uses a plain `DefaultReactActivityDelegate`, not expo's wrapper.
    The wrapper would make expo-dev-launcher treat it as the launcher
    activity.
- The activity passes `{ text, readOnly }` as launch options to the root
  component `MixoraProcessText`. That component is registered in
  `mobile/index.ts`, which is now the app entry instead of
  `expo-router/entry`, and it renders
  `src/processText/ProcessTextSheet.tsx`.
- The native functions `replaceText(text)` and `closeProcessText()` set the
  activity result and finish it.
- "Open in Mixora" opens `mixora:///?text=...&target=...`. The Translate
  tab reads those params and translates straight away.
- Shared logic (daily limit, translate, usage, history) lives in
  `src/translation/translateAndSave.ts`.
