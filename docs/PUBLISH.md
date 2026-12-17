# Prompt 9: Publish on Google Play

Plan about three weeks from first upload to public launch: a new personal
developer account must run a 14-day closed test before Google reviews the
app for production. Nothing here was submitted for you -- it needs your own
Google Play Console account ($25 one-time fee).

Done when: the app passes Google's review and is live on the Play Store.

## 1. App config checklist

Already set in `mobile/app.json`:

- Package name: `com.rohithgoje.mixora` (cannot change after publishing).
- `versionCode` auto-increment: handled by `"autoIncrement": true` on the
  `production` profile in `mobile/eas.json`.
- Target API level 36: set via the `expo-build-properties` plugin
  (`compileSdkVersion` / `targetSdkVersion`).
- Permissions: the app requests none beyond what Expo/React Native add
  automatically (internet access). Before you submit, run
  `cd mobile && npx expo config --type public` to double-check there are
  no `android.permissions` entries you didn't ask for.

## 2. Privacy policy

`privacy-policy/index.html` is already written (see
[../privacy-policy/index.html](../privacy-policy/index.html)). Before
submitting:

1. Replace `{your contact email}` near the bottom of that file with a real
   address you check.
2. Push this repo to GitHub, then enable **Settings -> Pages**, source
   "Deploy from a branch", branch `main`, folder `/ (root)` (or move the file
   under `/docs` and pick that folder -- either works, just pick one).
3. Your policy will be live at
   `https://rohithgoje21.github.io/mixora/privacy-policy/`.
   Put that exact URL into `mobile/src/constants/links.ts`
   (`PRIVACY_POLICY_URL`), replacing the placeholder, and rebuild the app so
   the in-app "Privacy policy" link (Settings tab) points at it.
4. Use the same URL in the Play Console's "Privacy policy" field (step 4
   below).

## 3. Data safety form & content rating

Based on what the app actually does (see `privacy-policy/index.html` for the
full statements these answers summarize):

**Data safety form:**

| Question | Answer |
|---|---|
| Does your app collect or share user data? | No personal data collected or shared with third parties for advertising/marketing |
| Data types collected | None of the standard categories (no name, email, location, contacts, etc.) |
| Is data encrypted in transit? | Yes (HTTPS to your backend and to Google's Gemini API) |
| Can users request data deletion? | Not applicable -- no account, no server-side storage of translations. History lives only on-device and is cleared by clearing it in-app or uninstalling |
| Third-party data processing | Translated text passes through Google's Gemini API solely to produce the translation; not stored by our server. **If you're still on the Gemini free tier** (see `backend/.env`'s `GEMINI_API_KEY`), also disclose that submitted text may be used by Google to improve their products -- check the box for "data used to improve AI/ML features" if the form offers one, since this is different from a typical paid API that doesn't train on your data |

**Content rating questionnaire:** answer "No" to violence, sexual content,
drugs, gambling, user-generated content shared publicly, etc. -- this is a
translation utility with no social or content-sharing features. Expect a
rating of "Everyone" / "PEGI 3".

## 4. Store listing draft

- **App name** (max 30 chars): `Mixora: Mixed Translator` (24 chars) --
  "Mixora" tells it apart from the other apps named Mixora, and putting
  "Mixed Translator" in the title puts a high-intent search term where
  Play Store search indexes it.
- **Short description** (max 80 chars):
  `Translate mixed-language text, sentence by sentence, into one language.`
  (73 chars)
- **Full description** (max 4000 chars) -- edit freely, this is a draft:

  > Paste a paragraph that mixes several languages -- Telugu, Hindi,
  > Spanish, French, German, English, Japanese, Chinese, Arabic, Korean, and
  > more -- and get it all translated into the one language you choose.
  >
  > Mixora detects each sentence's language automatically, even
  > when it's typed in English letters (like Telugu written as "nenu
  > vasthunna"), and shows you a coloured tag for every language it found.
  > Switch between the full translated text and a sentence-by-sentence view
  > that pairs each original sentence with its translation.
  >
  > Use it to translate mixed Hindi-English or Telugu-English messages,
  > family chats in multiple languages, or any paragraph that switches
  > languages mid-sentence -- a Telugu translator, Hindi to English
  > translator, and 15 other target languages, all in one app.
  >
  > Features:
  > - Translate mixed-language text into English, Telugu, Hindi, Tamil,
  >   Kannada, Malayalam, Marathi, Bengali, Gujarati, Urdu, Spanish, French,
  >   German, Japanese, Chinese (Simplified), Korean or Arabic
  > - See which language each sentence was written in, with coloured tags
  > - Copy, share, or have any translation read aloud
  > - Your translation history is saved on your phone, with search and
  >   favourites
  > - No account required, no ads
  >
  > Mixora is a straightforward translate-mixed-languages tool --
  > no clutter, just paste, pick a language, and translate.

  Search phrases worked in: "translate mixed languages", "Telugu
  translator", "Hindi to English", "mixed language translator",
  "multilingual translator".

- **Graphics to prepare:**
  - 512x512 hi-res icon (export a PNG from `mobile/assets/images/icon.png`,
    which is 1024x1024 -- downscale it, or let Play Console accept the
    1024x1024 directly if it allows, otherwise resize to exactly 512x512)
  - 1024x500 feature graphic (new artwork -- the app icon alone won't fit
    this aspect ratio; a simple background in the brand blue `#2f6fed` with
    the app name as text works for a first submission)
  - Phone screenshots: at least 2, ideally 4-8. Capture from the running app:
    the Translate screen with a result showing several language chips, the
    sentence-by-sentence view, History, and Settings.

## 5. Step-by-step publishing checklist

1. [Play Console](https://play.google.com/console) -> **Create app** ->
   fill in name, default language, app/game = App, free/paid = Free.
2. **Store presence -> Main store listing**: paste the descriptions and
   upload the graphics from step 4.
3. **Store presence -> Privacy policy**: paste the GitHub Pages URL from
   step 2.
4. **Policy -> App content**: complete the Data safety form (step 3 above)
   and the content rating questionnaire.
5. **Testing -> Closed testing -> Create track**: name it e.g. "Closed
   test".
6. Build the production AAB (from `mobile/`, after `mobile/eas.json`'s
   `production.env` points at your deployed backend -- see
   [DEPLOY.md](DEPLOY.md)):
   ```bash
   eas build -p android --profile production
   ```
7. Upload that AAB to the closed testing track: either
   `eas submit -p android --latest` (needs a Play Console service-account
   key, which EAS will walk you through generating) or download the `.aab`
   from the EAS build page and upload it manually in the Play Console.
8. **Testers**: create a Google Group (groups.google.com), add at least
   15-20 email addresses (the 14-day test needs 12+ to stay opted in the
   whole time, so invite more than the minimum). Add that group's email as
   the tester list for your closed testing track, and share the opt-in URL
   Play Console gives you with your testers.
9. Keep the track open for **14 consecutive days** with 12+ testers opted in
   and actively using the build (open it at least once).
10. After 14 days, go to **Production -> Create new release**, promote the
    tested build, and submit. Google's review (separate from the 14-day
    wait) typically takes a few days to about a week for a new developer
    account.
11. Once approved, the app is live on the Play Store.
