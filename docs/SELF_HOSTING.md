# Self-hosting Mixora with the open-source engine

This runs the whole backend on your own free server, with **no AI API at
all**: translation is done by open-source models (AI4Bharat IndicTrans2 +
Helsinki-NLP Opus-MT) running on the CPU. Your users' text never leaves
your server.

The default deployment stays Gemini on Render's free plan (`render.yaml`).
The open-source engine needs several GB of RAM, so it is meant for an
**Oracle Cloud "Always Free" Arm VM**, which is big enough and costs
nothing.

```
phone --HTTPS--> Caddy (Let's Encrypt) --> backend (FastAPI) --> engine (models)
                     docker-compose.selfhost.yml, one VM
```

## What runs where

| Service | Folder | What it does |
|---|---|---|
| `caddy` | `Caddyfile` | HTTPS with a free Let's Encrypt certificate it renews itself |
| `backend` | `backend/` | The same API the app always uses (`docs/API_V2.md`), with `TRANSLATION_ENGINE=opensource` |
| `engine` | `engine/` | Internal API (not exposed to the internet): sentence splitting, language detection, transliteration, translation |
| `engine-setup` | `engine/setup_models/` | One-off: downloads the models and converts them to CTranslate2 int8 into the `models` volume, then exits |

### How a translation works

1. **Split** into sentences at `. ! ? । ॥ 。 ！ ？ ؟ ۔ ᱾ ꯫` and line breaks
   (numbers like `3.5`, `example.com` and `Dr.` don't split).
2. **Detect** each sentence's language:
   - the script alone when only one of our languages uses it (Telugu,
     Tamil, Kannada, Malayalam, Gujarati, Odia, Gurmukhi = Punjabi, Ol
     Chiki = Santali, Meitei Mayek = Manipuri, Hangul = Korean, kana =
     Japanese, Han = Chinese);
   - shared scripts (Devanagari, Bengali, Perso-Arabic): tell-tale letters
     first (Assamese ৰ ৱ, Sindhi ڪ ڻ …, Kashmiri ٲ ۆ …), then AI4Bharat
     **IndicLID** (native-script fastText model), then **lingua-py**;
   - Latin script: lingua-py picks English/Spanish/French/German; if it is
     not sure, IndicLID's romanized model checks for an Indian language
     typed in English letters ("nenu vasthunna" = Telugu).
3. **Transliterate** romanized Indian sentences into their own script with
   AI4Bharat **IndicXlit** ("nenu repu vasthunna" → "నేను రేపు
   వస్తున్న"), because IndicTrans2 is trained on native script.
4. **Translate**, batched per model:
   - Indian ↔ English: IndicTrans2 distilled (en-indic 200M, indic-en 200M);
   - Indian ↔ Indian: IndicTrans2 indic-indic 320M (or through English
     when `ENABLE_INDIC_INDIC=false`);
   - Spanish, French, German, Japanese, Chinese, Korean, Arabic ↔ English:
     Opus-MT;
   - any other pair (e.g. Spanish → Telugu, French → Korean): through
     English.
5. **Alternatives** are the model's other beam-search results (top 3).

What the open-source engine does **not** do (the app hides these, via
`GET /capabilities`): tone (formal/casual/simple), notes on alternatives,
part of speech and notes in word meanings. Word meanings translate each
word on its own, so fixed phrases are not kept together.

Known gaps, honestly:
- IndicLID's full pipeline adds an IndicBERT model (923 MB, PyTorch) for
  romanized text the fastText model is unsure about. We skip it: below
  60 % confidence we treat Latin text as English. Without IndicLID
  (`ENABLE_INDICLID=false`) a small list of common words is used instead.
- IndicXlit's optional re-ranking with word-frequency lists (811 MB) is
  skipped; we take its best beam.
- Manipuri written in Bengali script is detected as Bengali unless
  IndicLID says otherwise; Devanagari languages other than Hindi/Marathi
  rely on IndicLID.
- Japanese↔English is Opus-MT's weakest pair (opus-tatoeba-en-ja BLEU ~15);
  Gemini is clearly better there.

## Why there is no Play Integrity check

Prompt 13 also planned Google Play Integrity to prove requests come from
the real app. **It is skipped on purpose:** Mixora is distributed as an
APK on GitHub Releases, and Play Integrity's verdicts only pass for apps
installed from Google Play -- every sideloaded install would fail it. The
protection that remains, and is enough at this scale:

- the app's per-device daily limit (50 translations/day);
- the backend's per-IP rate limit (30 requests/minute);
- the optional shared `APP_KEY` (`X-App-Key` header; set `APP_KEY` in
  `.env` and `EXPO_PUBLIC_APP_KEY` in the app build). It is not real
  authentication -- the key ships inside the APK -- but it stops casual
  reuse of your URL;
- on a self-hosted engine there is no per-call bill to run up anyway.

---

## Step by step: Oracle Cloud Always Free Arm VM

### 1. Create the account and the VM

1. Sign up at <https://www.oracle.com/cloud/free/>. A card is needed for
   identity checks only; Always Free resources are never charged. Pick a
   **home region** close to your users (e.g. Mumbai or Hyderabad for
   India) -- it can't be changed later, and Arm capacity varies by region.
2. Console → **Compute → Instances → Create instance**.
   - **Image:** Canonical Ubuntu 24.04 (the aarch64 build is picked
     automatically for Arm shapes).
   - **Shape:** Ampere → `VM.Standard.A1.Flex`. Free-tier accounts were
     reportedly limited to **2 OCPU and 12 GB RAM in total** in June 2026
     (it used to be 4/24). Give this VM everything: **2 OCPU, 12 GB**.
     That is enough for every model plus Whisper (see "Expected resource
     use" below).
   - **Networking:** create a new VCN with a public subnet and **assign a
     public IPv4 address**.
   - **SSH keys:** upload your public key (or let Oracle generate one and
     download it).
   - **Boot volume:** 100 GB (the free allowance is 200 GB in total). The
     Docker images and models need about 15 GB; the rest is headroom.
3. "Out of capacity" for A1 is common. Try another availability domain, or
   retry later -- it usually works within a day.

Note the instance's **public IP address**.

### 2. Open ports 80 and 443 -- in two places

This is the classic Oracle gotcha: there are **two firewalls**, and both
block HTTP/HTTPS by default.

**a) The VCN security list** (Oracle's network firewall):
Console → Networking → Virtual Cloud Networks → your VCN → Subnets → the
public subnet → its Security List → **Add Ingress Rules**:

| Source CIDR | IP protocol | Destination port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |
| `0.0.0.0/0` | UDP | `443` (optional, HTTP/3) |

**b) The VM's own iptables** (Oracle's Ubuntu images ship with rules that
reject everything except SSH). SSH in (`ssh ubuntu@<public-ip>`) and run:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p udp --dport 443 -j ACCEPT
sudo netfilter-persistent save   # keep the rules after a reboot
```

(Don't use `ufw` alongside these rules, and don't flush iptables: Oracle's
rules also allow the instance's own metadata and storage traffic.)

### 3. Install Docker and the compose plugin

```bash
sudo apt-get update && sudo apt-get -y upgrade
curl -fsSL https://get.docker.com | sudo sh      # Docker Engine + compose plugin
sudo usermod -aG docker ubuntu                    # run docker without sudo
exit                                              # log out and SSH in again
docker compose version                            # should print v2.x
```

Optional but recommended, a 4 GB swap file as a safety net:

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 4. A free domain name (needed for the HTTPS certificate)

Let's Encrypt only issues certificates for domain names, not bare IPs.
The easiest free option is **DuckDNS**:

1. Sign in at <https://www.duckdns.org> (GitHub/Google login).
2. Add a subdomain, e.g. `mixora-yourname` → you get
   `mixora-yourname.duckdns.org`.
3. Put the VM's public IP in the "current ip" field and click **update ip**.
   (Oracle's public IP is fixed while the instance exists, so no updater
   script is needed. Reserve the IP in Oracle if you want it to survive
   re-creating the VM.)

Check it: `ping mixora-yourname.duckdns.org` should show your VM's IP.
Any other domain you own works too -- just point an `A` record at the IP.

### 5. Hugging Face token (for the IndicTrans2 models)

The AI4Bharat IndicTrans2 models are MIT-licensed but **gated** on Hugging
Face (you must accept their terms once; approval is instant):

1. Create a free account at <https://huggingface.co>.
2. Open each page and click **"Agree and access repository"**:
   - <https://huggingface.co/ai4bharat/indictrans2-en-indic-dist-200M>
   - <https://huggingface.co/ai4bharat/indictrans2-indic-en-dist-200M>
   - <https://huggingface.co/ai4bharat/indictrans2-indic-indic-dist-320M>
3. <https://huggingface.co/settings/tokens> → **Create new token** → type
   **Read** → copy it.

Only the one-off `engine-setup` step uses the token. (Alternatively set
`IT2_EN_INDIC_REPO` / `IT2_INDIC_EN_REPO` / `IT2_INDIC_INDIC_REPO` in `.env`
to an ungated MIT mirror of the same files that you trust.)

### 6. Clone the repo and create `.env`

```bash
git clone https://github.com/rohithgoje21/mixora.git
cd mixora
cp .env.selfhost.example .env
nano .env
```

Fill in at least:

| Variable | Value |
|---|---|
| `DOMAIN` | `mixora-yourname.duckdns.org` |
| `HF_TOKEN` | the token from step 5 |
| `APP_KEY` | a long random string (`openssl rand -hex 24`), the same one you build the app with |
| `WHISPER_ENABLED` | `true` for voice input (fits on this VM) |

`.env` holds secrets: it is git-ignored, never commit it.

### 7. Start everything

```bash
docker compose -f docker-compose.selfhost.yml up -d --build
docker compose -f docker-compose.selfhost.yml logs -f engine-setup
```

The **first start** builds the images (~10 min on 2 Arm cores) and then
`engine-setup` downloads ~4.5 GB of models and converts them to
CTranslate2 int8 (15-40 min depending on bandwidth). You'll see one
`[ok  ]` line per model and finally `all models ready`. The engine,
backend and Caddy then start by themselves (`depends_on` waits for each
health check). Later restarts skip models that are already in the
`models` volume and start in 1-3 minutes.

If a model fails (`[fail]`), the most common cause is a missing or
not-yet-accepted Hugging Face token; fix `.env` and run the same `up -d`
again -- only the missing models are fetched.

### 8. Check it over HTTPS

```bash
curl https://mixora-yourname.duckdns.org/health
# {"status":"ok"}
curl https://mixora-yourname.duckdns.org/capabilities
# {"engine":"opensource","tone":false,"alternatives":true,...,"transcribe":true,...}
curl -X POST https://mixora-yourname.duckdns.org/translate \
  -H 'Content-Type: application/json' -H "X-App-Key: <your APP_KEY>" \
  -d '{"text":"Nunca dejes de perseguir tus sueños.","target_language":"Telugu"}'
```

Caddy gets the certificate on the first request to the domain (a few
seconds). If that fails, check the two firewalls in step 2 and that the
domain points at the VM: `docker compose -f docker-compose.selfhost.yml logs caddy`.

The engine itself is never exposed to the internet; to look at it from
the VM: `docker compose -f docker-compose.selfhost.yml exec engine python -c
"import urllib.request; print(urllib.request.urlopen('http://localhost:8001/health').read())"`.

### 9. Point the app at it

- **For a new APK build:** in `mobile/.env` set
  `EXPO_PUBLIC_API_URL=https://mixora-yourname.duckdns.org` and
  `EXPO_PUBLIC_APP_KEY=<your APP_KEY>`, then build as in `docs/DEPLOY.md`.
- **On an installed app:** Settings → **Backend URL** →
  `https://mixora-yourname.duckdns.org`.

The app reads `/capabilities` and hides tone choice, alternative notes and
word details automatically.

### 10. Updating

```bash
cd ~/mixora
git pull
docker compose -f docker-compose.selfhost.yml up -d --build
docker image prune -f        # remove old image layers
```

Models stay in the `models` volume across updates. To re-download one
model, delete its folder:
`docker compose -f docker-compose.selfhost.yml run --rm engine-setup rm -rf /models/<name>`
then `up -d` again. To start over completely:
`docker compose -f docker-compose.selfhost.yml down -v` (deletes all volumes).

## Expected resource use

Image sizes below were measured on an x86 laptop with Docker Desktop. Every
other figure is an estimate from model sizes and has not been measured on
the Arm VM.

| What | Size |
|------|------|
| `engine` runtime image | 914 MB (275 MB compressed) |
| `engine-setup` image (PyTorch, used once) | 2.5 GB |
| One Opus-MT model, int8 | ~80 MB on disk, ~150 MB RAM |
| IndicTrans2 en-indic / indic-en (200M), int8 | ~250 MB each, ~400 MB RAM each |
| IndicTrans2 indic-indic (320M), int8 | ~350 MB, ~500 MB RAM |
| Everything enabled | roughly 4-5 GB RAM, fits the 12 GB VM |

## What has been tested, and what hasn't

Tested for real on 2026-12-17 (Docker, x86):

- Setup downloaded and converted Opus-MT en-es, es-en and en-ja.
- The backend ran with `TRANSLATION_ENGINE=opensource` against the engine.
  It returned:
  - Spanish and English detected per sentence;
  - Spanish -> Japanese through English;
  - several targets at once;
  - alternatives;
  - romanized Japanese;
  - line breaks kept;
  - links and emoji passed through untouched;
  - a friendly error for a language pair that isn't installed.

Not tested yet: the converters for **IndicTrans2** and **IndicXlit**, and
the **IndicLID** loader. These models need the Hugging Face token (step 5),
and the IndicTrans2 and IndicXlit converters build CTranslate2 models by hand
from their weights. On your first `up`:

1. Check the `engine-setup` logs for `[fail]` lines.
2. Translate the test paragraph from `CLAUDE.md` into Telugu and Hindi with
   `/compare` turned on.
3. If the Indian output looks wrong, the converter is the first suspect.
   Report it, and keep `TRANSLATION_ENGINE=gemini` until it is fixed.

To save RAM, set `ENABLE_INDIC_INDIC=false` (Indian ↔ Indian then goes
through English) or list only the models you need in `ENGINE_MODELS`.

## Voice input (Whisper) on this VM

Set `WHISPER_ENABLED=true` in `.env` (and optionally `WHISPER_MODEL=small`,
the default) and run `up -d` again. faster-whisper "small" needs ~500 MB
RAM and downloads its model (~480 MB) once into the `whisper-cache`
volume on first start. `/capabilities` then reports `"transcribe": true`.
A 10-second clip takes a few seconds on 2 Arm cores.

## Comparing engines (`/compare`)

Set `ENABLE_COMPARE=true` and `GEMINI_API_KEY` in `.env`. Then
`POST /compare` with `{"text": "...", "target_language": "Telugu"}`
returns both engines' results side by side (with timings). It is off
(404) by default because it doubles the work per call and sends text to
Gemini.

## Licences

Every model and library is listed in `LICENSES.md`. All allow commercial
use; none is non-commercial or AGPL. Meta's NLLB-200 is **not** used (its
weights are CC-BY-NC 4.0).
