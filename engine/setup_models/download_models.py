"""One-off setup: download every model in the manifest and convert it to
CTranslate2 int8 under MODELS_DIR (a Docker volume). Safe to re-run: a
model whose folder is already complete is skipped, so later runs only
fetch what is new or failed.

    python -m setup_models.download_models

Env: MODELS_DIR (default /models), HF_TOKEN (needed for the gated
AI4Bharat repos unless IT2_*_REPO points at a mirror), ENABLE_INDIC_INDIC,
ENABLE_INDICLID, ENABLE_INDICXLIT."""

import json
import logging
import os
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from engine_app.manifest import ModelSpec, all_models

logging.basicConfig(level=logging.INFO, format="%(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)  # one line per HTTP request otherwise
logger = logging.getLogger("setup")

_MARKER = "mixora-model.json"


def _done(folder: Path) -> bool:
    return (folder / _MARKER).exists()


def _mark(folder: Path, spec: ModelSpec) -> None:
    info = {"repo": spec.repo, "licence": spec.licence, "family": spec.family}
    (folder / _MARKER).write_text(json.dumps(info, indent=2), encoding="utf-8")


def _token() -> str | None:
    return os.environ.get("HF_TOKEN") or None


def _snapshot(spec: ModelSpec, patterns: list[str], cache: Path) -> Path:
    from huggingface_hub import snapshot_download

    return Path(
        snapshot_download(
            spec.repo,
            revision=spec.revision,
            allow_patterns=patterns,
            cache_dir=str(cache),
            token=_token(),
        )
    )


def _weights_pattern(spec: ModelSpec) -> str:
    """model.safetensors when the repo has it, else pytorch_model.bin."""

    from huggingface_hub import list_repo_files

    files = list_repo_files(spec.repo, revision=spec.revision, token=_token())
    return "model.safetensors" if "model.safetensors" in files else "pytorch_model.bin"


def _as_safetensors(local: Path, cache: Path) -> Path:
    """A copy of the snapshot with pytorch_model.bin re-saved as safetensors.

    Several Opus-MT repos store their weights in PyTorch's pre-1.6 pickle
    format, which current PyTorch and transformers refuse to load safely.
    We load it once here, only for the official Helsinki-NLP repos at a
    pinned commit (see manifest.py), inside the throwaway setup container."""

    import torch
    from safetensors.torch import save_file

    copy = cache / "safetensors-copy"
    shutil.copytree(local, copy, dirs_exist_ok=True)  # follows the cache's symlinks
    weights = copy / "pytorch_model.bin"
    state = torch.load(weights, map_location="cpu", weights_only=False)
    # Tied embeddings share memory; safetensors wants separate tensors.
    save_file(
        {name: tensor.contiguous().clone() for name, tensor in state.items()},
        str(copy / "model.safetensors"),
        metadata={"format": "pt"},
    )
    weights.unlink()
    return copy


def _indictrans2(spec: ModelSpec, out: Path, cache: Path) -> None:
    from setup_models.convert_indictrans import convert

    patterns = ["*.json", "model.SRC", "model.TGT", "LICENSE", _weights_pattern(spec)]
    convert(_snapshot(spec, patterns, cache), out)


def _opus(spec: ModelSpec, out: Path, cache: Path) -> None:
    from ctranslate2.converters import TransformersConverter

    patterns = ["*.json", "*.spm", "LICENSE", "README.md", _weights_pattern(spec)]
    local = _snapshot(spec, patterns, cache)
    if not (local / "model.safetensors").exists():
        if not spec.repo.startswith("Helsinki-NLP/") or not spec.revision:
            raise RuntimeError(f"{spec.repo} has no safetensors weights and is not a pinned Opus-MT repo")
        local = _as_safetensors(local, cache)
    TransformersConverter(str(local), copy_files=["source.spm", "target.spm", "README.md"]).convert(
        str(out), quantization="int8", force=True
    )


def _indiclid(spec: ModelSpec, out: Path, cache: Path) -> None:
    archive = cache / Path(spec.repo).name
    logger.info("  downloading %s", spec.repo)
    urllib.request.urlretrieve(spec.repo, archive)
    out.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as zf:
        for member in zf.namelist():
            if member.endswith(".bin"):
                with zf.open(member) as src, open(out / "model.bin", "wb") as dst:
                    shutil.copyfileobj(src, dst)
                return
    raise RuntimeError(f"no .bin model inside {spec.repo}")


def _indicxlit(spec: ModelSpec, out: Path, cache: Path) -> None:
    from setup_models.convert_indicxlit import download_and_convert

    download_and_convert(spec.repo, out, cache)


_HANDLERS = {"indictrans2": _indictrans2, "opus": _opus, "indiclid": _indiclid, "indicxlit": _indicxlit}


def main() -> int:
    models_dir = Path(os.environ.get("MODELS_DIR", "/models"))
    models_dir.mkdir(parents=True, exist_ok=True)
    failed_required, failed_optional = [], []

    for spec in all_models():
        out = models_dir / spec.name
        if _done(out):
            logger.info("[skip] %s (already installed)", spec.name)
            continue
        logger.info("[get ] %s from %s (%s)", spec.name, spec.repo, spec.licence)
        with tempfile.TemporaryDirectory(dir=models_dir, prefix=".download-") as tmp:
            try:
                shutil.rmtree(out, ignore_errors=True)
                _HANDLERS[spec.family](spec, out, Path(tmp))
                _mark(out, spec)
                logger.info("[ok  ] %s", spec.name)
            except Exception as exc:  # keep going; report at the end
                shutil.rmtree(out, ignore_errors=True)
                logger.error("[fail] %s: %s: %s", spec.name, type(exc).__name__, exc)
                (failed_optional if spec.optional else failed_required).append(spec.name)

    if failed_optional:
        logger.warning("optional models not installed: %s", ", ".join(failed_optional))
    if failed_required:
        logger.error(
            "required models failed: %s. For the ai4bharat/* repos, accept the licence on "
            "each model page on huggingface.co and set HF_TOKEN in .env.",
            ", ".join(failed_required),
        )
        return 1
    logger.info("all models ready in %s", models_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
