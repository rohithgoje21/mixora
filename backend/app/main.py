import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.languages import SUPPORTED_LANGUAGE_NAMES, SUPPORTED_LANGUAGES
from app.models import HealthResponse, Language, TranslateRequest, TranslateResponse
from app.translator import TranslationFailed, TranslationTimedOut, translate

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mixed-translator")

app = FastAPI(title="Mixed Translator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Never leak a stack trace or the API key to the client.
    logger.exception("unhandled error on %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get("/languages", response_model=list[Language])
def languages() -> list[Language]:
    return SUPPORTED_LANGUAGES


@app.post("/translate", response_model=TranslateResponse)
def translate_text(body: TranslateRequest) -> TranslateResponse:
    if body.target_language not in SUPPORTED_LANGUAGE_NAMES:
        raise HTTPException(
            status_code=422,
            detail=f"'{body.target_language}' is not a supported target language",
        )

    logger.info("translate request: target=%s length=%d", body.target_language, len(body.text))

    try:
        return translate(body.text, body.target_language)
    except TranslationTimedOut:
        logger.error("translation timed out")
        raise HTTPException(status_code=504, detail="Translation timed out, please try again")
    except TranslationFailed as exc:
        logger.error("translation failed: %s", exc)
        raise HTTPException(status_code=502, detail="Translation service could not process this text")
