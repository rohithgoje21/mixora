"""Document endpoints: extract paragraphs, translate a chunk, build a .docx."""

import logging

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool

from app.documents.docx_builder import DOCX_MEDIA_TYPE, build_docx, download_name
from app.documents.extract import extract_document
from app.engines import get_engine
from app.errors import UserFacingError
from app.media.uploads import MB, read_limited, sniff_document
from app.models import (
    DocxRequest,
    ExtractedDocument,
    TranslateParagraphsRequest,
    TranslateParagraphsResponse,
)
from app.security import rate_limit, require_app_key
from app.translator import effective_tone

logger = logging.getLogger("mixed-translator")
guards = [Depends(require_app_key), Depends(rate_limit)]
router = APIRouter()


@router.post("/extract-document", response_model=ExtractedDocument, dependencies=guards)
async def extract(file: UploadFile = File(...)) -> ExtractedDocument:
    data = await read_limited(file, 10 * MB, "That document is too large (10 MB at most).")
    kind = sniff_document(data)
    if kind is None:
        raise UserFacingError(415, "Please use a PDF, Word (.docx) or text (.txt) file.")
    result = await run_in_threadpool(extract_document, data, kind)
    return ExtractedDocument(
        paragraphs=result.paragraphs,
        truncated=result.truncated,
        pages=result.pages,
        ocr_used=result.ocr_used,
    )


@router.post(
    "/translate-paragraphs", response_model=TranslateParagraphsResponse, dependencies=guards
)
def translate_paragraphs(body: TranslateParagraphsRequest) -> TranslateParagraphsResponse:
    logger.info(
        "paragraphs request: target=%s count=%d", body.target_language, len(body.paragraphs)
    )
    # Blank paragraphs need no engine call; they come back blank.
    filled = [i for i, p in enumerate(body.paragraphs) if p.strip()]
    translations = [""] * len(body.paragraphs)
    if filled:
        translated = get_engine().translate_paragraphs(
            [body.paragraphs[i] for i in filled], body.target_language, effective_tone(body.tone)
        )
        for i, text in zip(filled, translated):
            translations[i] = text
    return TranslateParagraphsResponse(translations=translations)


@router.post("/document-docx", dependencies=guards, response_class=Response)
def document_docx(body: DocxRequest) -> Response:
    content = build_docx(body)
    return Response(
        content=content,
        media_type=DOCX_MEDIA_TYPE,
        headers={"Content-Disposition": f'attachment; filename="{download_name(body.title)}"'},
    )
