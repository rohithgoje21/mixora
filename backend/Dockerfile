FROM python:3.12-slim

# Tesseract OCR (Apache-2.0) with a language pack for every script we read.
# osd = page rotation + script detection. --no-install-recommends keeps the
# image slim; the apt lists are removed in the same layer.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        tesseract-ocr tesseract-ocr-osd tesseract-ocr-eng \
        tesseract-ocr-tel tesseract-ocr-tam tesseract-ocr-kan tesseract-ocr-mal \
        tesseract-ocr-hin tesseract-ocr-mar tesseract-ocr-ben tesseract-ocr-guj \
        tesseract-ocr-urd tesseract-ocr-ara tesseract-ocr-chi-sim tesseract-ocr-jpn \
        tesseract-ocr-kor tesseract-ocr-spa tesseract-ocr-fra tesseract-ocr-deu \
        tesseract-ocr-asm tesseract-ocr-nep tesseract-ocr-ori tesseract-ocr-pan \
        tesseract-ocr-san tesseract-ocr-snd \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN PIP_DEFAULT_TIMEOUT=120 pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN useradd --create-home appuser
USER appuser

# Whisper downloads its model here on first start (only if WHISPER_ENABLED=true).
ENV HF_HOME=/home/appuser/.cache/huggingface

EXPOSE 8000

# Hosts like Render pass the port to listen on in $PORT; default to 8000 locally.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
