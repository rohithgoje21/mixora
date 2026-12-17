# Prompt 8: Deploy the backend and build the APK

This is the one step that needs your own paid/live accounts -- an Azure
subscription (or Render/Railway) and an Expo account for EAS Build. Nothing
here was run for you; follow it yourself, in order, replacing anything in
`{curly braces}`.

Done when: the APK on your phone translates on mobile data, with your laptop
shut down.

## Part A: backend on Azure Container Apps

Requires the Azure CLI (`az`), logged in (`az login`), and a subscription
with billing enabled.

```bash
# 1. Variables -- edit these once, then copy/paste the rest as-is.
RESOURCE_GROUP="mixora-rg"
LOCATION="centralindia"              # pick the Azure region closest to you
ACR_NAME="mixoraacr{yourname}"   # must be globally unique, lowercase, no dashes
ENV_NAME="mixora-env"
APP_NAME="mixora-backend"

# 2. Resource group
az group create --name "$RESOURCE_GROUP" --location "$LOCATION"

# 3. Azure Container Registry
az acr create --resource-group "$RESOURCE_GROUP" --name "$ACR_NAME" --sku Basic
az acr login --name "$ACR_NAME"

# 4. Build and push the backend image (from the project root)
az acr build --registry "$ACR_NAME" --image mixora-backend:latest ./backend

# 5. Container Apps environment
az extension add --name containerapp --upgrade
az provider register --namespace Microsoft.App
az containerapp env create --name "$ENV_NAME" --resource-group "$RESOURCE_GROUP" --location "$LOCATION"

# 6. The Container App itself, scaling 0 to 2 replicas, with your API key as
#    a secret (never a plain environment variable).
az containerapp create \
  --name "$APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --environment "$ENV_NAME" \
  --image "$ACR_NAME.azurecr.io/mixora-backend:latest" \
  --registry-server "$ACR_NAME.azurecr.io" \
  --target-port 8000 \
  --ingress external \
  --min-replicas 0 \
  --max-replicas 2 \
  --secrets gemini-api-key="{your real GEMINI_API_KEY}" app-key="{make up a random string}" \
  --env-vars GEMINI_API_KEY=secretref:gemini-api-key \
             GEMINI_MODEL=gemini-3.5-flash-lite \
             APP_KEY=secretref:app-key
```

`az containerapp create` prints a URL like
`https://mixora-backend.{random}.{region}.azurecontainerapps.io` --
that's your backend's HTTPS address. Save it; you'll need it for Part B.

### The X-App-Key header

`APP_KEY` above is a shared secret: the backend rejects any `/translate` or
`/report` call that doesn't send a matching `X-App-Key` header (see
`backend/app/security.py`). It stops a scraped URL from being hammered by a
stranger's script. It does **not** stop a determined person: the key ships
inside the APK, so anyone who decompiles the app can read it. Real protection
would mean per-user auth and server-side quotas, which is out of scope for
V1 -- the daily per-device cap (Prompt 7) and the rate limit are your other
lines of defence.

### Test the live URL

```bash
curl https://{your-container-app-url}/health

curl -X POST https://{your-container-app-url}/translate \
  -H "Content-Type: application/json" \
  -H "X-App-Key: {the same random string you used above}" \
  -d '{"text": "Hola, ¿cómo estás?", "target_language": "English"}'
```

### Free option: Render (recommended, no card needed)

`render.yaml` at the repo root is a Render Blueprint for the backend on
Render's **free** plan.

1. Sign in at [render.com](https://render.com) with your GitHub account.
2. **New > Blueprint**, then pick the `mixora` repo. Render reads
   `render.yaml`.
3. When asked, paste the secret values:
   - `GEMINI_API_KEY` (required)
   - `GLITCHTIP_DSN` (optional)
   - `APP_KEY` (optional; leave blank for now)
4. Deploy. You get an HTTPS URL like
   `https://mixora-backend.onrender.com`. Check that
   `https://<url>/health` returns `{"status":"ok"}`.
5. Put that URL in `EXPO_PUBLIC_API_URL` for the `preview` and
   `production` profiles in `mobile/eas.json`.

Every push to `main` that changes `backend/` redeploys it automatically.

What the free plan means, as of December 2026:
- 512 MB RAM and 0.1 CPU.
- It sleeps after 15 minutes with no requests. The first translation after
  that takes about 20-60 s while it wakes up. The app's 65 s request timeout
  covers this.
- 750 instance hours a month, enough for one service running all month.
- 5 GB of outbound bandwidth a month.
- This fits text translation easily. It is too small for heavy self-hosted
  ML models (see Prompt 13 in CLAUDE.md).

### Using the Gemini free tier in production

Since `GEMINI_API_KEY` is on the free tier, Google may use submitted text to
improve their products (see `privacy-policy/index.html`), and free-tier rate
limits are not published as fixed numbers -- check
[aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit)
after creating your key. If you outgrow the free tier or want Google to not
use your data, enable billing on the same Google Cloud project and the key
moves to the paid tier automatically -- no code change needed.

## Part B: APK with EAS Build

Requires a free [expo.dev](https://expo.dev) account.

```bash
npm install -g eas-cli
eas login
```

`mobile/eas.json` already has two profiles (`preview` -> installable APK,
`production` -> Android App Bundle for Google Play; EAS manages the signing
key and auto-increments `versionCode`). Edit the `env` block in
`mobile/eas.json` first and replace:

- `EXPO_PUBLIC_API_URL` with your Container App URL from Part A
- `EXPO_PUBLIC_APP_KEY` with the same random string you used for `APP_KEY`

Then, from `mobile/`:

```bash
eas build -p android --profile preview      # installable APK, for your own testing
eas build -p android --profile production   # AAB, for Google Play (Prompt 9)
```

Each run prints a build page on expo.dev; when it finishes, that page has a
QR code and a download link for the APK. On your phone: open the link (or
scan the QR code) in a browser, download the `.apk`, and open it -- Android
will ask permission to "install unknown apps" for your browser the first
time, which is expected for a non-Play-Store install.

Done when: with your laptop shut down and the phone on mobile data, you can
open the installed APK, paste the test text, pick a target language, and get
a translation.
