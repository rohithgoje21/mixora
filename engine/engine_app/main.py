"""Mixora's self-hosted translation engine: a small internal API the backend
calls when TRANSLATION_ENGINE=opensource. Every model is loaded once, at
startup, from MODELS_DIR (filled by the one-off `setup_models` step)."""

import logging
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from engine_app import ct2_models, fasttext_models, transliterate
from engine_app.detect import Detector, _lingua
from engine_app.languages import ALL_LANGUAGES
from engine_app.manifest import all_models
from engine_app.pipeline import ModelMissing, Pipeline, UnknownLanguage
from engine_app.splitter import split_text

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("engine")

MAX_SENTENCES = 200
state: dict = {}


def load_everything(models_dir: Path) -> dict:
    started = time.time()
    models, missing = {}, []
    for spec in all_models():
        # IndicLID (fastText) and IndicXlit are loaded by their own modules below.
        if spec.family not in ("indictrans2", "opus"):
            continue
        model = ct2_models.load(spec, models_dir)
        if model is None:
            missing.append(spec.name)
        else:
            models[spec.name] = model
    native, roman = fasttext_models.load_indiclid(models_dir)
    _lingua()  # loads lingua's language models now, not on the first request
    pipeline = Pipeline(models, Detector(native, roman), transliterate.load(models_dir))
    logger.info(
        "engine ready in %.1fs: %d models (%s); missing: %s; IndicLID: %s; IndicXlit: %s",
        time.time() - started, len(models), ", ".join(sorted(models)), ", ".join(missing) or "none",
        "yes" if native or roman else "no", "yes" if pipeline.transliterator else "no",
    )
    return {"pipeline": pipeline, "missing": missing}


@asynccontextmanager
async def lifespan(_: FastAPI):
    state.update(load_everything(Path(os.environ.get("MODELS_DIR", "/models"))))
    yield
    state.clear()


app = FastAPI(title="Mixora translation engine", lifespan=lifespan)


class SplitRequest(BaseModel):
    text: str = Field(max_length=50000)


class DetectRequest(BaseModel):
    sentences: list[str] = Field(max_length=MAX_SENTENCES)


class TranslateSentencesRequest(BaseModel):
    sentences: list[str] = Field(max_length=MAX_SENTENCES)
    # One per sentence; null (or the whole list missing) = detect it.
    source_languages: list[str | None] | None = None
    target_language: str
    num_alternatives: int = Field(default=0, ge=0, le=3)


@app.exception_handler(ModelMissing)
async def _model_missing(_: Request, exc: ModelMissing):
    return JSONResponse(status_code=503, content={"detail": f"Model not installed: {exc}"})


@app.exception_handler(UnknownLanguage)
async def _unknown_language(_: Request, exc: UnknownLanguage):
    return JSONResponse(status_code=422, content={"detail": f"Unsupported language: {exc}"})


@app.get("/health")
def health() -> dict:
    pipeline: Pipeline | None = state.get("pipeline")
    if pipeline is None:
        return {"status": "starting", "models": [], "missing": []}
    return {
        "status": "ok" if not state["missing"] else "degraded",
        "models": sorted(pipeline.models),
        "missing": state["missing"],
        "indiclid": pipeline.detector.native is not None or pipeline.detector.roman is not None,
        "transliteration": pipeline.transliterator is not None,
    }


@app.post("/split")
def split(body: SplitRequest) -> dict:
    result = split_text(body.text)
    return {"sentences": result.sentences, "separators": result.separators}


@app.post("/detect")
def detect(body: DetectRequest) -> dict:
    detector = state["pipeline"].detector
    found = [detector.detect(sentence) for sentence in body.sentences]
    return {"languages": [d.language for d in found], "romanized": [d.romanized for d in found]}


@app.post("/translate-sentences")
def translate_sentences(body: TranslateSentencesRequest) -> dict:
    if body.target_language not in ALL_LANGUAGES:
        raise UnknownLanguage(body.target_language)
    sources = body.source_languages or [None] * len(body.sentences)
    if len(sources) != len(body.sentences):
        return JSONResponse(
            status_code=422, content={"detail": "source_languages must match sentences"}
        )
    results = state["pipeline"].translate(
        body.sentences, sources, body.target_language, body.num_alternatives
    )
    return {
        "results": [
            {
                "source_language": r.source_language,
                "translation": r.translation,
                "alternatives": r.alternatives,
            }
            for r in results
        ]
    }
