"""Japanese -> simple Hepburn romaji without long-vowel marks
("明日は今日より" -> "ashita wa kyo yori").

Readings come from fugashi (MIT) with the unidic-lite dictionary (MIT
package, BSD-licensed UniDic data); the kana -> romaji table is our own.
Both are imported lazily: the dictionary costs memory on the free server."""

from functools import lru_cache

_KANA = {
    "ア": "a", "イ": "i", "ウ": "u", "エ": "e", "オ": "o",
    "カ": "ka", "キ": "ki", "ク": "ku", "ケ": "ke", "コ": "ko",
    "ガ": "ga", "ギ": "gi", "グ": "gu", "ゲ": "ge", "ゴ": "go",
    "サ": "sa", "シ": "shi", "ス": "su", "セ": "se", "ソ": "so",
    "ザ": "za", "ジ": "ji", "ズ": "zu", "ゼ": "ze", "ゾ": "zo",
    "タ": "ta", "チ": "chi", "ツ": "tsu", "テ": "te", "ト": "to",
    "ダ": "da", "ヂ": "ji", "ヅ": "zu", "デ": "de", "ド": "do",
    "ナ": "na", "ニ": "ni", "ヌ": "nu", "ネ": "ne", "ノ": "no",
    "ハ": "ha", "ヒ": "hi", "フ": "fu", "ヘ": "he", "ホ": "ho",
    "バ": "ba", "ビ": "bi", "ブ": "bu", "ベ": "be", "ボ": "bo",
    "パ": "pa", "ピ": "pi", "プ": "pu", "ペ": "pe", "ポ": "po",
    "マ": "ma", "ミ": "mi", "ム": "mu", "メ": "me", "モ": "mo",
    "ヤ": "ya", "ユ": "yu", "ヨ": "yo",
    "ラ": "ra", "リ": "ri", "ル": "ru", "レ": "re", "ロ": "ro",
    "ワ": "wa", "ヰ": "i", "ヱ": "e", "ヲ": "o", "ン": "n", "ヴ": "vu",
}
_SMALL_Y = {"ャ": "a", "ュ": "u", "ョ": "o"}
_SMALL_VOWELS = {"ァ": "a", "ィ": "i", "ゥ": "u", "ェ": "e", "ォ": "o", "ヮ": "a"}
_SOKUON, _LONG = "ッ", "ー"
_PUNCTUATION = {"。": ".", "、": ",", "！": "!", "？": "?", "「": '"', "」": '"',
                "『": '"', "』": '"', "（": "(", "）": ")", "・": " ", "　": " ", "：": ":"}
# Parts of speech written joined to the word before them.
_ATTACHED_POS = {"助動詞", "接尾辞"}


def is_kana(char: str) -> bool:
    return 0x3040 <= ord(char) <= 0x30FF or 0x31F0 <= ord(char) <= 0x31FF


def _to_katakana(text: str) -> str:
    return "".join(chr(ord(c) + 0x60) if 0x3041 <= ord(c) <= 0x3096 else c for c in text)


def kana_to_romaji(kana: str) -> str:
    out: list[str] = []
    double_next = False
    for char in _to_katakana(kana):
        if char == _SOKUON:
            double_next = True
            continue
        if char == _LONG:
            continue
        if char in _SMALL_Y and out and out[-1].endswith("i"):
            base = out[-1][:-1]
            out[-1] = base + ("" if base in ("sh", "ch", "j") else "y") + _SMALL_Y[char]
            continue
        if char in _SMALL_VOWELS and out:
            base = out[-1]
            if base == "fu":
                out[-1] = "f" + _SMALL_VOWELS[char]
            elif base in ("te", "de"):
                out[-1] = base[0] + _SMALL_VOWELS[char]
            elif base == "u":
                out[-1] = "w" + _SMALL_VOWELS[char]
            else:
                out[-1] = base[:-1] + _SMALL_VOWELS[char]
            continue
        syllable = _KANA.get(char, _PUNCTUATION.get(char, char))
        if double_next and syllable[:1].isalpha():
            syllable = ("t" if syllable.startswith("ch") else syllable[0]) + syllable
        double_next = False
        out.append(syllable)
    return "".join(out)


@lru_cache(maxsize=1)
def tagger():
    import fugashi

    return fugashi.Tagger()


def romanize_run(run: str) -> str:
    """`run` holds Japanese text (kanji, kana, CJK punctuation)."""

    groups: list[str] = []  # katakana readings; tokens joined to their word
    for word in tagger()(run):
        feature = word.feature
        reading = getattr(feature, "pron", None)
        if not reading or reading == "*":
            reading = word.surface
        pos1 = getattr(feature, "pos1", "")
        pos2 = getattr(feature, "pos2", "")
        attached = pos1 in _ATTACHED_POS or pos2 == "接続助詞" or word.surface in _PUNCTUATION
        if groups and attached:
            groups[-1] += reading
        else:
            groups.append(reading)
    text = " ".join(kana_to_romaji(group) for group in groups)
    return text.replace(" .", ".").replace(" ,", ",").strip()
