"""Builds the translated .docx with python-docx (MIT): a title, then for
each paragraph the original in grey and the translation in normal text."""

import re
from io import BytesIO

from app.models import DocxRequest

DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
_GREY = (0x80, 0x80, 0x80)
# XML 1.0 forbids most control characters; python-docx raises on them.
_INVALID_XML = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def _clean(text: str) -> str:
    return _INVALID_XML.sub("", text)


def build_docx(body: DocxRequest) -> bytes:
    import docx
    from docx.shared import Pt, RGBColor

    document = docx.Document()
    document.add_heading(_clean(body.title), level=1)
    for paragraph in body.paragraphs:
        original = document.add_paragraph()
        run = original.add_run(_clean(paragraph.original))
        run.font.color.rgb = RGBColor(*_GREY)
        run.font.size = Pt(10)
        document.add_paragraph(_clean(paragraph.translation))

    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def download_name(title: str) -> str:
    """An ASCII-safe file name for the Content-Disposition header."""

    stem = re.sub(r"[^A-Za-z0-9 ._()-]+", "", title).strip(" .") or "translation"
    stem = re.sub(r"\.(pdf|docx|txt)\b", "", stem, flags=re.IGNORECASE).strip() or "translation"
    return f"{stem[:80]}.docx"
