# Mixora's open-source translation engine (CPU only, int8).
#
# Two targets:
#   setup   - one-off: downloads the models and converts them to
#             CTranslate2 int8 into the /models volume (has PyTorch +
#             transformers, ~1 GB more, only needed for this step).
#   runtime - the service itself; loads the converted models from /models.
# Models are never baked into an image or committed to git.

FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DEFAULT_TIMEOUT=120 \
    MODELS_DIR=/models

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir --no-deps "indic-nlp-library==0.92"

COPY engine_app ./engine_app

RUN useradd --create-home --uid 1000 engine \
    && mkdir -p /models \
    && chown engine /models


FROM base AS setup

RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu
COPY requirements-setup.txt .
RUN pip install --no-cache-dir -r requirements-setup.txt
COPY setup_models ./setup_models

USER engine
CMD ["python", "-m", "setup_models.download_models"]


FROM base AS runtime

USER engine
EXPOSE 8001
# One worker on purpose: every worker would load its own copy of the models.
CMD ["uvicorn", "engine_app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
