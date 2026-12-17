"""Which of our languages each sentence is in.

1. The script decides alone when only one of our languages uses it
   (Telugu, Tamil, Gurmukhi = Punjabi, Ol Chiki = Santali, Meitei Mayek =
   Manipuri, Hangul = Korean, kana = Japanese, Han = Chinese ...).
2. Scripts shared by several languages: tell-tale letters first (Assamese
   ৰ ৱ; Sindhi and Kashmiri letters), then AI4Bharat IndicLID's native-script
   fastText model if installed, then lingua-py restricted to our languages.
3. Latin script: lingua-py picks English/Spanish/French/German; if it is
   not sure it is Spanish/French/German, IndicLID's romanized fastText model
   (or, without it, a small list of common words) checks for an Indian
   language typed in English letters ("nenu vasthunna" = Telugu).
"""

import logging
import re
from dataclasses import dataclass
from functools import lru_cache

from engine_app.scripts import SINGLE_LANGUAGE_SCRIPTS, dominant_script

logger = logging.getLogger("engine.detect")

# IndicLID labels look like "__label__tel_Latn"; the part before "_" maps here.
_INDICLID_NAMES = {
    "asm": "Assamese", "ben": "Bengali", "brx": "Bodo", "doi": "Dogri", "guj": "Gujarati",
    "hin": "Hindi", "kan": "Kannada", "kas": "Kashmiri", "kok": "Konkani", "gom": "Konkani",
    "mai": "Maithili", "mal": "Malayalam", "mni": "Manipuri", "mar": "Marathi",
    "nep": "Nepali", "npi": "Nepali", "ori": "Odia", "ory": "Odia", "pan": "Punjabi",
    "san": "Sanskrit", "sat": "Santali", "snd": "Sindhi", "tam": "Tamil", "tel": "Telugu",
    "urd": "Urdu", "eng": "English",
}
_SCRIPT_CANDIDATES = {
    "Devanagari": ["Hindi", "Marathi", "Nepali", "Sanskrit", "Konkani", "Maithili", "Dogri", "Bodo"],
    "Bengali": ["Bengali", "Assamese", "Manipuri"],
    "Arabic": ["Urdu", "Arabic", "Sindhi", "Kashmiri"],
}
_ASSAMESE_LETTERS = set("ৰৱ")
_SINDHI_LETTERS = set("ڄڃڇڏڙڪڻڦ")
_KASHMIRI_LETTERS = set("ٲٳۆێٕ")
_URDU_LETTERS = set("ٹڈڑںےہھ")
_LATIN_SURE = 0.5  # lingua confidence above which Spanish/French/German stands
_ROMAN_INDIC_SURE = 0.6  # IndicLID's own threshold before its BERT stage

# Fallback when IndicLID is not installed: very common words that are not
# English, Spanish, French or German words.
_ROMANIZED_WORDS: dict[str, set[str]] = {
    "Hindi": {"hai", "hain", "nahi", "nahin", "kya", "kyun", "mera", "meri", "tera", "aap",
              "tum", "hum", "kaise", "kaisa", "bahut", "accha", "acha", "raha", "rahi", "kar",
              "karo", "ho", "tha", "thi", "mujhe", "tumhe", "yeh", "woh", "aur", "lekin", "kal",
              "abhi", "haan", "ji", "bhai", "chalo", "kuch"},
    "Telugu": {"nenu", "nuvvu", "meeru", "memu", "undi", "ledu", "enti", "emi", "ela",
               "unnaru", "unnav", "chesanu", "cheyyi", "vasthunna", "vastunna", "vellu",
               "chala", "bagundi", "baagundi", "kaadu", "avunu", "naaku", "neeku", "ekkada",
               "eppudu", "andi", "ra", "inka", "kuda", "kooda", "tinnava", "chestunna"},
    "Tamil": {"naan", "nee", "neenga", "enna", "eppadi", "irukeenga", "irukken", "illa",
              "illai", "romba", "nalla", "vanakkam", "seri", "sari", "enga", "inga", "vaa",
              "po", "panren", "pannunga", "saapteengala", "theriyum", "theriyadhu", "aamaa"},
    "Kannada": {"naanu", "neenu", "neevu", "hegiddira", "hegidiya", "illa", "ide", "beku",
                "beda", "maadi", "banni", "hogi", "chennagide", "yenu", "yaake", "gottilla"},
    "Malayalam": {"njan", "ningal", "enthu", "entha", "sukham", "alle", "illa", "undo",
                  "venam", "vendaa", "cheyyu", "evide", "nalla", "pinne", "eppol", "aanu"},
    "Bengali": {"ami", "tumi", "apni", "kemon", "acho", "achen", "bhalo", "kothay", "ki",
                "keno", "kintu", "amar", "tomar", "korbo", "korchi", "jabo", "khub", "na"},
    "Marathi": {"mi", "tu", "tumhi", "kasa", "kashi", "aahe", "ahe", "nahi", "kay", "kuthe",
                "mala", "tula", "khup", "chan", "kara", "jaa", "zala", "hoti", "hota"},
    "Gujarati": {"hu", "tame", "kem", "cho", "chhe", "che", "nathi", "maja", "majama",
                 "shu", "kyare", "kya", "aavo", "jao", "saru", "mane", "tamne"},
    "Punjabi": {"main", "tusi", "tuhada", "kiddan", "kidda", "haal", "theek", "changa",
                "sanu", "tenu", "kithe", "ki", "nahi", "paaji", "veere", "hun"},
}
_WORD = re.compile(r"[a-z]+")


@dataclass
class Detection:
    language: str
    script: str | None  # dominant script of the sentence, e.g. "Latin"
    romanized: bool = False  # an Indian language typed in English letters


@lru_cache(maxsize=1)
def _lingua():
    from lingua import Language, LanguageDetectorBuilder

    languages = [
        Language.ENGLISH, Language.SPANISH, Language.FRENCH, Language.GERMAN,
        Language.HINDI, Language.MARATHI, Language.ARABIC, Language.URDU,
    ]
    return LanguageDetectorBuilder.from_languages(*languages).with_preloaded_language_models().build()


def _lingua_pick(text: str, allowed: list[str]) -> tuple[str | None, float]:
    """lingua's best guess among `allowed` (our names) and its confidence."""

    best: tuple[str | None, float] = (None, 0.0)
    try:
        values = _lingua().compute_language_confidence_values(text)
    except Exception:  # never fail a request over detection
        logger.exception("lingua failed")
        return best
    for value in values:
        name = value.language.name.capitalize()
        if name in allowed and value.value > best[1]:
            best = (name, value.value)
    return best


def _romanized_by_words(text: str) -> str | None:
    words = _WORD.findall(text.lower())
    if not words:
        return None
    hits = {lang: sum(w in vocab for w in words) for lang, vocab in _ROMANIZED_WORDS.items()}
    language, count = max(hits.items(), key=lambda item: item[1])
    if count >= 2 and count / len(words) >= 0.25:
        return language
    return None


class Detector:
    def __init__(self, indiclid_native=None, indiclid_roman=None):
        # fastText models (fasttext-predict) or None when not installed.
        self.native = indiclid_native
        self.roman = indiclid_roman

    def _fasttext(self, model, text: str, allowed: list[str]) -> tuple[str | None, float]:
        if model is None:
            return None, 0.0
        try:
            labels, probs = model.predict(" ".join(text.split()), k=5)
        except Exception:
            logger.exception("IndicLID failed")
            return None, 0.0
        for label, prob in zip(labels, probs):
            name = _INDICLID_NAMES.get(label.replace("__label__", "").split("_")[0])
            if name in allowed:
                return name, float(prob)
        return None, 0.0

    def _shared_script(self, text: str, script: str) -> str:
        chars = set(text)
        candidates = _SCRIPT_CANDIDATES[script]
        if script == "Bengali" and chars & _ASSAMESE_LETTERS:
            return "Assamese"
        if script == "Arabic":
            if chars & _SINDHI_LETTERS:
                return "Sindhi"
            if chars & _KASHMIRI_LETTERS:
                return "Kashmiri"
        name, _ = self._fasttext(self.native, text, candidates)
        if name:
            return name
        if script == "Devanagari":
            return _lingua_pick(text, ["Hindi", "Marathi"])[0] or "Hindi"
        if script == "Arabic":
            if chars & _URDU_LETTERS:
                return "Urdu"
            return _lingua_pick(text, ["Arabic", "Urdu"])[0] or "Arabic"
        return candidates[0]

    def _latin(self, text: str) -> Detection:
        name, confidence = _lingua_pick(text, ["English", "Spanish", "French", "German"])
        if name in ("Spanish", "French", "German") and confidence >= _LATIN_SURE:
            return Detection(name, "Latin")
        if self.roman is not None:
            indian = [n for n in _INDICLID_NAMES.values() if n != "English"]
            roman, prob = self._fasttext(self.roman, text, indian + ["English"])
            if roman and roman != "English" and prob >= _ROMAN_INDIC_SURE:
                return Detection(roman, "Latin", romanized=True)
        else:
            roman = _romanized_by_words(text)
            if roman:
                return Detection(roman, "Latin", romanized=True)
        # Unsure (often one or two words): English is the safest guess.
        return Detection("English", "Latin")

    def detect(self, text: str) -> Detection:
        script = dominant_script(text)
        if script is None:
            # Only digits, punctuation or emoji: nothing to translate.
            return Detection("English", None)
        if script == "Latin":
            return self._latin(text)
        if script == "Japanese":
            return Detection("Japanese", script)
        if script == "Chinese":
            return Detection("Chinese (Simplified)", script)
        if script in SINGLE_LANGUAGE_SCRIPTS:
            return Detection(SINGLE_LANGUAGE_SCRIPTS[script], script)
        if script in _SCRIPT_CANDIDATES:
            return Detection(self._shared_script(text, script), script)
        return Detection("English", script)
