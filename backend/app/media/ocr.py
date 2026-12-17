"""Text from images with Tesseract (Apache-2.0) via pytesseract.

Tesseract's OSD step tells us the page rotation and the script (Telugu,
Arabic, Han, ...), so we only load the language packs that can read it.
If OSD can't tell (too little text), we try likely packs and keep the
reading with the best mean confidence, within a time budget."""

import logging
import re
import shutil
import time
from functools import lru_cache

from PIL import Image

from app.errors import UserFacingError

logger = logging.getLogger("ocr")
_TOO_SLOW = "Reading the photo took too long. Please try a clearer or closer photo."

# Tesseract OSD script name -> language packs to read it with.
SCRIPT_PACKS = {
    "Latin": ["eng", "spa", "fra", "deu"],
    "Devanagari": ["hin", "eng"],
    "Bengali": ["ben", "asm", "eng"],
    "Telugu": ["tel", "eng"],
    "Tamil": ["tam", "eng"],
    "Kannada": ["kan", "eng"],
    "Malayalam": ["mal", "eng"],
    "Gujarati": ["guj", "eng"],
    "Gurmukhi": ["pan", "eng"],
    "Oriya": ["ori", "eng"],
    "Arabic": ["ara", "urd"],
    "Han": ["chi_sim", "eng"],
    "HanS": ["chi_sim", "eng"],
    "Japanese": ["jpn", "eng"],
    "Katakana": ["jpn", "eng"],
    "Hiragana": ["jpn", "eng"],
    "Hangul": ["kor", "eng"],
}
# Tried in this order when OSD can't name the script.
FALLBACK_PACKS = ["eng", "hin", "tel", "tam", "ara", "chi_sim", "jpn", "kor", "kan", "mal",
                  "ben", "guj", "pan", "ori", "urd"]
# Tesseract leaves a zero-width non-joiner after word-final viramas
# ("హైదరాబాద్\u200c "); it is invisible but breaks copy/search.
_TRAILING_ZWNJ = re.compile("\u200c(?=\\s|$)")
_GOOD_ENOUGH_CONFIDENCE = 75.0
_MIN_ORIENTATION_CONFIDENCE = 1.5


@lru_cache(maxsize=1)
def tesseract_available() -> bool:
    return shutil.which("tesseract") is not None


@lru_cache(maxsize=1)
def installed_packs() -> frozenset[str]:
    import pytesseract

    try:
        return frozenset(pytesseract.get_languages(config=""))
    except Exception:
        return frozenset()


def _remaining(deadline: float) -> float:
    return deadline - time.monotonic()


def _osd(image: Image.Image, deadline: float) -> dict | None:
    import pytesseract

    try:
        return pytesseract.image_to_osd(
            image, output_type=pytesseract.Output.DICT, timeout=max(1.0, min(4.0, _remaining(deadline)))
        )
    except Exception:
        return None  # usually "too few characters" -- not an error for us


def _read(image: Image.Image, packs: list[str], deadline: float) -> tuple[str, float]:
    """Returns (text, mean word confidence 0-100)."""

    import pytesseract

    data = pytesseract.image_to_data(
        image,
        lang="+".join(packs),
        output_type=pytesseract.Output.DICT,
        timeout=max(1.0, _remaining(deadline)),
    )
    lines: dict[tuple[int, int, int], list[str]] = {}
    confidences: list[float] = []
    for i, word in enumerate(data["text"]):
        word = word.strip()
        confidence = float(data["conf"][i])
        if not word or confidence < 0:
            continue
        confidences.append(confidence)
        key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        lines.setdefault(key, []).append(word)

    paragraphs: list[str] = []
    last_paragraph = None
    for (block, paragraph, _), words in lines.items():
        line = _join_words(words)
        if (block, paragraph) == last_paragraph:
            paragraphs[-1] += "\n" + line
        else:
            paragraphs.append(line)
            last_paragraph = (block, paragraph)
    mean = sum(confidences) / len(confidences) if confidences else 0.0
    return _TRAILING_ZWNJ.sub("", "\n\n".join(paragraphs)), mean


def _join_words(words: list[str]) -> str:
    # Tesseract returns each Chinese/Japanese character as its own "word".
    out = words[0]
    for word in words[1:]:
        cjk = ord(out[-1]) >= 0x3000 and ord(word[0]) >= 0x3000
        out += word if cjk else " " + word
    return out


def _available(packs: list[str]) -> list[str]:
    installed = installed_packs()
    return [p for p in packs if p in installed] if installed else packs


def ocr_image(image: Image.Image, budget_seconds: float = 9.0) -> str:
    """Reads the text in a prepared (grayscale) image; "" if there is none.
    Raises a 504 UserFacingError if nothing could be read in the budget."""

    deadline = time.monotonic() + budget_seconds
    osd = _osd(image, deadline)

    if osd and osd.get("rotate") and float(osd.get("orientation_conf", 0)) >= _MIN_ORIENTATION_CONFIDENCE:
        # OSD's "rotate" is how far to turn the page clockwise; PIL turns
        # counter-clockwise for positive angles.
        image = image.rotate(-int(osd["rotate"]), expand=True)

    script = osd.get("script") if osd else None
    if script in SCRIPT_PACKS:
        packs = _available(SCRIPT_PACKS[script])
        logger.info("ocr: script=%s packs=%s", script, "+".join(packs))
        try:
            text, _ = _read(image, packs, deadline)
        except RuntimeError:  # pytesseract's timeout
            raise UserFacingError(504, _TOO_SLOW)
        return text

    logger.info("ocr: script unknown (%s), trying likely packs", script)
    best_text, best_confidence = "", -1.0
    for pack in _available(FALLBACK_PACKS):
        if _remaining(deadline) < 1.0:
            break
        try:
            text, confidence = _read(image, [pack], deadline)
        except RuntimeError:  # pytesseract's timeout
            break
        if text and confidence > best_confidence:
            best_text, best_confidence = text, confidence
        if best_confidence >= _GOOD_ENOUGH_CONFIDENCE:
            break
    if best_confidence < 0 and _remaining(deadline) < 1.0:
        raise UserFacingError(504, _TOO_SLOW)
    return best_text
