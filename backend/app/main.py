import logging

import sentry_sdk
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from app.languages import SUPPORTED_LANGUAGE_NAMES, SUPPORTED_LANGUAGES
from app.models import (
    HealthResponse,
    Language,
    ReportRequest,
    TranslateRequest,
    TranslateResponse,
)
from app.observability import init_observability
from app.security import rate_limit, require_app_key
from app.translator import TranslationFailed, TranslationTimedOut, translate

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mixed-translator")

# Must run before the FastAPI app is created so Sentry's integrations attach.
init_observability()

app = FastAPI(title="Mixed Translator API")

# No CORS middleware: this API is called from the native app (Expo Go /
# the installed APK), never from a browser, so CORS does not apply.


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Never leak a stack trace or the API key to the client.
    logger.exception("unhandled error on %s", request.url.path)
    sentry_sdk.capture_exception(exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get("/languages", response_model=list[Language])
def languages() -> list[Language]:
    return SUPPORTED_LANGUAGES


@app.post(
    "/translate",
    response_model=TranslateResponse,
    dependencies=[Depends(require_app_key), Depends(rate_limit)],
)
def translate_text(body: TranslateRequest) -> TranslateResponse:
    if body.target_language not in SUPPORTED_LANGUAGE_NAMES:
        raise HTTPException(
            status_code=422,
            detail=f"'{body.target_language}' is not a supported target language",
        )

    logger.info("translate request: target=%s length=%d", body.target_language, len(body.text))

    try:
        return translate(body.text, body.target_language)
    except TranslationTimedOut as exc:
        logger.error("translation timed out")
        sentry_sdk.capture_exception(exc)
        raise HTTPException(status_code=504, detail="Translation timed out, please try again")
    except TranslationFailed as exc:
        logger.error("translation failed: %s", exc)
        sentry_sdk.capture_exception(exc)
        raise HTTPException(status_code=502, detail="Translation service could not process this text")


@app.post("/report", dependencies=[Depends(require_app_key)])
def report_translation(body: ReportRequest) -> dict[str, str]:
    # Logged only -- Google Play's AI content policy expects a way for users
    # to flag a wrong or offensive translation. Never log the reporter's
    # identity; we don't collect one.
    logger.warning(
        "translation reported: target=%s reason=%s",
        body.target_language,
        body.reason or "(no reason given)",
    )
    return {"status": "received"}
