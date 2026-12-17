"""Perso-Arabic script (Arabic, Urdu, Sindhi, Kashmiri, Punjabi Shahmukhi)
-> readable lowercase ASCII. Our own small table (MIT).

Short vowels are usually not written in this script, so when a word has no
vowel marks we add an "a" after its first consonant if another consonant
follows ("کتاب" -> "katab", "سلام" -> "salam"). It is an approximation that
reads far better than a bare consonant skeleton."""

_CONSONANTS = {
    "ب": "b", "پ": "p", "ت": "t", "ٹ": "t", "ث": "s", "ج": "j", "چ": "ch", "ح": "h",
    "خ": "kh", "د": "d", "ڈ": "d", "ذ": "z", "ر": "r", "ڑ": "r", "ز": "z", "ژ": "zh",
    "س": "s", "ش": "sh", "ص": "s", "ض": "z", "ط": "t", "ظ": "z", "غ": "gh", "ف": "f",
    "ق": "q", "ک": "k", "ك": "k", "گ": "g", "ل": "l", "م": "m", "ن": "n", "ں": "n",
    "ه": "h", "ہ": "h", "ۂ": "h",
    # Sindhi
    "ٻ": "b", "ڀ": "bh", "ٺ": "th", "ٽ": "t", "ٿ": "th", "ڄ": "j", "ڃ": "ny",
    "ڇ": "chh", "ڊ": "d", "ڌ": "dh", "ڍ": "d", "ڏ": "d", "ڙ": "r", "ڦ": "ph",
    "ڪ": "k", "ڳ": "g", "ڱ": "ng", "ڻ": "n",
}
_ALIFS = {"ا": "a", "آ": "a", "أ": "a", "إ": "i", "ٱ": "a", "ٲ": "a", "ى": "a", "ة": "a", "ۃ": "a"}
_WAWS = {"و", "ؤ", "ۆ"}
_YEHS = {"ی", "ي", "ئ", "ێ", "ٳ", "ۍ"}
_MARKS = {
    "َ": "a", "ِ": "i", "ُ": "u", "ً": "an", "ٍ": "in",
    "ٌ": "un", "ٰ": "a", "ْ": "", "ٓ": "", "ٔ": "", "ٕ": "",
}
_SHADDA = "ّ"
_DIGITS = {**{chr(0x0660 + i): str(i) for i in range(10)}, **{chr(0x06F0 + i): str(i) for i in range(10)}}
_PUNCTUATION = {"،": ",", "؛": ";", "؟": "?", "۔": ".", "«": '"', "»": '"', "٪": "%"}

ARABIC_RANGES = ((0x0600, 0x06FF), (0x0750, 0x077F), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF))


def is_arabic_char(char: str) -> bool:
    code = ord(char)
    return any(start <= code <= end for start, end in ARABIC_RANGES)


def punctuation_or_digit(char: str) -> str | None:
    return _DIGITS.get(char) or _PUNCTUATION.get(char)


def romanize_word(word: str, language: str | None) -> str:
    arabic = language == "Arabic"
    has_marks = any(char in _MARKS for char in word)
    parts: list[tuple[str, str]] = []  # (kind, text); kind "c" consonant, "v" vowel

    if word.startswith("ال") and len(word) > 3:
        parts.append(("v", "al"))
        word = word[2:]
    body_start = len(parts)

    for char in word:
        previous_kind = parts[-1][0] if parts else ""
        if char in _CONSONANTS:
            parts.append(("c", _CONSONANTS[char]))
        elif char == "ھ" and previous_kind == "c":  # Urdu do-chashmi he: aspirates
            parts[-1] = ("c", parts[-1][1] + "h")
        elif char == "ھ":
            parts.append(("c", "h"))
        elif char in _ALIFS:
            parts.append(("v", _ALIFS[char]))
        elif char == "ع":
            if not parts:
                parts.append(("v", "a"))
        elif char in _WAWS:
            parts.append(("c", "w") if previous_kind != "c" else ("v", "u" if arabic else "o"))
        elif char in _YEHS:
            parts.append(("c", "y") if previous_kind != "c" else ("v", "i"))
        elif char == "ے":
            parts.append(("v", "e"))
        elif char == _SHADDA and previous_kind == "c":
            parts.append(("c", parts[-1][1][-1]))
        elif char in _MARKS:
            if _MARKS[char]:
                parts.append(("v", _MARKS[char]))
        elif not is_arabic_char(char):
            parts.append(("o", char))

    if not has_marks:
        for i in range(body_start, len(parts) - 1):
            if parts[i][0] == "c":
                if parts[i + 1][0] == "c":
                    parts.insert(i + 1, ("v", "a"))
                break

    return "".join(text for _, text in parts)
