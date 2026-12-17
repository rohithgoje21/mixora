"""IndicTrans2's pre- and post-processing, ported from IndicTransToolkit's
IndicProcessor (MIT, https://github.com/VarunGumma/IndicTransToolkit).

Ported instead of installed because the toolkit has no Linux Arm wheels
(it would need a Cython build) and pulls in transformers + sacrebleu. This
version is stateless: preprocess() returns the placeholder map that
postprocess() needs, so concurrent requests can't mix them up.

Steps, as upstream: normalise punctuation and digits, hide URLs/emails/
numbers behind <IDn> placeholders, tokenise (Moses for English, Indic NLP
for Indic), and convert every Indic script to Devanagari (the models were
trained that way); then undo all of it on the output."""

from functools import lru_cache

import regex as re
from indicnlp import langinfo
from indicnlp.normalize.indic_normalize import IndicNormalizerFactory
from indicnlp.tokenize import indic_detokenize, indic_tokenize
from sacremoses import MosesDetokenizer, MosesPunctNormalizer, MosesTokenizer

# IndicTrans2 language code -> Indic NLP library ISO code.
_ISO = {
    "asm_Beng": "as", "ben_Beng": "bn", "brx_Deva": "hi", "doi_Deva": "hi",
    "eng_Latn": "en", "gom_Deva": "kK", "guj_Gujr": "gu", "hin_Deva": "hi",
    "kan_Knda": "kn", "kas_Arab": "ur", "kas_Deva": "hi", "mai_Deva": "hi",
    "mal_Mlym": "ml", "mar_Deva": "mr", "mni_Beng": "bn", "mni_Mtei": "hi",
    "npi_Deva": "ne", "ory_Orya": "or", "pan_Guru": "pa", "san_Deva": "hi",
    "sat_Olck": "or", "snd_Arab": "ur", "snd_Deva": "hi", "tam_Taml": "ta",
    "tel_Telu": "te", "urd_Arab": "ur",
}
_NO_TRANSLITERATION = {"Arab", "Aran", "Olck", "Mtei", "Latn"}

# Code point of the digit zero in each script; 1-9 follow it.
_ZEROS = (0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, 0x0CE6, 0x0D66,
          0x0660, 0x06F0, 0x1C50, 0xABF0)
_DIGITS = {zero + d: str(d) for zero in _ZEROS for d in range(10)}

_PUNC_REPLACEMENTS = [
    (re.compile(r"\r"), ""),
    (re.compile(r"\(\s*"), "("),
    (re.compile(r"\s*\)"), ")"),
    (re.compile(r"\s:\s?"), ":"),
    (re.compile(r"\s;\s?"), ";"),
    (re.compile(r"[`´‘‚’]"), "'"),
    (re.compile(r"[„“”«»]"), '"'),
    (re.compile(r"[–—]"), "-"),
    (re.compile(r" %"), "%"),
    (re.compile(r" [?!;]"), lambda m: m.group(0).strip()),
]
_MULTISPACE = re.compile(r"[ ]{2,}")
_END_BRACKET_SPACE_PUNC = re.compile(r"\) ([\.!:?;,])")
_DIGIT_SPACE_PERCENT = re.compile(r"(\d) %")
_DOUBLE_QUOT_PUNC = re.compile(r"\"([,\.]+)")
_DIGIT_NBSP_DIGIT = re.compile(r"(\d) (\d)")

_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}")
_URL = re.compile(
    r"\b(?<![\w/.])(?:(?:https?|ftp)://)?(?:(?:[\w-]+\.)+(?!\.))(?:[\w/\-?#&=%.]+)+(?!\.\w+)\b"
)
_NUMERAL = re.compile(
    r"(~?\d+\.?\d*\s?%?\s?-?\s?~?\d+\.?\d*\s?%|~?\d+%|\d+[-\/.,:']\d+[-\/.,:'+]\d+(?:\.\d+)?"
    r"|\d+[-\/.:'+]\d+(?:\.\d+)?)"
)
_OTHER = re.compile(r"[A-Za-z0-9]*[#|@]\w+")

# Ways the models sometimes mangle "<ID1>" in their output.
_PLACEHOLDER_VARIANTS = [
    "<ID{n}>", "< ID{n} >", "[ID{n}]", "[ ID{n} ]", "[ID {n}]", "<ID{n}]", "< ID{n}]", "<ID{n} ]",
]
_INDIC_FAILURE_CASES = [
    "آی ڈی ", "ꯑꯥꯏꯗꯤ", "आईडी", "आई . डी . ", "आई . डी .", "आई. डी. ", "आई. डी.",
    "आय. डी. ", "आय. डी.", "आय . डी . ", "आय . डी .", "आइ . डी . ", "आइ . डी .",
    "आइ. डी. ", "आइ. डी.", "ऐटि", "آئی ڈی ", "ᱟᱭᱰᱤ ᱾", "आयडी", "ऐडि", "आइडि", "ᱟᱭᱰᱤ",
]


@lru_cache(maxsize=1)
def _moses():
    return MosesTokenizer(lang="en"), MosesPunctNormalizer(), MosesDetokenizer(lang="en")


@lru_cache(maxsize=None)
def _normalizer(iso: str):
    return IndicNormalizerFactory().get_normalizer(iso)


def _transliterate(text: str, src_iso: str, tgt_iso: str) -> str:
    """Brahmic script -> Brahmic script by Unicode offset. Same logic as
    indicnlp's UnicodeIndicTransliterator (Sinhala left out), copied so we
    don't import that module: it loads pandas just for an unused table."""

    ranges = langinfo.SCRIPT_RANGES
    if src_iso not in ranges or tgt_iso not in ranges:
        return text
    out = []
    for char in text:
        offset = ord(char) - ranges[src_iso][0]
        if (
            langinfo.COORDINATED_RANGE_START_INCLUSIVE
            <= offset
            <= langinfo.COORDINATED_RANGE_END_INCLUSIVE
            and char not in "\u0964\u0965"
        ):
            if tgt_iso == "ta":
                offset = _tamil_offset(offset)
            char = chr(ranges[tgt_iso][0] + offset)
        out.append(char)
    return "".join(out)


def _tamil_offset(offset: int) -> int:
    # Tamil has no aspirated/voiced stops: map them to the plain letter.
    if 0x15 <= offset <= 0x28 and offset != 0x1C and (offset - 0x15) % 5 not in (0, 4):
        offset = 0x15 + 5 * ((offset - 0x15) // 5)
    if offset in (0x2B, 0x2C, 0x2D):
        offset = 0x2A
    if offset == 0x36:
        offset = 0x37
    return offset


def _punc_norm(text: str) -> str:
    for pattern, replacement in _PUNC_REPLACEMENTS:
        text = pattern.sub(replacement, text)
    text = _MULTISPACE.sub(" ", text)
    text = _END_BRACKET_SPACE_PUNC.sub(r")\1", text)
    text = _DIGIT_SPACE_PERCENT.sub(r"\1%", text)
    text = _DOUBLE_QUOT_PUNC.sub(r'\1"', text)
    text = _DIGIT_NBSP_DIGIT.sub(r"\1.\2", text)
    return text.strip()


def _wrap_placeholders(text: str) -> tuple[str, dict[str, str]]:
    placeholders: dict[str, str] = {}
    serial = 1
    for pattern in (_EMAIL, _URL, _NUMERAL, _OTHER):
        for match in set(pattern.findall(text)):
            if pattern is _URL and len(match.replace(".", "")) < 4:
                continue
            if pattern is _NUMERAL and len(match.replace(" ", "").replace(".", "").replace(":", "")) < 4:
                continue
            for variant in _PLACEHOLDER_VARIANTS:
                placeholders[variant.format(n=serial)] = match
                placeholders[variant.lower().format(n=serial)] = match
            for case in _INDIC_FAILURE_CASES:
                for shape in ("<{c}{n}>", "< {c}{n} >", "< {c} {n} >", "<{c} {n}]", "< {c} {n} ]",
                              "[{c}{n}]", "[{c} {n}]", "[ {c}{n} ]", "[ {c} {n} ]", "{c} {n}", "{c}{n}"):
                    placeholders[shape.format(c=case, n=serial)] = match
            text = text.replace(match, f"<ID{serial}>")
            serial += 1
    text = re.sub(r"\s+", " ", text).replace(">/", ">").replace("]/", "]")
    return text, placeholders


def preprocess(sentence: str, src_code: str, tgt_code: str) -> tuple[str, dict[str, str]]:
    """Returns ("src_code tgt_code <processed text>", placeholder map)."""

    iso = _ISO.get(src_code, "hi")
    text = _punc_norm(sentence).translate(_DIGITS)
    text, placeholders = _wrap_placeholders(text)
    if iso == "en":
        tokenizer, normalizer, _ = _moses()
        text = " ".join(tokenizer.tokenize(normalizer.normalize(text.strip()), escape=False))
    else:
        text = _normalizer(iso).normalize(text.strip())
        text = " ".join(indic_tokenize.trivial_tokenize(text, iso))
        if src_code.split("_")[1] not in _NO_TRANSLITERATION:
            text = _transliterate(text, iso, "hi").replace(" ् ", "्")
    return f"{src_code} {tgt_code} {text.strip()}", placeholders


def postprocess(sentence: str, tgt_code: str, placeholders: dict[str, str]) -> str:
    lang, script = tgt_code.split("_", 1)
    iso = _ISO.get(tgt_code, "hi")
    if script in ("Arab", "Aran"):
        sentence = (
            sentence.replace(" ؟", "؟").replace(" ۔", "۔").replace(" ،", "،").replace("ٮ۪", "ؠ")
        )
    if lang == "ory":
        sentence = sentence.replace("ଯ଼", "ୟ")
    # Longest first, so "<ID1>" is not replaced inside "<ID10>".
    for key in sorted(placeholders, key=len, reverse=True):
        sentence = sentence.replace(key, placeholders[key])
    if tgt_code == "eng_Latn":
        return _moses()[2].detokenize(sentence.split(" "))
    sentence = _transliterate(sentence, "hi", iso)
    return indic_detokenize.trivial_detokenize(sentence, iso)
