"""Script-specific sound rules applied after parsing Indic syllables, so the
English-letter output matches how the word is actually said."""

from dataclasses import dataclass


@dataclass
class Syllable:
    onset: str = ""
    vowel: str = ""
    inherent: bool = False  # vowel is the unwritten "a"
    coda: str = ""  # "N" = anusvara (resolved to n/m/ng later), "n", "h"
    letter: int = -1  # block offset of the consonant, -1 if none

    @property
    def killed(self) -> bool:
        """A consonant whose vowel was removed with a virama/pulli."""
        return self.letter >= 0 and self.vowel == ""


# Tamil: a lone stop between vowels, or after a nasal, is voiced.
_TAMIL_VOICED = {0x15: "g", 0x1A: "s", 0x1F: "d", 0x24: "dh", 0x2A: "b"}
_TAMIL_AFTER_NASAL = {0x15: "g", 0x1A: "j", 0x1F: "d", 0x24: "d", 0x2A: "b"}
_TAMIL_NASALS = {0x19, 0x1E, 0x23, 0x28, 0x29, 0x2E}
_NGA, _KA, _RRA, _NNNA = 0x19, 0x15, 0x31, 0x29


def tamil_sounds(syllables: list[Syllable]) -> None:
    for i in range(1, len(syllables)):
        here, before = syllables[i], syllables[i - 1]
        if here.letter == _RRA and before.killed:
            if before.letter == _NNNA:  # ன்ற -> "ndr" (நன்றி -> nandri)
                here.onset = "dr"
            elif before.letter == _RRA:  # ற்ற -> "tr"
                before.onset = "t"
            continue
        # skip doubled stops (க்க) and the first stop of a cluster
        if here.letter not in _TAMIL_VOICED or before.letter == here.letter or here.killed:
            continue
        if before.vowel and not before.coda:
            here.onset = _TAMIL_VOICED[here.letter]
        elif before.killed and before.letter in _TAMIL_NASALS:
            # ங்க is said "ng", not "ngg"
            here.onset = "" if (before.letter, here.letter) == (_NGA, _KA) else _TAMIL_AFTER_NASAL[here.letter]


_ML_NA, _ML_RRA = 0x28, 0x31


def malayalam_sounds(syllables: list[Syllable]) -> None:
    for i in range(1, len(syllables)):
        here, before = syllables[i], syllables[i - 1]
        if here.letter == _ML_RRA and before.killed:
            if before.letter == _ML_NA:  # ന്റ -> "nt" (എന്റെ -> ente)
                here.onset = "t"
            elif before.letter == _ML_RRA:  # റ്റ -> "tt"
                before.onset, here.onset = "t", "t"
    # A word-final virama is said as a short "u" (ആണ് -> aanu).
    if syllables and syllables[-1].killed:
        syllables[-1].vowel = "u"
