# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["open_clip_torch>=2.24", "torch>=2.2", "numpy>=1.26", "pillow>=10"]
# ///
"""Build the data for the homepage "CLIP sky".

Reads scripts/clip-sky/photos.toml (48 photos with hand-written captions; each either a Lorem
Picsum id, downloaded once, or a local `file`), and embeds photos and captions with OpenAI CLIP
ViT-L/14. It loads open_clip's
"ViT-L-14-quickgelu" config: plain "ViT-L-14" with the OpenAI weights would silently run GELU
instead of the QuickGELU the model was trained with. Each modality's mean is removed (closing
CLIP's "modality gap"), both are projected onto their joint top three principal directions, and
every point is normalised onto the unit sphere.

Writes content/demo/clip-sky.json and 160x160 WebP thumbnails in public/sky/. The JSON's `note`
starts empty: write it by hand (the site build fails until you do); later runs keep it.

Usage (from the repository root):
    uv run scripts/clip-sky/make_sky.py
"""

from __future__ import annotations

import argparse
import json
import logging
import platform
import re
import tempfile
import tomllib
import urllib.request
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import numpy as np
import open_clip
import torch
from PIL import Image, ImageOps

logger = logging.getLogger(__name__)

EXPECTED_PHOTOS = 48
MODEL = "ViT-L-14-quickgelu"
PRETRAINED = "openai"
THUMBNAIL = 160
SOURCE_SIZE = 448
METHOD = "each modality centred; joint PCA to 3-D; normalised onto the unit sphere"


@dataclass(frozen=True)
class PhotoSpec:
    """One photo and its hand-written caption: a Lorem Picsum id, or a local file (your own photo)."""

    key: str
    author: str
    caption: str
    picsum: int | None = None
    file: Path | None = None
    #: The photo's page, linked from the credits (required for Picsum photos).
    url: str | None = None

    @property
    def thumbnail(self) -> str:
        return f"{self.picsum}.webp" if self.picsum is not None else f"{self.key}.webp"


def load_photos(path: Path) -> list[PhotoSpec]:
    """Read and check the photo list."""
    photos: list[PhotoSpec] = []
    for entry in tomllib.loads(path.read_text())["photos"]:
        if ("picsum" in entry) == ("file" in entry):
            raise ValueError(f"{path}: each photo needs exactly one of `picsum` or `file`: {entry}")
        url = entry.get("unsplash") or entry.get("url")
        if "picsum" in entry:
            picsum = int(entry["picsum"])
            if not (url or "").startswith("https://unsplash.com/"):
                raise ValueError(f"{path}: Picsum photo {picsum} needs its Unsplash page URL")
            photos.append(PhotoSpec(f"p{picsum}", entry["author"], entry["caption"], picsum=picsum, url=url))
        else:
            file = Path(entry["file"])
            if not file.exists():
                raise ValueError(f"{path}: photo file {file} not found")
            key = "f-" + re.sub(r"[^a-z0-9]+", "-", file.stem.lower()).strip("-")
            photos.append(PhotoSpec(key, entry["author"], entry["caption"], file=file, url=url))
    keys = [photo.key for photo in photos]
    if len(photos) != EXPECTED_PHOTOS:
        raise ValueError(f"{path}: expected {EXPECTED_PHOTOS} photos, found {len(photos)}")
    if len(set(keys)) != len(keys):
        raise ValueError(f"{path}: two photos share an id or a file name")
    for photo in photos:
        if not (photo.author.strip() and photo.caption.strip()):
            raise ValueError(f"{path}: photo {photo.key} needs an author and a caption")
    return photos


def fetch(photo: PhotoSpec, cache: Path) -> Image.Image:
    """A local file as-is, or a Picsum photo downloaded once (cached); as RGB."""
    if photo.file is not None:
        return ImageOps.exif_transpose(Image.open(photo.file)).convert("RGB")
    target = cache / f"{photo.picsum}.jpg"
    if not target.exists():
        url = f"https://picsum.photos/id/{photo.picsum}/{SOURCE_SIZE}/{SOURCE_SIZE}.jpg"
        request = urllib.request.Request(url, headers={"User-Agent": "clip-sky-builder"})
        with urllib.request.urlopen(request, timeout=60) as response:
            target.write_bytes(response.read())
    return Image.open(target).convert("RGB")


def normalise(x: np.ndarray) -> np.ndarray:
    return x / np.linalg.norm(x, axis=1, keepdims=True)


@torch.no_grad()
def embed(images: list[Image.Image], captions: list[str]) -> tuple[np.ndarray, np.ndarray]:
    """L2-normalised CLIP embeddings of the photos and the captions."""
    model, _, preprocess = open_clip.create_model_and_transforms(MODEL, pretrained=PRETRAINED, device="cpu")
    model.eval()
    tokenizer = open_clip.get_tokenizer(MODEL)
    batches = [torch.stack([preprocess(im) for im in images[i : i + 16]]) for i in range(0, len(images), 16)]
    image_features = torch.cat([model.encode_image(batch) for batch in batches]).numpy()
    text_features = model.encode_text(tokenizer(captions)).numpy()
    return normalise(image_features), normalise(text_features)


def sphere(image: np.ndarray, text: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Centre each modality, project both onto their top three joint directions, normalise."""
    joint = np.concatenate([normalise(image - image.mean(0)), normalise(text - text.mean(0))])
    centred = joint - joint.mean(0)
    _, _, vh = np.linalg.svd(centred, full_matrices=False)
    # SVD signs are arbitrary: flip each axis so its largest-magnitude component is positive
    signs = np.sign(vh[:3].max(axis=1, keepdims=True) + vh[:3].min(axis=1, keepdims=True))
    axes = vh[:3] * np.where(signs == 0, 1, signs)
    points = normalise(centred @ axes.T)
    return points[: len(image)], points[len(image) :]


def stats(image: np.ndarray, text: np.ndarray) -> dict[str, float]:
    """How close pairs land compared with any two stars, and how evenly the stars cover the sphere."""
    pair = np.degrees(np.arccos(np.clip((image * text).sum(1), -1, 1)))
    stars = np.concatenate([image, text])
    cosines = np.clip(stars @ stars.T, -1, 1)[np.triu_indices(len(stars), 1)]
    return {
        "pairAngleMedianDeg": round(float(np.median(pair)), 1),
        "anyTwoStarsMedianDeg": round(float(np.median(np.degrees(np.arccos(cosines)))), 1),
        "clumping": round(float(np.linalg.norm(stars.mean(0))), 3),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--photos", type=Path, default=Path("scripts/clip-sky/photos.toml"))
    parser.add_argument("--out", type=Path, default=Path("content/demo/clip-sky.json"))
    parser.add_argument("--images", type=Path, default=Path("public/sky"))
    parser.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "clip-sky-cache")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    torch.manual_seed(0)

    photos = load_photos(args.photos)
    args.cache.mkdir(parents=True, exist_ok=True)
    images = [fetch(photo, args.cache) for photo in photos]
    image, text = embed(images, [photo.caption for photo in photos])
    matched = (image * text).sum(1)
    logger.info("full-space cosine of matched pairs: median %.3f (min %.3f)", np.median(matched), matched.min())
    image3, text3 = sphere(image, text)
    summary = stats(image3, text3)
    logger.info("on the sphere: %s", summary)

    args.images.mkdir(parents=True, exist_ok=True)
    for photo, im in zip(photos, images):
        ImageOps.fit(im, (THUMBNAIL, THUMBNAIL), method=Image.Resampling.LANCZOS).save(
            args.images / photo.thumbnail, "WEBP", quality=80, method=6
        )

    # Keep a note written earlier; it only needs rewriting if the photos changed a lot.
    note = json.loads(args.out.read_text()).get("note", "") if args.out.exists() else ""
    if note:
        logger.info("kept the existing note in %s; edit it if it no longer fits", args.out)
    sources = ["Lorem Picsum (Unsplash License)"] if any(p.picsum is not None for p in photos) else []
    sources += ["own photos"] if any(p.file is not None for p in photos) else []

    public_root = args.images.parent
    output = {
        "model": MODEL,
        "pretrained": PRETRAINED,
        "created": date.today().isoformat(),
        "env": {
            "python": platform.python_version(),
            "torch": torch.__version__,
            "open_clip": open_clip.__version__,
            "numpy": np.__version__,
            "device": "cpu",
            "source": " and ".join(sources),
        },
        "method": METHOD,
        "stats": summary,
        "pairs": [
            {
                "id": photo.key,
                "caption": photo.caption,
                "photo": "/" + (args.images / photo.thumbnail).relative_to(public_root).as_posix(),
                "credit": {"author": photo.author, **({"url": photo.url} if photo.url else {})},
                "image": [round(float(v), 5) for v in image3[k]],
                "text": [round(float(v), 5) for v in text3[k]],
            }
            for k, photo in enumerate(photos)
        ],
        "note": note,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n")
    logger.info("wrote %d pairs to %s and thumbnails to %s", len(photos), args.out, args.images)


if __name__ == "__main__":
    main()
