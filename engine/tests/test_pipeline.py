"""Routing, pivoting through English, batching and transliteration, with
fake models standing in for the real CTranslate2 ones."""

import pytest

from engine_app.detect import Detector
from engine_app.pipeline import ModelMissing, Pipeline, UnknownLanguage, plan

ALL = {
    "it2-en-indic", "it2-indic-en", "opus-en-es", "opus-es-en", "opus-en-ja",
    "opus-ja-en", "opus-fr-en", "opus-en-fr",
}


class FakeModel:
    def __init__(self, name, log):
        self.name, self.log = name, log

    def translate(self, sentences, src, tgt, hypotheses=1):
        self.log.append((self.name, src, tgt, list(sentences), hypotheses))
        return [[f"{tgt}({s})"] + [f"{tgt}#{i}({s})" for i in range(1, hypotheses)] for s in sentences]


class FakeXlit:
    def to_native(self, texts, language):
        return [f"native[{t}]" if language == "Telugu" else None for t in texts]


def _pipeline(names=ALL, xlit=None):
    log = []
    models = {name: FakeModel(name, log) for name in names}
    return Pipeline(models, Detector(), xlit), log


def test_plans():
    assert plan("English", "Telugu", "Latin", ALL)[0].model == "it2-en-indic"
    assert plan("Telugu", "English", "Telugu", ALL)[0].tgt == "eng_Latn"
    assert [h.model for h in plan("Spanish", "Telugu", "Latin", ALL)] == ["opus-es-en", "it2-en-indic"]
    assert [h.model for h in plan("Telugu", "Hindi", "Telugu", ALL)] == ["it2-indic-en", "it2-en-indic"]
    assert [h.model for h in plan("Telugu", "Hindi", "Telugu", ALL | {"it2-indic-indic"})] == [
        "it2-indic-indic"
    ]
    assert [h.model for h in plan("Spanish", "French", "Latin", ALL)] == ["opus-es-en", "opus-en-fr"]
    assert plan("Manipuri", "English", "Meitei Mayek", ALL)[0].src == "mni_Mtei"
    assert plan("Hindi", "Hindi", "Devanagari", ALL) == []
    with pytest.raises(UnknownLanguage):
        plan("Klingon", "English", "Latin", ALL)


def test_mixed_sentences_are_batched_per_model_and_pivoted():
    pipeline, log = _pipeline()
    results = pipeline.translate(
        ["Hola amigo.", "Buenos días.", "Every day is new.", "明日は晴れです。"], [None] * 4, "Telugu"
    )
    assert [r.source_language for r in results] == ["Spanish", "Spanish", "English", "Japanese"]
    assert results[0].translation == "tel_Telu(en(Hola amigo.))"
    assert results[2].translation == "tel_Telu(Every day is new.)"
    # One call per model and step: the two Spanish sentences share a batch.
    spanish = [entry for entry in log if entry[0] == "opus-es-en"]
    assert len(spanish) == 1 and len(spanish[0][3]) == 2


def test_alternatives_come_from_the_last_step_only():
    pipeline, log = _pipeline()
    result = pipeline.translate(["Hola."], ["Spanish"], "Telugu", alternatives=3)[0]
    assert result.translation == "tel_Telu(en(Hola.))"
    assert len(result.alternatives) == 3
    assert [entry[4] for entry in log] == [1, 5]  # pivot step: best only


def test_same_language_and_no_letters_pass_through():
    pipeline, log = _pipeline()
    results = pipeline.translate(["Hello there.", "12345 😀"], [None, None], "English")
    assert [r.translation for r in results] == ["Hello there.", "12345 😀"]
    assert log == []


def test_romanized_indian_text_is_transliterated_first():
    pipeline, log = _pipeline(xlit=FakeXlit())
    result = pipeline.translate(["nenu repu vasthunna, meeru ela unnaru?"], [None], "English")[0]
    assert result.source_language == "Telugu"
    assert log[0][0] == "it2-indic-en"
    assert log[0][3] == ["native[nenu repu vasthunna, meeru ela unnaru?]"]


def test_romanized_into_its_own_language_is_just_transliterated():
    pipeline, log = _pipeline(xlit=FakeXlit())
    result = pipeline.translate(["nenu vasthunna"], ["Telugu"], "Telugu")[0]
    assert result.translation == "native[nenu vasthunna]"
    assert log == []


def test_missing_model_is_reported():
    pipeline, _ = _pipeline(names={"it2-en-indic"})
    with pytest.raises(ModelMissing, match="opus-ko-en"):
        pipeline.translate(["포기하지 않으면"], [None], "Telugu")
