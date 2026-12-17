"""Korean Hangul -> Revised Romanization (our own code, MIT), with the two
sound changes that matter most for reading aloud: a final consonant moving
onto a following silent ㅇ ("한국어" -> "hangugeo") and nasalisation before
ㄴ/ㅁ ("감사합니다" -> "gamsahamnida")."""

_INITIALS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj",
             "ch", "k", "t", "p", "h"]
_VOWELS = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo",
           "u", "wo", "we", "wi", "yu", "eu", "ui", "i"]
# final consonant as pronounced at the end of a syllable
_FINALS = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l",
           "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"]
# final consonant before a silent ㅇ: (what stays, what moves to the next syllable)
_LIAISON = [("", ""), ("", "g"), ("", "kk"), ("k", "s"), ("", "n"), ("n", "j"), ("", "n"),
            ("", "d"), ("", "r"), ("l", "g"), ("l", "m"), ("l", "b"), ("l", "s"), ("l", "t"),
            ("l", "p"), ("", "r"), ("", "m"), ("", "b"), ("p", "s"), ("", "s"), ("", "ss"),
            ("ng", ""), ("", "j"), ("", "ch"), ("", "k"), ("", "t"), ("", "p"), ("", "")]
_NASAL = {"k": "ng", "t": "n", "p": "m"}

_FIRST, _LAST = 0xAC00, 0xD7A3
_SILENT_INITIAL, _RIEUL_INITIAL, _NIEUN_INITIAL, _MIEUM_INITIAL = 11, 5, 2, 6


def is_hangul(char: str) -> bool:
    return _FIRST <= ord(char) <= _LAST


def _decompose(char: str) -> tuple[int, int, int]:
    index = ord(char) - _FIRST
    return index // 588, (index % 588) // 28, index % 28


def romanize_word(word: str) -> str:
    syllables = [_decompose(c) for c in word]
    out = []
    carried = None  # initial sound moved over from the previous final
    for i, (initial, vowel, final) in enumerate(syllables):
        onset = carried if carried is not None else _INITIALS[initial]
        carried = None
        coda = _FINALS[final]
        if final and i + 1 < len(syllables):
            next_initial = syllables[i + 1][0]
            if next_initial == _SILENT_INITIAL:
                coda, carried = _LIAISON[final]
            elif next_initial in (_NIEUN_INITIAL, _MIEUM_INITIAL):
                coda = _NASAL.get(coda, coda)
            elif next_initial == _RIEUL_INITIAL and coda in ("l", "n"):
                coda, carried = "l", "l"
        out.append(onset + _VOWELS[vowel] + coda)
    return "".join(out)
