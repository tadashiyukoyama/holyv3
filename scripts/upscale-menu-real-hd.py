from __future__ import annotations

import shutil
import urllib.request
from pathlib import Path

try:
    import cv2  # type: ignore
    import numpy as np  # type: ignore
except Exception as exc:  # pragma: no cover - fallback path
    cv2 = None
    np = None
    _opencv_import_error = exc
else:
    _opencv_import_error = None

from PIL import Image, ImageEnhance, ImageFilter


SOURCE_ROOT = Path("site/client/public/menu-real")
TARGET_ROOT = Path("site/client/public/menu-real-hd")
CACHE_MODEL = Path(".cache/sr-models/EDSR_x4.pb")
LOCAL_MODEL = Path("EDSR_x4.pb")
MODEL_URL = "https://raw.githubusercontent.com/Saafke/EDSR_Tensorflow/master/models/EDSR_x4.pb"
MODEL_KIND = "edsr"
MODEL_SCALE = 4


def ensure_model() -> Path:
    if LOCAL_MODEL.exists() and LOCAL_MODEL.stat().st_size > 0:
        return LOCAL_MODEL

    if CACHE_MODEL.exists() and CACHE_MODEL.stat().st_size > 0:
        shutil.copy2(CACHE_MODEL, LOCAL_MODEL)
        return LOCAL_MODEL

    CACHE_MODEL.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(MODEL_URL) as response, CACHE_MODEL.open("wb") as target:
        shutil.copyfileobj(response, target)
    shutil.copy2(CACHE_MODEL, LOCAL_MODEL)
    return LOCAL_MODEL


def upscale_with_pillow(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as image:
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGB")
        width, height = image.size
        resized = image.resize((width * 4, height * 4), Image.Resampling.LANCZOS)
        resized = resized.filter(ImageFilter.UnsharpMask(radius=1.1, percent=170, threshold=2))
        resized = ImageEnhance.Sharpness(resized).enhance(1.12)
        resized = ImageEnhance.Contrast(resized).enhance(1.04)
        suffix = source.suffix.lower()
        if suffix in {".jpg", ".jpeg"}:
            if resized.mode != "RGB":
                resized = resized.convert("RGB")
            resized.save(target, format="JPEG", quality=95, optimize=True, progressive=True, subsampling=0)
        elif suffix == ".png":
            resized.save(target, format="PNG", optimize=True)
        elif suffix == ".webp":
            resized.save(target, format="WEBP", quality=95, method=6)
        else:
            resized.save(target)


def upscale_with_opencv(source: Path, target: Path, model_path: Path) -> None:
    assert cv2 is not None  # for type checkers
    target.parent.mkdir(parents=True, exist_ok=True)

    sr = cv2.dnn_superres.DnnSuperResImpl_create()
    sr.readModel(str(model_path).replace("\\", "/"))
    sr.setModel(MODEL_KIND, MODEL_SCALE)

    image = cv2.imread(str(source), cv2.IMREAD_UNCHANGED)
    if image is None:
        raise RuntimeError(f"Could not read image: {source}")

    alpha = None
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    elif image.shape[2] == 4:
        alpha = image[:, :, 3]
        image = image[:, :, :3]

    result = sr.upsample(image)

    if alpha is not None:
        # Keep transparency aligned with the upscaled image.
        alpha = cv2.resize(alpha, (result.shape[1], result.shape[0]), interpolation=cv2.INTER_CUBIC)
        result = cv2.merge([result[:, :, 0], result[:, :, 1], result[:, :, 2], alpha])

    if result.ndim == 3:
        channels = result[:, :, :3] if result.shape[2] == 4 else result
        blur = cv2.GaussianBlur(channels, (0, 0), 0.9)
        sharpened = cv2.addWeighted(channels, 1.18, blur, -0.18, 0)
        sharpened = cv2.convertScaleAbs(sharpened)
        if result.shape[2] == 4:
            result = cv2.merge([sharpened[:, :, 0], sharpened[:, :, 1], sharpened[:, :, 2], result[:, :, 3]])
        else:
            result = sharpened

    suffix = source.suffix.lower()
    if suffix in {".jpg", ".jpeg"}:
        if result.ndim == 3 and result.shape[2] == 4:
            result = cv2.cvtColor(result, cv2.COLOR_BGRA2BGR)
        cv2.imwrite(
            str(target),
            result,
            [cv2.IMWRITE_JPEG_QUALITY, 96, cv2.IMWRITE_JPEG_PROGRESSIVE, 1],
        )
    elif suffix == ".png":
        cv2.imwrite(str(target), result, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    elif suffix == ".webp":
        cv2.imwrite(str(target), result, [cv2.IMWRITE_WEBP_QUALITY, 95])
    else:
        cv2.imwrite(str(target), result)


def upscale_image(source: Path, target: Path, model_path: Path | None) -> None:
    if cv2 is None or model_path is None:
        upscale_with_pillow(source, target)
        return
    upscale_with_opencv(source, target, model_path)


def main() -> None:
    if not SOURCE_ROOT.exists():
        raise SystemExit(f"Source root not found: {SOURCE_ROOT}")

    model_path = None
    if cv2 is not None:
        model_path = ensure_model()

    count = 0
    for source in SOURCE_ROOT.rglob("*"):
        if not source.is_file():
            continue
        if "scs-pages" in source.parts:
            continue
        relative = source.relative_to(SOURCE_ROOT)
        target = TARGET_ROOT / relative
        upscale_image(source, target, model_path)
        count += 1

    print(f"Upscaled {count} menu assets from {SOURCE_ROOT} to {TARGET_ROOT}.")


if __name__ == "__main__":
    main()
