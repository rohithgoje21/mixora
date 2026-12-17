"""AI4Bharat IndicLID's fastText models, read with fasttext-predict (MIT,
prediction-only fastText build with Linux Arm wheels)."""

import logging
from pathlib import Path

logger = logging.getLogger("engine.indiclid")


def _load(path: Path):
    if not path.exists():
        return None
    try:
        import fasttext

        return fasttext.load_model(str(path))
    except Exception:
        logger.exception("could not load %s", path)
        return None


def load_indiclid(models_dir: Path):
    """(native-script model, romanized model); either may be None."""

    return (
        _load(models_dir / "indiclid-ftn" / "model.bin"),
        _load(models_dir / "indiclid-ftr" / "model.bin"),
    )
