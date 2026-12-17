"""Text -> easy-to-read English letters (plain lowercase ASCII, no accents),
with no engine call. Text already in Latin script is left unchanged.

The text is cut into runs of one script each; every run goes to the
converter for its script, everything else (Latin, digits, spaces, emoji)
passes through."""

import unicodedata

from app.languages import LANGUAGES_BY_NAME
from app.romanize import arabic, brahmic, chinese, hangul, japanese, small_scripts

_JOINERS = {"‌", "‍"}  # ZWNJ / ZWJ inside Indic words
_DEFAULT_LANGUAGE_FOR_BLOCK = {
    "devanagari": "Hindi", "bengali": "Bengali", "gurmukhi": "Punjabi", "gujarati": "Gujarati",
}


def _script_of(char: str, japanese_mode: bool) -> str | None:
    """A run key, or None for characters that pass through unchanged."""

    block = brahmic.block_of(char)
    if block is not None:
        return None if brahmic.digit_or_punct(char) is not None else f"indic:{block}"
    if arabic.is_arabic_char(char):
        return None if arabic.punctuation_or_digit(char) is not None else "arabic"
    if hangul.is_hangul(char):
        return "hangul"
    if japanese.is_kana(char):
        return "japanese"
    if chinese.is_han(char) or chinese.is_cjk_punctuation(char):
        return "japanese" if japanese_mode else "chinese"
    if small_scripts.is_ol_chiki(char):
        return "olchiki"
    if small_scripts.is_meitei(char):
        return "meitei"
    return None


def _language_for_block(block: str, language: str | None) -> str | None:
    lang = LANGUAGES_BY_NAME.get(language or "")
    if lang is not None and lang.script.lower() == block:
        return language
    return _DEFAULT_LANGUAGE_FOR_BLOCK.get(block)


def _convert(run: str, key: str, language: str | None) -> str:
    if key.startswith("indic:"):
        block = key.split(":", 1)[1]
        return brahmic.romanize_word(run, block, _language_for_block(block, language))
    if key == "arabic":
        return arabic.romanize_word(run, language)
    if key == "hangul":
        return hangul.romanize_word(run)
    if key == "japanese":
        return japanese.romanize_run(run)
    if key == "chinese":
        return chinese.romanize_run(run)
    if key == "olchiki":
        return small_scripts.romanize_ol_chiki(run)
    return small_scripts.romanize_meitei(run)


def _plain_ascii(text: str) -> str:
    folded = unicodedata.normalize("NFKD", text)
    return "".join(c for c in folded if not unicodedata.combining(c)).lower()


def _passthrough(char: str) -> str:
    mapped = brahmic.digit_or_punct(char) or arabic.punctuation_or_digit(char)
    return mapped if mapped is not None else char


def romanize(text: str, language: str | None = None) -> str:
    japanese_mode = language == "Japanese" or any(japanese.is_kana(c) for c in text)
    out: list[str] = []
    run, run_key = "", None

    for char in text:
        key = _script_of(char, japanese_mode)
        if char in _JOINERS and run_key is not None:
            continue
        if key != run_key and run:
            out.append(_plain_ascii(_convert(run, run_key, language)) if run_key else run)
            run = ""
        run_key = key
        run += char if key else _passthrough(char)

    if run:
        out.append(_plain_ascii(_convert(run, run_key, language)) if run_key else run)
    return "".join(out)


def romanize_many(texts: list[str], language: str | None) -> list[str]:
    return [romanize(text, language) for text in texts]
