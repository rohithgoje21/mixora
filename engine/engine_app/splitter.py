"""Sentence splitting with the same boundaries the backend uses:
. ! ? । ॥ 。 ！ ？ ؟ ۔ ᱾ ꯫ and line breaks.

The whitespace after each sentence is kept (as `separators`), so the
backend can rebuild the full translation with the original line breaks."""

from dataclasses import dataclass, field

_TERMINATORS = set(".!?।॥。！？؟۔᱾꯫")
# These end a sentence even with no space after them (CJK, Indic, Arabic).
_ALWAYS_SPLIT = set("।॥。！？؟۔᱾꯫")
_CLOSERS = set("\"'”’»)]}」』）】")
# "Dr. Rao" is one sentence. Lower-cased, without the dot.
_ABBREVIATIONS = {"mr", "mrs", "ms", "dr", "prof", "st", "sr", "jr", "vs", "e.g", "i.e", "no"}


@dataclass
class SplitResult:
    prefix: str = ""  # whitespace before the first sentence
    sentences: list[str] = field(default_factory=list)
    separators: list[str] = field(default_factory=list)  # text after each sentence


def _ends_with_abbreviation(current: str) -> bool:
    words = current[:-1].split()
    return bool(words) and words[-1].lower().lstrip("(\"'") in _ABBREVIATIONS


def split_text(text: str) -> SplitResult:
    result = SplitResult()
    i, n = 0, len(text)
    while i < n and text[i].isspace():
        i += 1
    result.prefix = text[:i]

    current: list[str] = []

    def close_sentence(end: int) -> int:
        """Ends the sentence in `current`; returns the index after the separator."""
        j = end
        while j < n and text[j].isspace():
            j += 1
        sentence = "".join(current).strip()
        if sentence:
            result.sentences.append(sentence)
            result.separators.append(text[end:j])
        elif result.separators:
            result.separators[-1] += text[end:j]
        current.clear()
        return j

    while i < n:
        char = text[i]
        if char in "\r\n":
            i = close_sentence(i)
            continue
        current.append(char)
        i += 1
        if char not in _TERMINATORS:
            continue
        # Take the whole run of terminators and closing quotes/brackets.
        always = char in _ALWAYS_SPLIT
        while i < n and (text[i] in _TERMINATORS or text[i] in _CLOSERS):
            always = always or text[i] in _ALWAYS_SPLIT
            current.append(text[i])
            i += 1
        at_break = i >= n or text[i].isspace()
        if always or (at_break and not (char == "." and _ends_with_abbreviation("".join(current)))):
            i = close_sentence(i)

    if current:
        close_sentence(n)
    return result

