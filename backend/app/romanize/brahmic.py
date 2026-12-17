"""Indic (Brahmic) scripts -> easy-to-read lowercase ASCII, e.g. Telugu
"విజయం" -> "vijayam", Hindi "सफलता" -> "saphalta".

All nine major Indic Unicode blocks share one layout (same offset = same
letter), so one table covers Devanagari, Bengali/Assamese, Gurmukhi,
Gujarati, Odia, Tamil, Telugu, Kannada and Malayalam. Our own code (MIT),
written instead of a library so the output has no diacritics and drops the
silent "a" the way Hindi/Marathi/Punjabi speakers write in English letters.
"""

from app.romanize.indic_sounds import Syllable as _Syllable
from app.romanize.indic_sounds import malayalam_sounds, tamil_sounds

# script name -> first code point of its Unicode block
BLOCKS = {
    "devanagari": 0x0900,
    "bengali": 0x0980,
    "gurmukhi": 0x0A00,
    "gujarati": 0x0A80,
    "odia": 0x0B00,
    "tamil": 0x0B80,
    "telugu": 0x0C00,
    "kannada": 0x0C80,
    "malayalam": 0x0D00,
}

_VOWELS = {
    0x04: "a", 0x05: "a", 0x06: "a", 0x07: "i", 0x08: "i", 0x09: "u", 0x0A: "u",
    0x0B: "ri", 0x0C: "li", 0x0D: "e", 0x0E: "e", 0x0F: "e", 0x10: "ai",
    0x11: "o", 0x12: "o", 0x13: "o", 0x14: "au", 0x60: "ri", 0x61: "li",
    0x72: "a", 0x73: "u",  # Gurmukhi vowel carriers (iri / ura) -- rare alone
}

_VOWEL_SIGNS = {
    0x3E: "a", 0x3F: "i", 0x40: "i", 0x41: "u", 0x42: "u", 0x43: "ri", 0x44: "ri",
    0x45: "e", 0x46: "e", 0x47: "e", 0x48: "ai", 0x49: "o", 0x4A: "o", 0x4B: "o",
    0x4C: "au", 0x62: "li", 0x63: "li",
}

_CONSONANTS = {
    0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "ng",
    0x1A: "ch", 0x1B: "chh", 0x1C: "j", 0x1D: "jh", 0x1E: "n",
    0x1F: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n",
    0x24: "t", 0x25: "th", 0x26: "d", 0x27: "dh", 0x28: "n", 0x29: "n",
    0x2A: "p", 0x2B: "ph", 0x2C: "b", 0x2D: "bh", 0x2E: "m",
    0x2F: "y", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "zh", 0x35: "v",
    0x36: "sh", 0x37: "sh", 0x38: "s", 0x39: "h",
    # precomposed nukta letters (Devanagari क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़ and their cousins)
    0x58: "q", 0x59: "kh", 0x5A: "g", 0x5B: "z", 0x5C: "r", 0x5D: "rh", 0x5E: "f", 0x5F: "y",
}

# consonant + nukta (U+..3C) -> the borrowed sound it marks
_NUKTA = {0x15: "q", 0x16: "kh", 0x17: "g", 0x1C: "z", 0x21: "r", 0x22: "rh", 0x2B: "f", 0x2F: "y"}

# per-script differences from the shared table
_SCRIPT_OVERRIDES = {
    "bengali": {0x2F: "j", 0x70: "r", 0x71: "w", 0x4E: "t"},  # য, Assamese ৰ ৱ, ৎ
    "odia": {0x71: "w"},
    "telugu": {0x58: "ts", 0x59: "dz", 0x5A: "r"},
}
_SCRIPT_FINALS = {  # letters that never carry a vowel (Malayalam chillus, ৎ)
    "malayalam": {0x54: "m", 0x55: "y", 0x56: "l", 0x7A: "n", 0x7B: "n", 0x7C: "r",
                  0x7D: "l", 0x7E: "l", 0x7F: "k"},
    "bengali": {0x4E: "t"},
}

_VIRAMA, _NUKTA_SIGN, _ANUSVARA, _CANDRABINDU, _VISARGA = 0x4D, 0x3C, 0x02, 0x01, 0x03
_GURMUKHI_TIPPI, _GURMUKHI_ADDAK = 0x70, 0x71
# Anything not matched below (avagraha, accents, length marks) is silent.
_LABIALS = ("p", "b", "m", "f", "v")

# Languages where a word-final "a" (and some middle ones) is not pronounced.
SCHWA_DELETING = {
    "Hindi", "Marathi", "Punjabi", "Gujarati", "Bengali", "Assamese", "Nepali",
    "Konkani", "Maithili", "Dogri", "Bodo", "Manipuri", "Urdu", "Kashmiri", "Sindhi",
}
_DRAVIDIAN_BLOCKS = {"tamil", "telugu", "kannada", "malayalam"}


def block_of(char: str) -> str | None:
    code = ord(char)
    for name, base in BLOCKS.items():
        if base <= code < base + 0x80:
            return name
    return None


def _parse_word(word: str, block: str) -> list[_Syllable]:
    base = BLOCKS[block]
    overrides = _SCRIPT_OVERRIDES.get(block, {})
    finals = _SCRIPT_FINALS.get(block, {})
    syllables: list[_Syllable] = []
    double_next = False
    previous = -1  # offset of the previous character

    for char in word:
        offset = ord(char) - base
        current = syllables[-1] if syllables else None

        if offset in finals:
            syllables.append(_Syllable(onset=finals[offset]))
        elif offset in overrides and offset not in _VOWEL_SIGNS:
            onset = overrides[offset]
            if block == "bengali" and offset == 0x2F and previous == _VIRAMA:
                onset = "y"  # ya-phala, as in ব্যবহার
            syllables.append(_Syllable(onset=onset, vowel="a", inherent=True, letter=offset))
        elif offset in _CONSONANTS:
            onset = _CONSONANTS[offset]
            if double_next:
                onset = onset[0] + onset
                double_next = False
            syllables.append(_Syllable(onset=onset, vowel="a", inherent=True, letter=offset))
        elif offset in _VOWEL_SIGNS and current is not None and current.inherent:
            current.vowel, current.inherent = _VOWEL_SIGNS[offset], False
        elif offset in _VOWEL_SIGNS or offset in _VOWELS:
            vowel = _VOWEL_SIGNS.get(offset) or _VOWELS[offset]
            syllables.append(_Syllable(vowel=vowel))
        elif offset == _VIRAMA and current is not None:
            current.vowel, current.inherent = "", False
        elif offset == _NUKTA_SIGN and current is not None:
            current.onset = _NUKTA.get(previous, current.onset)
        elif offset == _ANUSVARA and current is not None:
            current.coda += "N"
        elif offset == _CANDRABINDU and current is not None:
            current.coda += "n"
        elif block == "gurmukhi" and offset == _GURMUKHI_TIPPI and current is not None:
            current.coda += "N"
        elif block == "gurmukhi" and offset == _GURMUKHI_ADDAK:
            double_next = True
        elif offset == _VISARGA and current is not None:
            current.coda += "h"
        previous = offset
    return syllables


def _delete_schwas(syllables: list[_Syllable]) -> None:
    """Hindi-style schwa deletion: drop the unwritten 'a' at the end of a word
    (unless it follows a consonant cluster, as in "mitra"), then, right to
    left, any 'a' between vowel-consonant and consonant-vowel (VC_CV)."""

    last = len(syllables) - 1
    if last >= 1 and syllables[last].inherent and not syllables[last].coda:
        cluster_before = syllables[last - 1].vowel == "" and syllables[last - 1].onset
        if not cluster_before:
            syllables[last].vowel, syllables[last].inherent = "", False

    for i in range(last - 1, 0, -1):
        here, before, after = syllables[i], syllables[i - 1], syllables[i + 1]
        if (
            here.inherent
            and not here.coda
            and here.onset
            and before.vowel
            and not before.coda
            and after.onset
            and after.vowel
        ):
            here.vowel, here.inherent = "", False


def _join(syllables: list[_Syllable], block: str) -> str:
    out = []
    for i, syl in enumerate(syllables):
        coda = syl.coda
        if "N" in coda:  # anusvara
            following = syllables[i + 1].onset if i + 1 < len(syllables) else ""
            if block == "bengali":
                nasal = "ng"
            elif following.startswith(_LABIALS) or (not following and block in _DRAVIDIAN_BLOCKS):
                nasal = "m"
            else:
                nasal = "n"
            coda = coda.replace("N", nasal)
        out.append(syl.onset + syl.vowel + coda)
    return "".join(out)


def romanize_word(word: str, block: str, language: str | None) -> str:
    syllables = _parse_word(word, block)
    if language in SCHWA_DELETING:
        _delete_schwas(syllables)
    if block == "tamil":
        tamil_sounds(syllables)
    elif block == "malayalam":
        malayalam_sounds(syllables)
    return _join(syllables, block)


def digit_or_punct(char: str) -> str | None:
    """Indic digits and danda marks, from any block."""

    block = block_of(char)
    if block is None:
        return None
    offset = ord(char) - BLOCKS[block]
    if 0x66 <= offset <= 0x6F:
        return str(offset - 0x66)
    if block == "devanagari" and offset in (0x64, 0x65):
        return "."
    if block == "devanagari" and offset == 0x50:
        return "om"
    return None
