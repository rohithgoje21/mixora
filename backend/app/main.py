import logging
from contextlib import asynccontextmanager

import sentry_sdk
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.errors import TranslationFailed, TranslationTimedOut, UserFacingError
from app.media import transcribe
from app.observability import init_observability
from app.routes import compare, documents, media, meta, text
from app.validation_messages import friendly_validation_message

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mixed-translator")

# Must run before the FastAPI app is created so Sentry's integrations attach.
init_observability()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Loads Whisper once, and only when WHISPER_ENABLED=true.
    transcribe.load_whisper()
    yield


app = FastAPI(title="Mixed Translator API", lifespan=lifespan)

# No CORS middleware: this API is called from the native app, never from a
# browser, so CORS does not apply.

app.include_router(meta.router)
app.include_router(text.router)
app.include_router(media.router)
app.include_router(documents.router)
app.include_router(compare.router)


@app.exception_handler(TranslationTimedOut)
async def timed_out_handler(request: Request, exc: TranslationTimedOut):
    logger.error("engine timed out on %s", request.url.path)
    sentry_sdk.capture_exception(exc)
    return JSONResponse(status_code=504, content={"detail": "Translation timed out, please try again"})


@app.exception_handler(TranslationFailed)
async def failed_handler(request: Request, exc: TranslationFailed):
    logger.error("engine failed on %s: %s", request.url.path, exc)
    sentry_sdk.capture_exception(exc)
    return JSONResponse(
        status_code=502, content={"detail": "Translation service could not process this text"}
    )


@app.exception_handler(UserFacingError)
async def user_facing_handler(request: Request, exc: UserFacingError):
    logger.info("%s -> %d", request.url.path, exc.status_code)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    # The app shows `detail` as is, so send one readable sentence instead of
    # FastAPI's list of error objects (which would also echo the input).
    return JSONResponse(status_code=422, content={"detail": friendly_validation_message(exc)})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Never leak a stack trace or the API key to the client.
    logger.exception("unhandled error on %s", request.url.path)
    sentry_sdk.capture_exception(exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})
