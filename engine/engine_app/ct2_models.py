"""Loaded CTranslate2 models (int8, CPU) with their tokenizers.

Each model translates a batch of sentences in one call and can return
several beam-search hypotheses per sentence (used as alternatives)."""

import os
import re
from pathlib import Path

from engine_app import indic_processor
from engine_app.manifest import ModelSpec

_MAX_TOKENS = 256  # IndicTrans2 was trained with 256 positions


def _threads() -> int:
    """ENGINE_THREADS, or every core (CTranslate2's own default is 4,
    which oversubscribes a 2-core VM)."""
    return int(os.environ.get("ENGINE_THREADS", "0") or 0) or os.cpu_count() or 1


def _ct2_translator(path: Path):
    import ctranslate2

    return ctranslate2.Translator(
        str(path),
        device="cpu",
        compute_type="int8",
        inter_threads=1,
        intra_threads=_threads(),
    )


def _spm(path: Path):
    import sentencepiece

    return sentencepiece.SentencePieceProcessor(model_file=str(path))


def _unique(texts: list[str]) -> list[str]:
    seen, out = set(), []
    for text in texts:
        key = " ".join(text.split()).casefold()
        if text.strip() and key not in seen:
            seen.add(key)
            out.append(text)
    return out


class Ct2Model:
    family = ""

    def __init__(self, spec: ModelSpec, path: Path):
        self.spec = spec
        self.translator = _ct2_translator(path)

    def _run(self, batch: list[list[str]], hypotheses: int) -> list[list[list[str]]]:
        results = self.translator.translate_batch(
            batch,
            beam_size=max(4, hypotheses),
            num_hypotheses=hypotheses,
            max_batch_size=16,
            max_input_length=_MAX_TOKENS,
            max_decoding_length=_MAX_TOKENS,
        )
        return [result.hypotheses for result in results]

    def translate(
        self, sentences: list[str], src_code: str, tgt_code: str, hypotheses: int = 1
    ) -> list[list[str]]:
        """For each sentence, up to `hypotheses` different translations, best first."""
        raise NotImplementedError


class IndicTrans2Model(Ct2Model):
    family = "indictrans2"

    def __init__(self, spec: ModelSpec, path: Path):
        super().__init__(spec, path)
        self.sp_source = _spm(path / "model.SRC")

    def translate(self, sentences, src_code, tgt_code, hypotheses=1):
        prepared = [indic_processor.preprocess(s, src_code, tgt_code) for s in sentences]
        batch = []
        for text, _ in prepared:
            source, target, body = text.split(" ", 2)
            pieces = self.sp_source.encode(body, out_type=str)[: _MAX_TOKENS - 3]
            batch.append([source, target, *pieces, "</s>"])
        outputs = []
        for (_, placeholders), hyps in zip(prepared, self._run(batch, hypotheses)):
            texts = [
                indic_processor.postprocess(
                    "".join(tokens).replace("▁", " ").strip(), tgt_code, placeholders
                )
                for tokens in hyps
            ]
            outputs.append(_unique(texts))
        return outputs


class OpusModel(Ct2Model):
    family = "opus"

    def __init__(self, spec: ModelSpec, path: Path):
        super().__init__(spec, path)
        self.sp_source = _spm(path / "source.spm")
        self.sp_target = _spm(path / "target.spm")

    def translate(self, sentences, src_code, tgt_code, hypotheses=1):
        prefix = [self.spec.source_prefix] if self.spec.source_prefix else []
        batch = [
            prefix + self.sp_source.encode(s, out_type=str)[: _MAX_TOKENS - 2] + ["</s>"]
            for s in sentences
        ]
        return [
            _unique([_tidy(self.sp_target.decode_pieces(tokens), tgt_code) for tokens in hyps])
            for hyps in self._run(batch, hypotheses)
        ]


# Hiragana, katakana, CJK ideographs, CJK and full-width punctuation.
_CJK = "　-ヿ㐀-䶿一-鿿＀-￯"
_SPACE_BETWEEN_CJK = re.compile(f"(?<=[{_CJK}]) +(?=[{_CJK}])")


def _tidy(text: str, tgt_code: str) -> str:
    """Some Opus-MT Japanese/Chinese models put spaces between words
    ("毎日 が 新しい"); those languages are written without them."""

    if tgt_code in ("ja", "zh"):
        return _SPACE_BETWEEN_CJK.sub("", text)
    return text


def load(spec: ModelSpec, models_dir: Path) -> Ct2Model | None:
    path = models_dir / spec.name
    if not (path / "model.bin").exists():
        return None
    cls = IndicTrans2Model if spec.family == "indictrans2" else OpusModel
    return cls(spec, path)
