"""Paragraphs from PDF, DOCX and TXT uploads, in memory.

PDF: pypdf (BSD) for the text layer; pages without one are rendered with
pypdfium2 (Apache-2.0/BSD) and read with Tesseract. DOCX: python-docx
(MIT). TXT: UTF-8 with a latin-1 fallback. (No PyMuPDF: it is AGPL.)"""

import logging
import re
import time
from dataclasses import dataclass, field
from io import BytesIO

from app.errors import UserFacingError

logger = logging.getLogger("documents")

MAX_PAGES = 10
MAX_CHARS = 20000
_OCR_BUDGET_SECONDS = 40  # all scanned pages together; the app waits 65 s
_SENTENCE_END = (".", "!", "?", "।", "。", "！", "？", "؟", "۔", ":", "॥")


@dataclass
class Extracted:
    paragraphs: list[str] = field(default_factory=list)
    truncated: bool = False
    pages: int = 1
    ocr_used: bool = False


_BLANK_LINE = re.compile(r"\n\s*\n")


def _normalise_newlines(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def split_pdf_text(text: str) -> list[str]:
    """PDF text layers hard-wrap lines. Blank lines separate paragraphs; a
    wrapped line is joined to the next one. With no blank lines at all, a
    line that ends a sentence also ends the paragraph."""

    text = _normalise_newlines(text)
    has_blank_lines = _BLANK_LINE.search(text) is not None
    paragraphs: list[str] = []
    for block in _BLANK_LINE.split(text):
        current = ""
        for line in (line.strip() for line in block.split("\n")):
            if not line:
                continue
            current = f"{current} {line}" if current else line
            if not has_blank_lines and line.endswith(_SENTENCE_END):
                paragraphs.append(current)
                current = ""
        if current:
            paragraphs.append(current)
    return paragraphs


def split_plain_text(text: str) -> list[str]:
    """Blank lines separate paragraphs (line breaks inside are kept); with no
    blank lines, every line is its own paragraph."""

    text = _normalise_newlines(text)
    if _BLANK_LINE.search(text):
        blocks = _BLANK_LINE.split(text)
        return [b.strip() for b in blocks if b.strip()]
    return [line.strip() for line in text.split("\n") if line.strip()]


def _limit(result: Extracted) -> Extracted:
    kept: list[str] = []
    total = 0
    for paragraph in result.paragraphs:
        if total + len(paragraph) > MAX_CHARS:
            room = MAX_CHARS - total
            if room > 0:
                kept.append(paragraph[:room].rstrip())
            result.truncated = True
            break
        kept.append(paragraph)
        total += len(paragraph)
    result.paragraphs = [p for p in kept if p]
    return result


def _ocr_page(pdf, index: int, deadline: float) -> str:
    from app.media.image_prep import prepare_for_ocr
    from app.media.ocr import ocr_image, tesseract_available

    if not tesseract_available() or deadline - time.monotonic() < 2:
        return ""
    page = pdf[index]
    image = page.render(scale=2.5).to_pil()
    page.close()
    try:
        return ocr_image(prepare_for_ocr(image), budget_seconds=min(9.0, deadline - time.monotonic()))
    except UserFacingError:
        return ""


def _extract_pdf(data: bytes) -> Extracted:
    from pypdf import PdfReader

    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted:
            reader.decrypt("")
        total_pages = len(reader.pages)
    except Exception:
        raise UserFacingError(422, "We couldn't open this PDF. It may be damaged or password-protected.")

    result = Extracted(pages=total_pages, truncated=total_pages > MAX_PAGES)
    deadline = time.monotonic() + _OCR_BUDGET_SECONDS
    pdfium_doc = None
    try:
        for index in range(min(total_pages, MAX_PAGES)):
            try:
                text = reader.pages[index].extract_text() or ""
            except Exception:
                text = ""
            if not text.strip():  # no text layer: a scanned page
                if pdfium_doc is None:
                    import pypdfium2

                    pdfium_doc = pypdfium2.PdfDocument(data)
                ocr_text = _ocr_page(pdfium_doc, index, deadline)
                if ocr_text.strip():
                    result.ocr_used = True
                    text = ocr_text
            result.paragraphs.extend(split_pdf_text(text))
    finally:
        if pdfium_doc is not None:
            pdfium_doc.close()
    return result


def _extract_docx(data: bytes) -> Extracted:
    import docx

    try:
        document = docx.Document(BytesIO(data))
    except Exception:
        raise UserFacingError(422, "We couldn't open this Word document.")
    paragraphs = [p.text.strip() for p in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                paragraphs.extend(p.text.strip() for p in cell.paragraphs)
    return Extracted(paragraphs=[p for p in paragraphs if p])


def _extract_txt(data: bytes) -> Extracted:
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("latin-1")
    return Extracted(paragraphs=split_plain_text(text))


def extract_document(data: bytes, kind: str) -> Extracted:
    if kind == "pdf":
        result = _extract_pdf(data)
    elif kind == "docx":
        result = _extract_docx(data)
    else:
        result = _extract_txt(data)

    result = _limit(result)
    if not result.paragraphs:
        raise UserFacingError(422, "We couldn't find any text in this document.")
    logger.info(
        "document extracted: kind=%s pages=%d paragraphs=%d ocr=%s truncated=%s",
        kind, result.pages, len(result.paragraphs), result.ocr_used, result.truncated,
    )
    return result
