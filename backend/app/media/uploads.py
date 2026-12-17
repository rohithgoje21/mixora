"""Reading uploads safely: a hard size cap, and file types decided by their
first bytes (magic numbers), never by the file name alone."""

from fastapi import UploadFile

from app.errors import UserFacingError

MB = 1024 * 1024


async def read_limited(file: UploadFile, max_bytes: int, too_large_message: str) -> bytes:
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise UserFacingError(413, too_large_message)
    if not data:
        raise UserFacingError(422, "The file is empty.")
    return data


def sniff_image(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    return None


def sniff_audio(data: bytes) -> str | None:
    """Returns a file suffix for the decoder, or None if not a known format."""

    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return ".wav"
    if data[:4] == b"OggS":
        return ".ogg"
    if data[:4] == b"\x1a\x45\xdf\xa3":
        return ".webm"
    if data[4:8] == b"ftyp":
        return ".m4a"  # m4a / mp4 / 3gp container
    if len(data) > 1 and data[0] == 0xFF and (data[1] & 0xF6) == 0xF0:
        return ".aac"  # raw ADTS AAC
    if data[:3] == b"ID3":
        return ".aac"  # AAC/MP3 with an ID3 tag
    return None


def sniff_document(data: bytes) -> str | None:
    if data.startswith(b"%PDF-"):
        return "pdf"
    if data.startswith(b"PK\x03\x04"):
        return "docx" if b"word/" in data[:65536] or b"[Content_Types].xml" in data[:65536] else None
    if b"\x00" in data[:4096] and not data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return None  # binary, not text
    return "txt"
