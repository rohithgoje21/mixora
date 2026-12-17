"""Image clean-up before OCR, all in memory: EXIF rotation, grayscale,
size normalisation and a local contrast boost (CLAHE). OpenCV is imported
lazily so it only costs memory once a photo is actually translated."""

from io import BytesIO

from PIL import Image, ImageOps

from app.errors import UserFacingError

# Refuse "decompression bombs" (a small file that expands to a huge image).
Image.MAX_IMAGE_PIXELS = 40_000_000

_UPSCALE_BELOW = 1200  # px on the longest side
_DOWNSCALE_ABOVE = 2400


def load_image(data: bytes) -> Image.Image:
    try:
        image = Image.open(BytesIO(data))
        image.load()
    except Image.DecompressionBombError:
        raise UserFacingError(413, "That photo is too large. Please use a smaller one.")
    except Exception:
        raise UserFacingError(415, "We couldn't open that photo. Please use a JPEG or PNG image.")
    # Phones store the camera's rotation in EXIF instead of rotating pixels.
    return ImageOps.exif_transpose(image)


def prepare_for_ocr(image: Image.Image) -> Image.Image:
    import cv2
    import numpy as np

    gray = np.array(image.convert("L"))
    longest = max(gray.shape)
    if longest < _UPSCALE_BELOW:
        scale = min(3.0, 1600 / longest)
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    elif longest > _DOWNSCALE_ABOVE:
        scale = _DOWNSCALE_ABOVE / longest
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    return Image.fromarray(clahe.apply(gray))
