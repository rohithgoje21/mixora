"""Builds fake Gemini SDK responses and small test files, so tests never
make a real API call or need files on disk."""

import json
from io import BytesIO
from types import SimpleNamespace


def fake_translation_response(sentences: list[dict], translation: str):
    """A response shaped like the real `google-genai` SDK's
    generate_content result: a `.text` attribute holding the JSON string."""

    body = json.dumps({"sentences": sentences, "translation": translation})
    return SimpleNamespace(text=body)


def fake_json_response(payload: dict):
    """Any structured reply (alternatives, words, paragraphs, ...)."""

    return SimpleNamespace(text=json.dumps(payload, ensure_ascii=False))


def fake_empty_response():
    """A response with no usable text -- simulates Gemini returning nothing
    or refusing (e.g. safety block), which should be treated as invalid."""

    return SimpleNamespace(text=None)


def make_pdf(pages: list[list[str]]) -> bytes:
    """A minimal valid PDF; each page holds the given lines (an empty list
    makes a page with no text layer, like a scan)."""

    page_count = len(pages)
    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        (
            "<< /Type /Pages /Kids ["
            + " ".join(f"{4 + 2 * i} 0 R" for i in range(page_count))
            + f"] /Count {page_count} >>"
        ).encode(),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    for i, lines in enumerate(pages):
        objects.append(
            (
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>"
            ).encode()
        )
        text_ops = " T* ".join(f"({line}) Tj" for line in lines)
        stream = f"BT /F1 12 Tf 14 TL 72 720 Td {text_ops} ET".encode() if lines else b""
        objects.append(
            b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream"
        )

    out = BytesIO()
    out.write(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(out.tell())
        out.write(f"{number} 0 obj\n".encode() + body + b"\nendobj\n")
    xref_at = out.tell()
    out.write(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode())
    for offset in offsets:
        out.write(f"{offset:010d} 00000 n \n".encode())
    out.write(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_at}\n%%EOF\n".encode()
    )
    return out.getvalue()


def make_docx(paragraphs: list[str]) -> bytes:
    import docx

    document = docx.Document()
    for text in paragraphs:
        document.add_paragraph(text)
    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def make_png(text: str = "Hello world", size=(400, 120)) -> bytes:
    from PIL import Image, ImageDraw

    image = Image.new("RGB", size, "white")
    ImageDraw.Draw(image).text((10, 40), text, fill="black")
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()
