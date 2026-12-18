# Releasing Mixora Version 2 (free: Render + GitHub Releases)

Everything here is free. There is no Google Play and no $25 fee.

## 1. Put the backend online (Render free plan)

1. Go to render.com and sign in with GitHub. Click **New > Blueprint** and
   pick the `rohithgoje21/mixora` repo. Render reads `render.yaml`.
2. When it asks for the secret values, fill them in:
   - `GEMINI_API_KEY`: your key from aistudio.google.com/apikey
   - `GLITCHTIP_DSN`: the DSN from GlitchTip
   - `APP_KEY`: any long random string you make up. You will paste the same
     string into the app's build settings in step 2.
3. Wait for the deploy, which takes about 10 minutes the first time because
   the Docker image includes Tesseract. Then open
   `https://<your-service>.onrender.com/health`. It should show `{"status":"ok"}`.

What the free plan means in practice:

- **It sleeps after 15 minutes with no requests.** The first translation
  after that takes about 50 seconds while it wakes up. Later ones are quick.
- **0.1 CPU:** photo text-reading (OCR) is slower than on your laptop,
  roughly 5 to 15 seconds per photo.
- **512 MB RAM:**
  - "Mixed" voice input (Whisper) is switched off (`WHISPER_ENABLED=false`).
  - The app hides that option on its own, and "Quick" voice input (the
    phone's own speech recognizer) still works.
- 750 free hours a month, which is enough for one service running all month.

## 2. Point the app at it

- **Backend URL:** `EXPO_PUBLIC_API_URL` in `mobile/eas.json` (the
  `preview` and `production*` profiles). Currently
  `https://mixora-backend-l7ld.onrender.com`.
- **APP_KEY:** not in git. It is an EAS environment variable
  (`EXPO_PUBLIC_APP_KEY`, environment `production`, visibility
  "sensitive"), which the release profiles load through
  `"environment": "production"`. To change it, update both places with the
  same value:
  - Render dashboard > mixora-backend > Environment > `APP_KEY`
  - `npx eas-cli env:update --name EXPO_PUBLIC_APP_KEY --environment production`

  Then rebuild the APKs.

The APP_KEY ends up inside the APK, so anyone determined can pull it out.
It only stops casual misuse; the per-day limit in the app is the other guard.
That is acceptable for a free app. Change it and rebuild if it is abused.

## 3. Build the two APKs

```
cd mobile
npx eas-cli build --platform android --profile production-arm64
npx eas-cli build --platform android --profile production-armv7
```

| APK | For | Rough size |
|-----|-----|-----------|
| `mixora-2.0.0-arm64.apk` | almost every phone from 2017 on | ~30-40 MB |
| `mixora-2.0.0-armv7.apk` | old 32-bit phones | ~25-35 MB |

Download each APK from the link EAS prints. Rename them as shown above.

The signing key is created on the first production build and kept by EAS.
**Never delete it.** Android only installs updates that are signed with the
same key, so losing it would mean everyone has to uninstall and reinstall the
app. Back up the key with `npx eas-cli credentials` > Android > Download
keystore, and keep it somewhere safe outside the repo.

## 4. Publish the GitHub Release

1. Open github.com/rohithgoje21/mixora > **Releases** > **Draft a new
   release**.
2. Create the tag `v2.0.0` and set the title to "Mixora 2.0.0".
3. Paste the "What's new" text below.
4. Attach both APKs and publish.

Or from a terminal, if the GitHub CLI is installed and logged in:

```
gh release create v2.0.0 mixora-2.0.0-arm64.apk mixora-2.0.0-armv7.apk \
  --title "Mixora 2.0.0" --notes-file docs/whats-new-2.0.0.txt
```

### What's new (under 500 characters)

```
Mixora 2.0
- Translate from any app: select text, tap "Translate with Mixora"
- Share text or photos into Mixora
- Read text from photos (signboards, menus, Telugu, Hindi, Tamil and more)
- Speak instead of typing
- 30 languages, including all 22 Indian languages
- Show translations in English letters
- Choose a tone, see other ways to say it, and word-by-word meanings
- Translate into up to 3 languages at once
- Translate PDF, Word and text files
- Conversation mode for two people
```

## 5. How people install it

The same steps are in the repo's `README.md`; paste them into the release
notes too:

1. Open the Releases page on your phone and download
   `mixora-2.0.0-arm64.apk`. If that doesn't install, use the armv7 one.
2. Open the downloaded file. Android asks you to allow "Install unknown
   apps" for your browser. Allow it, then tap Install.
3. **Automatic updates (optional):**
   - Install Obtainium (free and open source, from its GitHub page or
     F-Droid).
   - Tap **Add app** and paste `https://github.com/rohithgoje21/mixora`.
   - Obtainium then checks for new releases and offers to update Mixora.

## 6. Permissions the app asks for, and why

| Permission | Why |
|------------|-----|
| Internet | to send text, photos and recordings to the Mixora server for translation |
| Camera | only when you tap Photo > Take photo |
| Microphone | only when you use voice input or conversation mode |
| Modify audio settings, vibrate | added by the audio and haptics libraries, used for recording and read-aloud |

The app does not ask for storage, contacts, location or "draw over other
apps". Storage, overlay and background-audio permissions are blocked in
`app.json`. The privacy policy at
https://rohithgoje21.github.io/mixora/privacy-policy/ covers all of this.
Its contact is the repo's GitHub Issues page.

## 7. Releasing a later update

1. Raise `version` in `mobile/app.json`, for example to 2.0.1. EAS raises
   the Android versionCode automatically (`autoIncrement` in `eas.json`).
2. Build both profiles again with the same EAS account, so the same signing
   key is used.
3. Create a new GitHub Release with a new tag, for example `v2.0.1`.
   - The tag must be `v` + the exact `version` from `app.json`. The app's
     update banner compares the two.
   - Don't mark it as a pre-release. GitHub's "latest release" answer, which
     the app reads, skips pre-releases and drafts.
4. Within a day, people on older versions see "Mixora 2.0.1 is available"
   on the Translate tab, or straight away from Settings > Check for
   updates. Obtainium users get the update on their own.

## 8. Things to watch

- **Google developer verification for sideloaded apps.** Google plans to
  require developer identity verification for apps installed outside the
  Play Store, and it may reach India in 2027. Hobby developers were promised
  a free path. Check before each release.
- **Gemini free tier.**
  - Google may use the text you submit to improve its products; the privacy
    policy says so.
  - The free tier has rate limits. If many people use the app, either turn
    on paid Gemini or self-host the open-source engine
    (`docs/SELF_HOSTING.md`).
