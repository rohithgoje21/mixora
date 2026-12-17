# Mixed Translator mobile app

Expo (React Native) app with TypeScript and Expo Router. Runs in Expo Go --
no custom native modules.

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

```bash
npx expo start
```

Scan the QR code with the Expo Go app on your Android phone.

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
