"""Downloads AI4Bharat IndicXlit (English letters -> Indic scripts, MIT) and
converts its fairseq checkpoint to CTranslate2 int8, without fairseq
(which does not install on Python 3.12): the checkpoint is read with
PyTorch and fed to the shared fairseq-style spec builder.

Vocabularies follow fairseq's multilingual setup: 4 special tokens, the
characters in corpus-bin/dict.<lang>.txt, then one "__<lang>__" token per
language in lang_list.txt order (copied below from the IndicXlit repo)."""

import urllib.request
import zipfile
from pathlib import Path

from ctranslate2.converters.converter import Converter

from setup_models.fairseq_spec import build_spec

# IndicXlit's lang_list.txt (en2indic), in order.
LANGS = [
    "en", "as", "bn", "brx", "gom", "gu", "hi", "kn", "ks", "mai", "ml",
    "mni", "mr", "ne", "or", "pa", "sa", "sd", "si", "ta", "te", "ur",
]
_SPECIALS = ["<s>", "<pad>", "</s>", "<unk>"]


def _dictionary(path: Path) -> list[str]:
    tokens = [line.rsplit(" ", 1)[0] for line in path.read_text(encoding="utf-8").splitlines() if line]
    return _SPECIALS + tokens + [f"__{lang}__" for lang in LANGS]


class IndicXlitConverter(Converter):
    def __init__(self, root: Path):
        self.root = root

    def _load(self):
        import torch

        # The checkpoint stores its config as plain Python objects next to
        # the weights; it comes from AI4Bharat's own GitHub release.
        checkpoint = torch.load(
            next(self.root.rglob("indicxlit.pt")), map_location="cpu", weights_only=False
        )
        model = checkpoint["cfg"]["model"]
        model = model if isinstance(model, dict) else vars(model)
        weights = {k: v.float().numpy() for k, v in checkpoint["model"].items() if v.dim() > 0}
        dicts = next(self.root.rglob("dict.en.txt")).parent
        return build_spec(
            weights,
            prefix="",
            layers=(model["encoder_layers"], model["decoder_layers"]),
            heads=model["encoder_attention_heads"],
            dim=model["encoder_embed_dim"],
            max_positions=128,  # one word at a time
            projection="decoder.output_projection.weight",
            source_vocabulary=_dictionary(dicts / "dict.en.txt"),
            target_vocabulary=_dictionary(dicts / "dict.te.txt"),  # shared by all languages
        )


def download_and_convert(url: str, out: Path, cache: Path) -> None:
    archive = cache / "indicxlit.zip"
    urllib.request.urlretrieve(url, archive)
    with zipfile.ZipFile(archive) as zf:
        zf.extractall(cache / "indicxlit")
    IndicXlitConverter(cache / "indicxlit").convert(str(out), quantization="int8", force=True)
