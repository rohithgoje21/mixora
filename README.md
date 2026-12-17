# Mixed Translator

Paste text that mixes several languages, pick one target language, and get a
sentence-by-sentence translation plus the full joined translation.

- `backend/` — FastAPI service that calls Claude to translate. See
  [backend/README.md](backend/README.md).
- `mobile/` — Expo (React Native) app. See [mobile/README.md](mobile/README.md)
  once Prompt 3 is built.

Project decisions and the build plan live in [CLAUDE.md](CLAUDE.md).
