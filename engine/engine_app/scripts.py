"""Which writing system a sentence is in, by Unicode ranges. Only letters
and combining marks are counted, so digits, punctuation and emoji never
decide the script."""

import unicodedata
from collections import Counter

_RANGES: list[tuple[int, int, str]] = [
    (0x0041, 0x005A, "Latin"), (0x0061, 0x007A, "Latin"),
    (0x00C0, 0x024F, "Latin"), (0x1E00, 0x1EFF, "Latin"),
    (0x0600, 0x06FF, "Arabic"), (0x0750, 0x077F, "Arabic"), (0x08A0, 0x08FF, "Arabic"),
    (0xFB50, 0xFDFF, "Arabic"), (0xFE70, 0xFEFF, "Arabic"),
    (0x0900, 0x097F, "Devanagari"), (0xA8E0, 0xA8FF, "Devanagari"),
    (0x0980, 0x09FF, "Bengali"),
    (0x0A00, 0x0A7F, "Gurmukhi"),
    (0x0A80, 0x0AFF, "Gujarati"),
    (0x0B00, 0x0B7F, "Odia"),
    (0x0B80, 0x0BFF, "Tamil"),
    (0x0C00, 0x0C7F, "Telugu"),
    (0x0C80, 0x0CFF, "Kannada"),
    (0x0D00, 0x0D7F, "Malayalam"),
    (0x1C50, 0x1C7F, "Ol Chiki"),
    (0xABC0, 0xABFF, "Meitei Mayek"), (0xAAE0, 0xAAFF, "Meitei Mayek"),
    (0x1100, 0x11FF, "Hangul"), (0x3130, 0x318F, "Hangul"), (0xAC00, 0xD7AF, "Hangul"),
    (0x3040, 0x309F, "Kana"), (0x30A0, 0x30FF, "Kana"), (0x31F0, 0x31FF, "Kana"),
    (0xFF66, 0xFF9F, "Kana"),
    (0x3400, 0x4DBF, "Han"), (0x4E00, 0x9FFF, "Han"), (0xF900, 0xFAFF, "Han"),
]

# Scripts that name exactly one of our languages.
SINGLE_LANGUAGE_SCRIPTS: dict[str, str] = {
    "Telugu": "Telugu",
    "Tamil": "Tamil",
    "Kannada": "Kannada",
    "Malayalam": "Malayalam",
    "Gujarati": "Gujarati",
    "Gurmukhi": "Punjabi",
    "Odia": "Odia",
    "Ol Chiki": "Santali",
    "Meitei Mayek": "Manipuri",
    "Hangul": "Korean",
}


def script_of_char(char: str) -> str | None:
    if not unicodedata.category(char).startswith(("L", "M")):
        return None
    code = ord(char)
    for start, end, script in _RANGES:
        if start <= code <= end:
            return script
    return "Other"


def script_counts(text: str) -> Counter:
    return Counter(s for s in map(script_of_char, text) if s is not None)


def dominant_script(text: str) -> str | None:
    """The script with the most letters. Any kana makes it Japanese (kanji
    are Han characters, so Japanese text is often mostly Han)."""

    counts = script_counts(text)
    if not counts:
        return None
    if counts.get("Kana"):
        return "Japanese"
    script, _ = counts.most_common(1)[0]
    return "Chinese" if script == "Han" else script
