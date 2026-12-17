"""Chinese -> pinyin without tone marks ("你好" -> "ni hao"), via pypinyin
(MIT). Imported lazily: its dictionary costs memory on the free server."""

_PUNCTUATION = str.maketrans({
    "。": ".", "，": ",", "、": ",", "！": "!", "？": "?", "：": ":", "；": ";",
    "（": "(", "）": ")", "「": '"', "」": '"', "『": '"', "』": '"', "“": '"', "”": '"',
    "《": '"', "》": '"', "　": " ",
})


def is_han(char: str) -> bool:
    code = ord(char)
    return 0x4E00 <= code <= 0x9FFF or 0x3400 <= code <= 0x4DBF or 0xF900 <= code <= 0xFAFF


def is_cjk_punctuation(char: str) -> bool:
    code = ord(char)
    return 0x3000 <= code <= 0x303F or 0xFF00 <= code <= 0xFF65


def romanize_run(run: str) -> str:
    """`run` holds only Han characters and CJK punctuation."""

    from pypinyin import Style, lazy_pinyin

    out: list[str] = []
    han = ""

    def flush() -> None:
        # Whole runs at once, so pypinyin can pick the right reading of
        # characters with several (的 de/di, 行 xing/hang) from context.
        if han:
            if out and out[-1][-1:].isalpha():
                out.append(" ")
            out.append(" ".join(lazy_pinyin(han, style=Style.NORMAL, v_to_u=True)))

    for char in run:
        if is_han(char):
            han += char
            continue
        flush()
        han = ""
        out.append(char.translate(_PUNCTUATION))
        if out[-1] in (".", ",", "!", "?", ":", ";"):
            out.append(" ")
    flush()
    return "".join(out).rstrip(" ")
