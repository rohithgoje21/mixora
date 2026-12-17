# Mixora: Mixed Translator

Paste text that mixes several languages, pick one target language, and get a
sentence-by-sentence translation plus the full joined translation.

- `backend/` — FastAPI service that calls Gemini to translate. See
  [backend/README.md](backend/README.md).
- `mobile/` — Expo (React Native) app. See [mobile/README.md](mobile/README.md).
- `docs/DEPLOY.md` — deploy the backend and build the APK (Prompt 8; needs
  your own Azure/Render + Expo accounts).
- `docs/PUBLISH.md` — publish on Google Play (Prompt 9; needs your own Play
  Console account).
- `privacy-policy/index.html` — the app's privacy policy, ready to host on
  GitHub Pages.

Project decisions and the build plan live in [CLAUDE.md](CLAUDE.md).
