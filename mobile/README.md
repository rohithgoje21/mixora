# Mixora mobile app

Expo (React Native) app with TypeScript and Expo Router. Version 1 ran in
Expo Go; from Version 2 on it runs as an **EAS development build** instead,
since native modules (text-selection, share intent, camera, voice) can't
load in Expo Go.

## Run it

```bash
cd mobile
npm install

cp .env.example .env   # Windows: copy .env.example .env
```

Edit `.env` and set `EXPO_PUBLIC_API_URL` to your backend's address.

- **Emulator / simulator on the same machine as the backend:** `http://localhost:8000` works.
- **A real phone running Expo Go:** the phone is a separate device on your
  Wi-Fi, so `localhost` would mean the phone itself. Use your laptop's Wi-Fi
  IP address instead, e.g. `http://192.168.1.5:8000`.

Finding your laptop's Wi-Fi IP address:

- **Windows:** open PowerShell and run `ipconfig`, then look for "IPv4
  Address" under your Wi-Fi adapter.
- **Mac:** open System Settings -> Wi-Fi -> Details (or run
  `ipconfig getifaddr en0` in Terminal).

Your phone and laptop must be on the same Wi-Fi network, and the backend
(Prompt 1/2) must be running and reachable at that address and port.

### Version 1 (Expo Go)

```bash
npx expo start
```

Scan the QR code with the Expo Go app on your Android phone.

### Version 2 on (development build)

One-time setup, then reused for every later step unless a step adds a new
native module (Claude will say so when that happens):

```bash
npx eas-cli login                                  # your own Expo account
eas build -p android --profile development         # builds in the cloud, ~10-20 min
```

When the build finishes, the terminal prints a link (and a QR code) to
download the APK -- open that link on your phone and install it (allow
"install from unknown sources" if Android asks). Then, every time you want
to run the app:

```bash
npx expo start --dev-client
```

Open the installed development build app on your phone -- it connects to
this Metro server the same way Expo Go used to.

## Crash reporting (optional)

Unhandled errors and crashes can be reported to
[GlitchTip](https://glitchtip.com) (free, open source, Sentry-SDK
compatible). Sign up, create a project (platform: React Native), and paste
its DSN into `.env`:

```
EXPO_PUBLIC_GLITCHTIP_DSN=https://xxxx@app.glitchtip.com/xxxx
```

Leave it blank to disable reporting entirely -- the app runs normally with
no account needed. The user's typed text and translations are never sent;
see `src/utils/crashReporting.ts`. In a development build, Settings has a
"Send test error" button to verify the DSN is wired up correctly.

## Project layout

- `app/` -- Expo Router screens (file-based routing). `(tabs)/` holds the
  three tabs: Translate, History, Settings.
- `src/api/` -- typed backend client (`getLanguages`, `translate`,
  `checkHealth`, `reportTranslation`).
- `src/storage/` -- typed AsyncStorage helpers for history, settings and the
  daily usage counter. Screens never call AsyncStorage directly.
- `src/components/` -- small, focused UI components (`LanguageChip`,
  `DetectedLanguagesRow`, `SentenceList`, `ResultCard`, etc.).
- `src/constants/` -- colours, per-language colour palette, RTL language list.
- `src/hooks/` -- the theme-preference context (system/light/dark).
- `src/update/` -- the once-a-day check against GitHub Releases and the
  "new version available" banner (skipped in development builds; Settings >
  Check for updates always works).
