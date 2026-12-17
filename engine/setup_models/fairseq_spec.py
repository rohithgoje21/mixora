"""Builds a CTranslate2 TransformerSpec from the weights of a fairseq-style
pre-norm Transformer (sinusoidal positions, scaled embeddings, a layer norm
on the embeddings, GELU). Both IndicTrans2 (Hugging Face port) and IndicXlit
(fairseq checkpoint) have this shape; only the weight names' prefix and the
output projection's name differ."""

import math

import numpy as np
from ctranslate2.specs import common_spec, transformer_spec

_POSITION_OFFSET = 2  # fairseq positions start after the padding index (1)


def sinusoids(num_positions: int, dim: int) -> np.ndarray:
    """fairseq's sinusoidal table: [sin | cos] halves, not interleaved."""

    half = dim // 2
    scale = math.log(10000) / (half - 1)
    freqs = np.exp(np.arange(half, dtype=np.float32) * -scale)
    angles = np.arange(num_positions, dtype=np.float32)[:, None] * freqs[None, :]
    return np.concatenate([np.sin(angles), np.cos(angles)], axis=1).astype(np.float32)


def build_spec(
    weights: dict[str, np.ndarray],
    *,
    prefix: str,  # "model." for the Hugging Face port, "" for fairseq
    layers: tuple[int, int],
    heads: int,
    dim: int,
    max_positions: int,
    projection: str,  # name of the output projection weight
    source_vocabulary: list[str],
    target_vocabulary: list[str],
):
    spec = transformer_spec.TransformerSpec.from_config(
        layers,
        heads,
        pre_norm=True,
        activation=common_spec.Activation.GELU,
        layernorm_embedding=True,
    )
    positions = sinusoids(max_positions + _POSITION_OFFSET, dim)[_POSITION_OFFSET:]

    def w(name: str) -> np.ndarray:
        return weights[prefix + name]

    def linear(target, name: str) -> None:
        target.weight = w(f"{name}.weight")
        if prefix + f"{name}.bias" in weights:
            target.bias = w(f"{name}.bias")

    def layer_norm(target, name: str) -> None:
        target.gamma = w(f"{name}.weight")
        target.beta = w(f"{name}.bias")

    def attention(target, name: str, self_attention: bool) -> None:
        q, k, v = (f"{name}.{p}_proj" for p in ("q", "k", "v"))
        if self_attention:
            target.linear[0].weight = np.concatenate([w(f"{q}.weight"), w(f"{k}.weight"), w(f"{v}.weight")])
            target.linear[0].bias = np.concatenate([w(f"{q}.bias"), w(f"{k}.bias"), w(f"{v}.bias")])
        else:
            linear(target.linear[0], q)
            target.linear[1].weight = np.concatenate([w(f"{k}.weight"), w(f"{v}.weight")])
            target.linear[1].bias = np.concatenate([w(f"{k}.bias"), w(f"{v}.bias")])
        linear(target.linear[-1], f"{name}.out_proj")

    def common(target, name: str) -> None:
        target.scale_embeddings = math.sqrt(dim)
        target.position_encodings.encodings = positions
        embeddings = target.embeddings[0] if isinstance(target.embeddings, list) else target.embeddings
        embeddings.weight = w(f"{name}.embed_tokens.weight")
        layer_norm(target.layer_norm, f"{name}.layer_norm")
        layer_norm(target.layernorm_embedding, f"{name}.layernorm_embedding")

    def ffn(target, name: str) -> None:
        linear(target.linear_0, f"{name}.fc1")
        linear(target.linear_1, f"{name}.fc2")
        layer_norm(target.layer_norm, f"{name}.final_layer_norm")

    common(spec.encoder, "encoder")
    for i, layer in enumerate(spec.encoder.layer):
        name = f"encoder.layers.{i}"
        attention(layer.self_attention, f"{name}.self_attn", True)
        layer_norm(layer.self_attention.layer_norm, f"{name}.self_attn_layer_norm")
        ffn(layer.ffn, name)

    common(spec.decoder, "decoder")
    for i, layer in enumerate(spec.decoder.layer):
        name = f"decoder.layers.{i}"
        attention(layer.self_attention, f"{name}.self_attn", True)
        layer_norm(layer.self_attention.layer_norm, f"{name}.self_attn_layer_norm")
        attention(layer.attention, f"{name}.encoder_attn", False)
        layer_norm(layer.attention.layer_norm, f"{name}.encoder_attn_layer_norm")
        ffn(layer.ffn, name)

    spec.decoder.projection.weight = weights[projection]
    spec.register_source_vocabulary(source_vocabulary)
    spec.register_target_vocabulary(target_vocabulary)
    spec.config.bos_token = "<s>"
    spec.config.eos_token = "</s>"
    spec.config.unk_token = "<unk>"
    spec.config.decoder_start_token = "</s>"
    return spec
