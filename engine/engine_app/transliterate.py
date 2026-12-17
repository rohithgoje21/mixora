"""Indian languages typed in English letters -> their own script, with
AI4Bharat IndicXlit (MIT) converted to CTranslate2, so IndicTrans2 gets the
input it was trained on ("nenu vasthunna" -> "నేను వస్తున్నా").

IndicXlit works word by word on characters: the source is the word's
letters separated by spaces, after a target-language token like "__te__".
We take its best beam (the upstream package can also re-rank with large
word-frequency lists; we skip those, 811 MB)."""

import logging
import re
from pathlib import Path

logger = logging.getLogger("engine.xlit")

# Our name -> IndicXlit language code.
XLIT_CODES = {
    "Assamese": "as", "Bengali": "bn", "Bodo": "brx", "Gujarati": "gu", "Hindi": "hi",
    "Kannada": "kn", "Kashmiri": "ks", "Konkani": "gom", "Maithili": "mai", "Malayalam": "ml",
    "Manipuri": "mni", "Marathi": "mr", "Nepali": "ne", "Odia": "or", "Punjabi": "pa",
    "Sanskrit": "sa", "Sindhi": "sd", "Tamil": "ta", "Telugu": "te", "Urdu": "ur",
}
_WORD = re.compile(r"[A-Za-z]+")


class IndicXlit:
    def __init__(self, path: Path):
        import ctranslate2

        self.translator = ctranslate2.Translator(str(path), device="cpu", compute_type="int8")

    def _words(self, words: list[str], code: str) -> dict[str, str]:
        unique = sorted(set(w.lower() for w in words))
        batch = [[f"__{code}__", *word, "</s>"] for word in unique]
        results = self.translator.translate_batch(
            batch, beam_size=4, max_batch_size=64, max_decoding_length=64
        )
        return {word: "".join(r.hypotheses[0]) for word, r in zip(unique, results)}

    def to_native(self, texts: list[str], language: str) -> list[str | None]:
        code = XLIT_CODES.get(language)
        if code is None:
            return [None] * len(texts)
        words = [w for text in texts for w in _WORD.findall(text)]
        if not words:
            return [None] * len(texts)
        mapping = self._words(words, code)
        return [_WORD.sub(lambda m: mapping.get(m.group(0).lower(), m.group(0)), t) for t in texts]


def load(models_dir: Path):
    path = models_dir / "indicxlit"
    if not (path / "model.bin").exists():
        return None
    try:
        return IndicXlit(path)
    except Exception:
        logger.exception("could not load IndicXlit")
        return None
