"""Converts an IndicTrans2 Hugging Face checkpoint to CTranslate2 int8.

CTranslate2's own Transformers converter does not know the custom
"IndicTrans" architecture, but it is a standard fairseq-style pre-norm
Transformer, so we fill CTranslate2's spec directly from the weights (see
fairseq_spec.py). With model.safetensors this needs only numpy; a repo
with only pytorch_model.bin needs PyTorch to read it."""

import json
import shutil
from pathlib import Path

import numpy as np
from ctranslate2.converters.converter import Converter
from safetensors.numpy import load_file

from setup_models.fairseq_spec import build_spec


def _load_weights(model_dir: Path) -> dict[str, np.ndarray]:
    if (model_dir / "model.safetensors").exists():
        return load_file(str(model_dir / "model.safetensors"))
    import torch

    state = torch.load(model_dir / "pytorch_model.bin", map_location="cpu", weights_only=True)
    return {name: tensor.float().numpy() for name, tensor in state.items()}


def _vocabulary(path: Path, size: int) -> list[str]:
    mapping: dict[str, int] = json.loads(path.read_text(encoding="utf-8"))
    tokens = [token for token, _ in sorted(mapping.items(), key=lambda item: item[1])]
    tokens = tokens[:size]
    tokens += [f"madeupword{i}" for i in range(size - len(tokens))]
    return tokens


class IndicTransConverter(Converter):
    def __init__(self, model_dir: Path):
        self.model_dir = Path(model_dir)

    def _load(self):
        config = json.loads((self.model_dir / "config.json").read_text(encoding="utf-8"))
        weights = _load_weights(self.model_dir)
        # The output projection is tied to the decoder embeddings.
        projection = "lm_head.weight" if "lm_head.weight" in weights else "model.decoder.embed_tokens.weight"
        return build_spec(
            weights,
            prefix="model.",
            layers=(config["encoder_layers"], config["decoder_layers"]),
            heads=config["encoder_attention_heads"],
            dim=config["encoder_embed_dim"],
            max_positions=max(config["max_source_positions"], config["max_target_positions"]),
            projection=projection,
            source_vocabulary=_vocabulary(
                self.model_dir / "dict.SRC.json", config["encoder_vocab_size"]
            ),
            target_vocabulary=_vocabulary(
                self.model_dir / "dict.TGT.json", config["decoder_vocab_size"]
            ),
        )


def convert(model_dir: Path, output_dir: Path) -> None:
    """Writes an int8 CTranslate2 model plus the two SentencePiece models."""

    IndicTransConverter(model_dir).convert(str(output_dir), quantization="int8", force=True)
    for name in ("model.SRC", "model.TGT", "LICENSE"):
        if (Path(model_dir) / name).exists():
            shutil.copy(Path(model_dir) / name, Path(output_dir) / name)
