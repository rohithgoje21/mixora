"""Every model the engine can use: where it comes from, its licence, and
the folder it is converted into under MODELS_DIR. Shared by the one-off
setup step (download + convert) and the service (load)."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class ModelSpec:
    name: str  # folder under MODELS_DIR
    family: str  # "indictrans2" | "opus" | "indiclid"
    repo: str  # Hugging Face repo id, or a download URL for "indiclid"
    licence: str
    # Opus-MT models with several target languages need a first token
    # naming the target, e.g. ">>cmn_Hans<<".
    source_prefix: str | None = None
    optional: bool = False  # the engine still starts without it
    # A pinned commit, so a model's files can't change under us between
    # setup runs (Opus-MT; the IndicTrans2 repos can be swapped for mirrors).
    revision: str | None = None


def _repo(env: str, default: str) -> str:
    # Lets self-hosters point at an MIT-licensed mirror of the gated
    # AI4Bharat repos instead of accepting the gate with an HF token.
    return os.environ.get(env, "").strip() or default


INDICTRANS2 = [
    ModelSpec(
        "it2-en-indic", "indictrans2",
        _repo("IT2_EN_INDIC_REPO", "ai4bharat/indictrans2-en-indic-dist-200M"), "MIT",
    ),
    ModelSpec(
        "it2-indic-en", "indictrans2",
        _repo("IT2_INDIC_EN_REPO", "ai4bharat/indictrans2-indic-en-dist-200M"), "MIT",
    ),
    # Without it, Indian <-> Indian pivots through English.
    ModelSpec(
        "it2-indic-indic", "indictrans2",
        _repo("IT2_INDIC_INDIC_REPO", "ai4bharat/indictrans2-indic-indic-dist-320M"), "MIT",
        optional=True,
    ),
]


def _opus(src: str, tgt: str, repo: str, licence: str, prefix: str | None = None) -> ModelSpec:
    return ModelSpec(
        f"opus-{src}-{tgt}", "opus", repo, licence, source_prefix=prefix, revision=_OPUS_COMMITS[repo]
    )


# Commits checked on 2026-12-17.
_OPUS_COMMITS = {
    "Helsinki-NLP/opus-mt-en-es": "5bc4493d463cf000c1f0b50f8d56886a392ed4ab",
    "Helsinki-NLP/opus-mt-es-en": "c96e2c5399ebfae4fc43d9669556b9afa74bb69d",
    "Helsinki-NLP/opus-mt-en-fr": "dd7f6540a7a48a7f4db59e5c0b9c42c8eea67f18",
    "Helsinki-NLP/opus-mt-fr-en": "c4aed37b318c763fd177aa449b44e3b783cc6c02",
    "Helsinki-NLP/opus-mt-en-de": "6183067f769a302e3861815543b9f312c71b0ca4",
    "Helsinki-NLP/opus-mt-de-en": "1a922f3b32a8e809e17a47d4b32142d8105924e5",
    "Helsinki-NLP/opus-mt-en-zh": "408d9bc410a388e1d9aef112a2daba955b945255",
    "Helsinki-NLP/opus-mt-zh-en": "cf109095479db38d6df799875e34039d4938aaa6",
    "Helsinki-NLP/opus-tatoeba-en-ja": "3a282648cb991174f3c423e376aff3a13e5edaaf",
    "Helsinki-NLP/opus-mt-ja-en": "0770961a39ba6bd66305b149c3f4110bcafca2e6",
    "Helsinki-NLP/opus-mt-tc-big-en-ko": "ae8606b7b29a495f31ce679cee2007f536a3a5ce",
    "Helsinki-NLP/opus-mt-ko-en": "e42d1f41b66194e6d10512f8a27bebc1f4f5097e",
    "Helsinki-NLP/opus-mt-en-ar": "03087980e8ce753d64b3248ed0a912444545b840",
    "Helsinki-NLP/opus-mt-ar-en": "c5b2a50db78d6be98ae207223f8d4f63bc7a0ff1",
}


OPUS_MT = [
    _opus("en", "es", "Helsinki-NLP/opus-mt-en-es", "Apache-2.0"),
    _opus("es", "en", "Helsinki-NLP/opus-mt-es-en", "Apache-2.0"),
    _opus("en", "fr", "Helsinki-NLP/opus-mt-en-fr", "Apache-2.0"),
    _opus("fr", "en", "Helsinki-NLP/opus-mt-fr-en", "Apache-2.0"),
    _opus("en", "de", "Helsinki-NLP/opus-mt-en-de", "CC-BY-4.0"),
    _opus("de", "en", "Helsinki-NLP/opus-mt-de-en", "Apache-2.0"),
    _opus("en", "zh", "Helsinki-NLP/opus-mt-en-zh", "Apache-2.0", ">>cmn_Hans<<"),
    _opus("zh", "en", "Helsinki-NLP/opus-mt-zh-en", "CC-BY-4.0"),
    # opus-mt-en-jap is trained on Bible text only; the Tatoeba model is
    # the general-purpose English -> Japanese one.
    _opus("en", "ja", "Helsinki-NLP/opus-tatoeba-en-ja", "Apache-2.0"),
    _opus("ja", "en", "Helsinki-NLP/opus-mt-ja-en", "Apache-2.0"),
    # There is no opus-mt-en-ko; the "tc-big" model is the English -> Korean one.
    _opus("en", "ko", "Helsinki-NLP/opus-mt-tc-big-en-ko", "CC-BY-4.0"),
    _opus("ko", "en", "Helsinki-NLP/opus-mt-ko-en", "Apache-2.0"),
    _opus("en", "ar", "Helsinki-NLP/opus-mt-en-ar", "Apache-2.0", ">>ara<<"),
    _opus("ar", "en", "Helsinki-NLP/opus-mt-ar-en", "Apache-2.0"),
]

_INDICLID_RELEASE = "https://github.com/AI4Bharat/IndicLID/releases/download/v1.0"

# fastText language-ID models (no PyTorch). The full IndicLID also has an
# IndicBERT stage (923 MB, PyTorch) for low-confidence romanized input; we
# skip it and accept the fastText answer, see docs/SELF_HOSTING.md.
INDICLID = [
    ModelSpec("indiclid-ftn", "indiclid", f"{_INDICLID_RELEASE}/indiclid-ftn.zip", "MIT", optional=True),
    ModelSpec("indiclid-ftr", "indiclid", f"{_INDICLID_RELEASE}/indiclid-ftr.zip", "MIT", optional=True),
]


INDICXLIT = [
    ModelSpec(
        "indicxlit", "indicxlit",
        "https://github.com/AI4Bharat/IndicXlit/releases/download/v1.0/indicxlit-en-indic-v1.0.zip",
        "MIT", optional=True,
    ),
]


def _enabled(env: str) -> bool:
    return os.environ.get(env, "true").strip().lower() not in ("0", "false", "no", "off")


def all_models() -> list[ModelSpec]:
    models = list(INDICTRANS2) + list(OPUS_MT)
    if not _enabled("ENABLE_INDIC_INDIC"):
        models = [m for m in models if m.name != "it2-indic-indic"]
    if _enabled("ENABLE_INDICLID"):
        models += INDICLID
    if _enabled("ENABLE_INDICXLIT"):
        models += INDICXLIT
    # ENGINE_MODELS="it2-en-indic,opus-en-es" installs/loads only those
    # (handy to save RAM and download time when only some pairs are needed).
    only = {n.strip() for n in os.environ.get("ENGINE_MODELS", "").split(",") if n.strip()}
    if only:
        models = [m for m in models if m.name in only]
    return models
