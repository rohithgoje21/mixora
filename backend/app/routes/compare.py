"""POST /compare: the same text through both engines, side by side, to
judge the self-hosted engine against Gemini. Only exists when
ENABLE_COMPARE=true (404 otherwise)."""

import logging
import time
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, Depends, HTTPException

from app import translator
from app.config import settings
from app.engines import ENGINE_NAMES, engine_named
from app.errors import TranslationFailed, TranslationTimedOut, UserFacingError
from app.models import CompareRequest, CompareResponse, EngineResult
from app.security import rate_limit, require_app_key

logger = logging.getLogger("mixed-translator")
router = APIRouter()
_pool = ThreadPoolExecutor(max_workers=4)


def _enabled() -> None:
    if not settings.enable_compare:
        raise HTTPException(status_code=404, detail="Not Found")


def _run(name: str, body: CompareRequest) -> EngineResult:
    started = time.perf_counter()
    result, error = None, None
    try:
        result = translator.translate(
            body.text, body.target_language, body.tone, body.romanize, engine=engine_named(name)
        )
    except UserFacingError as exc:
        error = exc.detail
    except TranslationTimedOut:
        error = "Translation timed out"
    except TranslationFailed:
        error = "Translation service could not process this text"
    except Exception:
        logger.exception("compare: %s failed", name)
        error = "Internal error"
    return EngineResult(
        engine=name, result=result, error=error, seconds=round(time.perf_counter() - started, 2)
    )


@router.post(
    "/compare",
    response_model=CompareResponse,
    dependencies=[Depends(_enabled), Depends(require_app_key), Depends(rate_limit)],
)
def compare(body: CompareRequest) -> CompareResponse:
    logger.info("compare request: target=%s length=%d", body.target_language, len(body.text))
    futures = [_pool.submit(_run, name, body) for name in ENGINE_NAMES]
    return CompareResponse(
        target_language=body.target_language, results=[f.result() for f in futures]
    )
