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

- Released as APKs on GitHub Releases (see "Distribution" below and
  `docs/RELEASE_V2.md`). Android package name: `com.rohithgoje.mixora`
  (app name "Mixora" on the home screen, listing title "Mixora: Mixed
  Translator" -- the package name can never change once people install it).
- Two release APKs per version: `production-arm64` (almost all phones) and
  `production-armv7` (old 32-bit phones), so each download stays small.
- Play Integrity is skipped: it only works for apps installed from Google
  Play. The backend's APP_KEY plus the daily limit are the abuse guard.
- Must target a current Android API level and request only the permissions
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
  the privacy policy before release.
- **Hosting:** the backend runs on Render's free plan (`render.yaml`). It
  has 512 MB of RAM and 0.1 CPU, and sleeps after 15 minutes idle. Anything
  heavier (Whisper "small", IndicTrans2) won't fit, so decide those steps
  with this limit in mind.
- **Distribution:** the app is distributed free as an APK on **GitHub
  Releases** (github.com/rohithgoje21/mixora/releases), not on Google Play.
  The user chose to avoid Play's $25 fee. Users enable "install unknown
  apps"; Obtainium can give them automatic updates. Watch Google's
  developer-verification rules for sideloaded apps, expected in India in
  2027.

## Supported target languages (30)

Indian (22 scheduled languages): Assamese, Bengali, Bodo*, Dogri*, Gujarati,
Hindi, Kannada, Kashmiri*, Konkani*, Maithili*, Malayalam, Manipuri*,
Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali*, Sindhi*, Tamil, Telugu,
Urdu. Other: English, Spanish, French, German, Japanese, Chinese
(Simplified), Korean, Arabic. (* = shown as "Beta" in the picker.)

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
- Before calling app work done: `npx tsc --noEmit` and `npx expo lint`
  (0 errors, 0 warnings) in `mobile/`, and `pytest -q -k "not live"` in
  `backend/`.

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
| 3 | Share into Mixora | Must-have | Yes | done (device-tested 2026-12-18) |
| 4 | Camera and photo translation (Tesseract) | Must-have | Yes | done (device-tested 2026-12-18) |
| 5 | Voice input (Android recognizer + Whisper) | Must-have | Yes | done (device-tested 2026-12-18; Whisper off on Render free) |
| 6 | More Indian languages (17 -> 30) | Must-have | No | done (device-tested 2026-12-18) |
| 7 | Translation in English letters (romanization) | Must-have | No | done (device-tested 2026-12-18) |
| 8 | Tone choice and alternative translations | Must-have | No | done (device-tested 2026-12-18) |
| 9 | Word-by-word meanings | Nice-to-have | No | done (device-tested 2026-12-18) |
| 10 | Several target languages at once | Nice-to-have | No | done (device-tested 2026-12-18) |
| 11 | Document translation (PDF/DOCX/TXT) | Nice-to-have | No | done (device-tested 2026-12-18) |
| 12 | Conversation mode | Nice-to-have | Yes | done (device-tested 2026-12-18) |
| 13 | Self-hosted open-source engine (Play Integrity skipped: not on Play) | Release | Yes | built (`engine/`, `docs/SELF_HOSTING.md`); Opus-MT path tested end-to-end in Docker; IndicTrans2/IndicXlit converters untested (need HF_TOKEN) |
| 14 | Release Version 2 (GitHub Releases, not Google Play) | Release | Yes | released 2026-12-18 as `v2.0.0` (backend on Render: mixora-backend-l7ld.onrender.com) |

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

### Version 2 architecture in one place

- `docs/API_V2.md` is the backend contract; `mobile/src/api/` mirrors it.
- **Backend:**
  - `backend/app/engines/` (Gemini or open-source, chosen by
    `TRANSLATION_ENGINE`)
  - `romanize/` (own readable-ASCII converters)
  - `media/` (Tesseract OCR, Whisper)
  - `documents/`, `services/` (alternatives, words), `routes/`
  - `/capabilities` tells the app what this server supports, and the app
    hides the rest.
- **App:**
  - Translate tab (tools row, tone, multi-target tabs)
  - `app/photo.tsx`, `app/document.tsx`, `app/conversation.tsx`
  - `src/voice/` (Quick = Android recognizer via expo-speech-recognition;
    Mixed = expo-audio recording sent to `/transcribe`)
  - `src/components/` (ResultCard with English letters, AlternativesSheet,
    WordsSheet)
- **File uploads:** the global `fetch` is Expo's (`expo/fetch`). It
  rejects React Native's `{ uri, name, type }` FormData parts with
  "Unsupported FormDataPart implementation", so `fileField()` in
  `src/api/client.ts` sends an object with `name`, `type` and `bytes()`.
- **Daily limit:** each target language counts as one translation, and a
  document counts as one.
- **Since the device test (2026-12-18):**
  - `english_letters` per sentence (backend `typed_in_english_letters()`)
    tags Hinglish/Tenglish; `/explain` (Gemini only, `explain` capability)
    feeds `src/components/ExplainSheet.tsx`.
  - Saved translations are History entries with `favourite: true`; they
    never count towards the 200-entry limit and survive "Clear all".
    `src/storage/backup.ts` exports/imports History as JSON.
  - Quick Settings tile "Translate copied text": generated by
    `modules/process-text-action/app.plugin.js`; opens the same sheet with
    action `com.rohithgoje.mixora.TRANSLATE_CLIPBOARD`, and the sheet reads
    the clipboard once it has focus.
  - App menus in English/Hindi/Telugu: `src/i18n/` (own code, no
    library). Every user-visible string goes through `t()` / `useT()`;
    strings live per area in `src/i18n/strings/*.ts`. New strings need
    `hi` and `te` too.
  - Icon: `mobile/scripts/make_icon.py` (Noto Sans glyphs, OFL).
- **Update notice:** `src/update/` asks GitHub's releases API (no user
  data) at most once a day and shows a banner on the Translate tab. Release
  tags must be `v` + `app.json` version. It is skipped in `__DEV__`, and
  Settings > Check for updates always asks.
- **Release builds:** `SENTRY_DISABLE_AUTO_UPLOAD=true` in the release
  profiles, because the Sentry Gradle step otherwise tries to upload source
  maps to sentry.io (we use GlitchTip) and fails the build. `APP_KEY` comes
  from the EAS `production` environment (sensitive), not `eas.json`.
- **Permissions:** CAMERA and RECORD_AUDIO only (plus INTERNET,
  MODIFY_AUDIO_SETTINGS, VIBRATE). Storage, overlay and background-audio
  permissions are blocked in `app.json`.

### How "Share into Mixora" (Prompt 3) works

- It uses `expo-share-intent` 9.x (MIT, built for SDK 58).
  - Configured in `app.json` with `androidIntentFilters: ["text/plain",
    "image/*"]`, which puts the SEND filters on MainActivity.
  - Also configured with `disableIOS: true`, because we are Android-only
    and don't want its iOS share extension.
- `src/share/ShareIntentHandler.tsx` is mounted in the root layout and
  handles both cases.
  - **Text:** it passes the text to `src/share/incomingText.ts` and moves to
    the Translate tab. The Translate screen subscribes and translates into
    the default target language.
  - **Image:** it opens the Photo translation screen (`app/photo.tsx`)
    with the shared image.
- "Open in Mixora" from the text-selection sheet goes through the same
  `incomingText` hand-off. Text is passed in memory, not as route params,
  so long messages and line breaks arrive intact.
- The backend prompt tells the model to keep line breaks, URLs and emojis
  as they are.
