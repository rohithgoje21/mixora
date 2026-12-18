# Mixora: Mixed Translator

A free Android app for text that mixes languages. Paste a paragraph with
Telugu, Hindi, English, Spanish and Japanese in it, pick the language you
want, and Mixora translates every sentence. It shows which language each
sentence was in.

- Translate from any app: select text, then tap **Translate with Mixora**.
  Or copy text and tap the **Translate copied text** tile in Quick Settings
  (pull down twice from the top, tap the pencil, drag the tile in).
- Share text or photos into Mixora.
- Read text from photos: signboards, menus, letters.
- Speak instead of typing, or use conversation mode for two people.
- 30 languages, including all 22 official Indian languages. Understands
  Hinglish, Tenglish and other Indian languages typed in English letters.
- Menus in English, Hindi or Telugu.
- Translations in English letters, for people who speak a language but
  can't read its script.
- Choose a tone, see other ways to say a sentence, get word-by-word
  meanings, and **Explain** slang, idioms and cultural meaning.
- Star translations to keep them, and back up your history to a file.
- Translate into up to 3 languages at once.
- Translate PDF, Word and text files.

No account and no ads. Privacy policy:
https://rohithgoje21.github.io/mixora/privacy-policy/

## Install on your Android phone

1. On your phone, open the
   [latest release](https://github.com/rohithgoje21/mixora/releases/latest).
2. Under **Assets**, download `mixora-<version>-arm64.apk`. It works on
   almost every phone from 2017 onwards. If it won't install, use the
   `armv7` file instead.
3. Open the downloaded file. Android asks you to allow **Install unknown
   apps** for your browser or file manager. Allow it, go back, and tap
   **Install**.
4. If Play Protect warns that it doesn't recognise the app, tap **More
   details > Install anyway**. Mixora is not on the Play Store, so Play
   Protect has never seen it.

### Updates

- **In the app:** Mixora checks once a day and shows a banner when a new
  version is out. You can also go to Settings > About > **Check for
  updates**. Install the new APK over the old one; your history and
  settings are kept.
- **Automatic:** install [Obtainium](https://github.com/ImranR98/Obtainium)
  (free and open source). Tap **Add app**, paste
  `https://github.com/rohithgoje21/mixora`, and Obtainium will offer each
  new version.

### Permissions

| Permission | When it is used |
|---|---|
| Internet | sending text, photos and recordings to the Mixora server for translation |
| Camera | only when you tap Photo > Take photo |
| Microphone | only for voice input and conversation mode |

Mixora does not ask for your contacts, location or storage, or for
permission to draw over other apps.

## For developers

- `mobile/`: Expo (React Native) app. See [mobile/README.md](mobile/README.md).
- `backend/`: FastAPI server: translation (Gemini free tier or the
  self-hosted engine), photo OCR, voice and documents. See
  [backend/README.md](backend/README.md).
- `engine/`: optional self-hosted open-source translation engine
  (IndicTrans2 + Opus-MT). See [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).
- [docs/RELEASE_V2.md](docs/RELEASE_V2.md): deploy the backend on Render's
  free plan and publish a release.
- [docs/API_V2.md](docs/API_V2.md): the backend API.
- [LICENSES.md](LICENSES.md): every library and model, and its licence.

Project decisions and the build plan are in [CLAUDE.md](CLAUDE.md).
