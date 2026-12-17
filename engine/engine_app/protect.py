"""Links, email addresses and emoji at the start or end of a sentence are
set aside before translation and put back afterwards.

Small translation models invent text when they get something that is not
a sentence: "🚀 https://example.com" came back from English -> Japanese
as a made-up Wikipedia citation. A sentence that is only such pieces is
not translated at all."""

import re
from dataclasses import dataclass

_KEEP = (
    r"\s+"
    r"|https?://\S+|www\.\S+"
    r"|[\w.+-]+@[\w-]+\.[\w.-]+"
    # Emoji and pictographs, with their joiners, variation selectors and
    # skin-tone modifiers.
    r"|[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]"
)
_TOKEN = re.compile(f"{_KEEP}|.", re.DOTALL)
_KEEP_FULL = re.compile(f"(?:{_KEEP})+", re.DOTALL)


@dataclass(frozen=True)
class Protected:
    prefix: str
    core: str  # what is sent to the model; may be ""
    suffix: str

    def wrap(self, translation: str) -> str:
        if not self.core:
            return self.prefix + self.suffix
        before = self.prefix if not self.prefix or self.prefix[-1].isspace() else self.prefix + " "
        after = self.suffix if not self.suffix or self.suffix[0].isspace() else " " + self.suffix
        return before + translation + after


def protect(text: str) -> Protected:
    tokens = _TOKEN.findall(text)
    start, end = 0, len(tokens)
    while start < end and _KEEP_FULL.fullmatch(tokens[start]):
        start += 1
    while end > start and _KEEP_FULL.fullmatch(tokens[end - 1]):
        end -= 1
    return Protected("".join(tokens[:start]), "".join(tokens[start:end]), "".join(tokens[end:]))
