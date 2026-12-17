# Mixora backend

FastAPI service that splits mixed-language text into sentences, detects each
sentence's language and translates it, using Gemini (gemini-3.5-flash-lite,
free tier).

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

Open http://localhost:8000/docs to try it in the browser, or:

```bash
curl http://localhost:8000/health

curl -X POST http://localhost:8000/translate \
  -H "Content-Type: application/json" \
  -d '{"text": "Nunca dejes de perseguir tus sueños. Every day is a new opportunity.", "target_language": "Telugu"}'
```

## Run the tests

```bash
pip install -r requirements-dev.txt
pytest
```

The live test (`@pytest.mark.live`, uses your real API key and makes a real
Gemini API call) is skipped by default:

```bash
pytest -m live   # runs only the live test
```

## Run with Docker

```bash
# from the project root (one level up from backend/)
docker compose up --build
```

This reads `backend/.env` for the API key and serves the API on
http://localhost:8000.
