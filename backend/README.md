# Mixora backend

FastAPI service that splits mixed-language text into sentences, detects each
sentence's language and translates it -- by default with Gemini
(gemini-3.5-flash-lite, free tier). Version 2 adds 30 languages, tone,
several targets at once, romanization, alternative translations,
word-by-word meanings, photo OCR (Tesseract), voice (faster-whisper) and
documents (PDF/DOCX/TXT).

The full API contract is in [`../docs/API_V2.md`](../docs/API_V2.md).
Licences of every dependency are in [`../LICENSES.md`](../LICENSES.md).

## Endpoints

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | `{"status": "ok"}` |
| GET | `/languages` | The 30 target languages (`name`, `native_name`, `bcp47`, `script`, `group`, `beta`) |
| GET | `/capabilities` | What this server/engine supports (the app hides the rest) |
| POST | `/translate` | `{text, target_language \| target_languages (1-3), tone, romanize}` |
| POST | `/romanize` | `{texts, language}` -> easy English letters, no engine call |
| POST | `/alternatives` | Up to 3 other translations of one sentence (cached) |
| POST | `/words` | Word-by-word meanings of one sentence (cached) |
| POST | `/translate-image` | Multipart photo (JPEG/PNG, 5 MB) -> text (+ translation) |
| POST | `/transcribe` | Multipart audio (60 s, 5 MB) -> transcript; needs `WHISPER_ENABLED=true` |
| POST | `/extract-document` | Multipart PDF/DOCX/TXT (10 MB) -> paragraphs (10 pages / 20,000 chars) |
| POST | `/translate-paragraphs` | One chunk of a document (1-40 paragraphs, 5,000 chars) |
| POST | `/document-docx` | Builds the translated `.docx` |
| POST | `/report` | Flags a bad translation (logged only) |
| POST | `/compare` | Both engines side by side; only when `ENABLE_COMPARE=true` (404 otherwise) |

Errors are always `{"detail": "<friendly sentence>"}`; the app shows it as is.
Uploads are processed in memory (audio in a temp file deleted right away) and
never stored. Logs never contain the user's text, images or audio.

## Settings (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | -- | Free key from aistudio.google.com/apikey |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model name |
| `APP_KEY` | blank | If set, POST endpoints need an `X-App-Key` header |
| `GLITCHTIP_DSN` | blank | Crash reporting; blank = off |
| `TRANSLATION_ENGINE` | `gemini` | `gemini` or `opensource` (the self-hosted engine in `engine/`, see `docs/SELF_HOSTING.md`) |
| `ENGINE_URL` | `http://engine:8001` | Where the open-source engine service listens |
| `ENGINE_TIMEOUT_SECONDS` | `60` | Per-call timeout for the engine service |
| `ENABLE_COMPARE` | `false` | Turns on `POST /compare` (runs both engines; needs `GEMINI_API_KEY`) |
| `WHISPER_ENABLED` | `false` | Load faster-whisper at startup for `/transcribe` |
| `WHISPER_MODEL` | `small` | Whisper size (`tiny`, `base`, `small`, `medium`) |

Render's free plan has 512 MB RAM, so `render.yaml` keeps
`WHISPER_ENABLED=false`. Tesseract, jieba and the Japanese dictionary are
loaded only when first used.

## Run it locally

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt

cp .env.example .env   # Windows: copy .env.example .env
# then edit .env and paste your real GEMINI_API_KEY (free: aistudio.google.com/apikey)

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Photo translation needs the `tesseract` program and its language packs on
the machine (they are installed in the Docker image). Without it,
`/capabilities` reports `"ocr": false` and `/translate-image` answers 503.

Open http://localhost:8000/docs to try it in the browser, or:

```bash
curl http://localhost:8000/health

curl -X POST http://localhost:8000/translate \
  -H "Content-Type: application/json" \
  -d '{"text": "Nunca dejes de perseguir tus sueños. Every day is a new opportunity.", "target_language": "Telugu", "romanize": true}'

curl -X POST http://localhost:8000/translate \
  -H "Content-Type: application/json" \
  -d '{"text": "Hola amigo", "target_languages": ["Telugu", "Hindi", "English"]}'

curl -X POST http://localhost:8000/translate-image \
  -F "file=@signboard.jpg" -F "target_language=English" -F "translate=false"
```

## Run the tests

```bash
pip install -r requirements-dev.txt
pytest
```

Live tests (`@pytest.mark.live`, use your real API key and make real Gemini
calls, e.g. one sentence per new language) are skipped by default:

```bash
pytest -m live   # runs only the live tests (free tier is rate limited)
```

## Run with Docker

```bash
# from the project root (one level up from backend/)
docker compose up --build
```

This reads `backend/.env` for the API key and serves the API on
http://localhost:8000. The image includes Tesseract with packs for every
script we translate.

## Code layout

- `app/engines/` -- the translation engine interface (`base.py`), Gemini
  (`gemini.py`, prompts, calls) and the open-source placeholder.
- `app/translator.py` -- single and multi-target translation + romanization.
- `app/romanize/` -- our own converters per script (Indic, Arabic, Hangul,
  Ol Chiki, Meitei Mayek) plus pypinyin (Chinese) and fugashi (Japanese).
- `app/services/` -- alternatives, word meanings, segmentation.
- `app/media/` -- uploads, image clean-up, OCR, Whisper.
- `app/documents/` -- PDF/DOCX/TXT extraction and the `.docx` builder.
- `app/routes/` -- the HTTP endpoints.

## Crash reporting (optional)

Unhandled exceptions and failed translation calls can be reported to
[GlitchTip](https://glitchtip.com) (free, open source, Sentry-SDK
compatible). Sign up, create a project, and paste its DSN into `.env`:

```
GLITCHTIP_DSN=https://xxxx@app.glitchtip.com/xxxx
```

Leave it blank to disable reporting entirely -- the server runs normally
with no account needed. The user's text, translations and request bodies
are never sent; see `app/observability.py`.
