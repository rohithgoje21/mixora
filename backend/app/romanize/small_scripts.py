"""Ol Chiki (Santali) and Meitei Mayek (Manipuri) -> readable ASCII.
Our own small tables (MIT); no permissive library covers these."""

# Ol Chiki is a true alphabet: every letter is written, vowels included.
_OL_CHIKI = {
    0x1C5A: "o", 0x1C5B: "t", 0x1C5C: "g", 0x1C5D: "ng", 0x1C5E: "l", 0x1C5F: "a",
    0x1C60: "k", 0x1C61: "j", 0x1C62: "m", 0x1C63: "w", 0x1C64: "i", 0x1C65: "s",
    0x1C66: "h", 0x1C67: "ny", 0x1C68: "r", 0x1C69: "u", 0x1C6A: "c", 0x1C6B: "d",
    0x1C6C: "n", 0x1C6D: "y", 0x1C6E: "e", 0x1C6F: "p", 0x1C70: "d", 0x1C71: "n",
    0x1C72: "r", 0x1C73: "o", 0x1C74: "t", 0x1C75: "b", 0x1C76: "v", 0x1C77: "h",
    0x1C78: "n", 0x1C7A: "n", 0x1C7E: ".", 0x1C7F: ".",
}

# Meitei Mayek consonants carry an "a" unless a vowel sign or apun follows.
_MEITEI_CONSONANTS = {
    0xABC0: "k", 0xABC1: "s", 0xABC2: "l", 0xABC3: "m", 0xABC4: "p", 0xABC5: "n",
    0xABC6: "ch", 0xABC7: "t", 0xABC8: "kh", 0xABC9: "ng", 0xABCA: "th", 0xABCB: "w",
    0xABCC: "y", 0xABCD: "h", 0xABD0: "ph", 0xABD1: "", 0xABD2: "g", 0xABD3: "jh",
    0xABD4: "r", 0xABD5: "b", 0xABD6: "j", 0xABD7: "d", 0xABD8: "gh", 0xABD9: "dh",
    0xABDA: "bh",
}
_MEITEI_VOWELS = {0xABCE: "u", 0xABCF: "i"}
_MEITEI_FINALS = {
    0xABDB: "k", 0xABDC: "l", 0xABDD: "m", 0xABDE: "p", 0xABDF: "n", 0xABE0: "t",
    0xABE1: "ng", 0xABE2: "i", 0xABEA: "ng",
}
_MEITEI_SIGNS = {
    0xABE3: "o", 0xABE4: "i", 0xABE5: "a", 0xABE6: "e", 0xABE7: "ou", 0xABE8: "u", 0xABE9: "ei",
}
_MEITEI_APUN = 0xABED


def is_ol_chiki(char: str) -> bool:
    return 0x1C50 <= ord(char) <= 0x1C7F


def is_meitei(char: str) -> bool:
    return 0xABC0 <= ord(char) <= 0xABFF


def romanize_ol_chiki(word: str) -> str:
    out = []
    for char in word:
        code = ord(char)
        if 0x1C50 <= code <= 0x1C59:
            out.append(str(code - 0x1C50))
        else:
            out.append(_OL_CHIKI.get(code, ""))
    return "".join(out)


def romanize_meitei(word: str) -> str:
    parts: list[list] = []  # [text, has_inherent_a]
    for char in word:
        code = ord(char)
        if code in _MEITEI_CONSONANTS:
            parts.append([_MEITEI_CONSONANTS[code] + "a", True])
        elif code in _MEITEI_VOWELS or code in _MEITEI_FINALS:
            parts.append([_MEITEI_VOWELS.get(code) or _MEITEI_FINALS[code], False])
        elif code in _MEITEI_SIGNS:
            if parts and parts[-1][1]:
                parts[-1] = [parts[-1][0][:-1] + _MEITEI_SIGNS[code], False]
            else:
                parts.append([_MEITEI_SIGNS[code], False])
        elif code == _MEITEI_APUN and parts and parts[-1][1]:
            parts[-1] = [parts[-1][0][:-1], False]
        elif code == 0xABEB:
            parts.append([".", False])
        elif 0xABF0 <= code <= 0xABF9:
            parts.append([str(code - 0xABF0), False])
    return "".join(text for text, _ in parts)
