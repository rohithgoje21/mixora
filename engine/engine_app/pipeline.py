"""Detect -> (transliterate) -> translate, batched per model.

Routes:
- Indian <-> English: IndicTrans2 (en-indic / indic-en).
- Indian <-> Indian: IndicTrans2 indic-indic, or through English without it.
- Other <-> English: Opus-MT.
- Anything else (e.g. Spanish -> Telugu, Spanish -> French): through English.
Alternatives are the extra beam-search results of the last step."""

from collections import defaultdict
from dataclasses import dataclass, field

from engine_app.detect import Detection, Detector
from engine_app.languages import (
    ENGLISH,
    ENGLISH_CODE,
    INDIC_CODES,
    OTHER_CODES,
    indic_source_code,
    is_indic,
)
from engine_app.protect import protect
from engine_app.scripts import dominant_script


class ModelMissing(Exception):
    """A model this route needs is not installed (-> 503)."""


class UnknownLanguage(ValueError):
    """A language the engine has no model for (-> 422)."""


@dataclass(frozen=True)
class Hop:
    model: str
    src: str
    tgt: str


def _to_english(language: str, script: str | None) -> Hop:
    if is_indic(language):
        return Hop("it2-indic-en", indic_source_code(language, script), ENGLISH_CODE)
    return Hop(f"opus-{OTHER_CODES[language]}-en", OTHER_CODES[language], "en")


def _from_english(language: str) -> Hop:
    if is_indic(language):
        return Hop("it2-en-indic", ENGLISH_CODE, INDIC_CODES[language])
    return Hop(f"opus-en-{OTHER_CODES[language]}", "en", OTHER_CODES[language])


def plan(source: str, target: str, script: str | None, installed: set[str]) -> list[Hop]:
    for language in (source, target):
        if language != ENGLISH and language not in INDIC_CODES and language not in OTHER_CODES:
            raise UnknownLanguage(language)
    if source == target:
        return []
    if source == ENGLISH:
        return [_from_english(target)]
    if target == ENGLISH:
        return [_to_english(source, script)]
    if is_indic(source) and is_indic(target) and "it2-indic-indic" in installed:
        return [Hop("it2-indic-indic", indic_source_code(source, script), INDIC_CODES[target])]
    return [_to_english(source, script), _from_english(target)]


@dataclass
class SentenceResult:
    source_language: str
    translation: str
    alternatives: list[str] = field(default_factory=list)


class Pipeline:
    def __init__(self, models: dict, detector: Detector, transliterator=None):
        self.models = models  # name -> Ct2Model
        self.detector = detector
        # Romanized Indian text -> native script; None when not installed.
        self.transliterator = transliterator

    def _detections(self, sentences: list[str], sources: list[str | None]) -> list[Detection]:
        out = []
        for sentence, source in zip(sentences, sources):
            if source is None:
                out.append(self.detector.detect(sentence))
                continue
            script = dominant_script(sentence)
            out.append(Detection(source, script, romanized=is_indic(source) and script == "Latin"))
        return out

    def _to_native(self, texts: list[str], detections: list[Detection]) -> None:
        """Rewrites romanized Indian sentences in their own script, in place."""

        if self.transliterator is None:
            return
        by_language: dict[str, list[int]] = defaultdict(list)
        for i, detection in enumerate(detections):
            if detection.romanized:
                by_language[detection.language].append(i)
        for language, indexes in by_language.items():
            native = self.transliterator.to_native([texts[i] for i in indexes], language)
            for i, text in zip(indexes, native):
                if text:
                    texts[i] = text
                    detections[i].script = dominant_script(text)

    def translate(
        self,
        sentences: list[str],
        sources: list[str | None],
        target: str,
        alternatives: int = 0,
    ) -> list[SentenceResult]:
        protected = [protect(sentence) for sentence in sentences]
        texts = [p.core for p in protected]
        detections = self._detections(texts, sources)
        self._to_native(texts, detections)

        installed = set(self.models)
        plans = [
            [] if d.script is None or not text else plan(d.language, target, d.script, installed)
            for d, text in zip(detections, texts)
        ]
        for hops in plans:
            for hop in hops:
                if hop.model not in self.models:
                    raise ModelMissing(hop.model)

        hypotheses: list[list[str]] = [[text] for text in texts]
        for step in range(max((len(h) for h in plans), default=0)):
            groups: dict[tuple[Hop, int], list[int]] = defaultdict(list)
            for i, hops in enumerate(plans):
                if step < len(hops):
                    last = step == len(hops) - 1
                    wanted = alternatives + 2 if last and alternatives else 1
                    groups[(hops[step], wanted)].append(i)
            for (hop, wanted), indexes in groups.items():
                outputs = self.models[hop.model].translate(
                    [hypotheses[i][0] for i in indexes], hop.src, hop.tgt, wanted
                )
                for i, output in zip(indexes, outputs):
                    hypotheses[i] = output or [hypotheses[i][0]]

        return [
            SentenceResult(
                source_language=detection.language,
                translation=kept.wrap(hyps[0]),
                alternatives=[kept.wrap(h) for h in hyps[1 : 1 + alternatives]],
            )
            for detection, hyps, kept in zip(detections, hypotheses, protected)
        ]
