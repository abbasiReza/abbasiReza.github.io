# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["open_clip_torch>=2.24", "torch>=2.2", "pillow>=10"]
# ///
"""Build the data for the homepage "Train a tiny CLIP" playground.

Renders eight single-object images (four colours x three shapes, each colour twice), encodes
them and their captions with frozen OpenAI CLIP ViT-L/14, and reduces each modality with its
own PCA to a few whitened dimensions. Separate PCAs put images and texts in unrelated
coordinate systems, so the playground's two small heads have to learn the alignment with
CLIP's contrastive loss, just as CLIP's two encoders do.

`note` is left empty on purpose: write the copy by hand (the site build fails until you do).

Usage:
    uv run scripts/clip-playground/make_data.py --out-images public/demo/clip \
        --out content/demo/clip-playground.json --dim 7 --seed 0
"""

from __future__ import annotations

import argparse
import json
import logging
import platform
import random
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import open_clip
import torch
from PIL import Image, ImageDraw, ImageFilter

logger = logging.getLogger(__name__)

SIZE = 160
SCALE = 2  # draw at 2x, then downsample for smooth edges
COLOURS: dict[str, tuple[int, int, int]] = {
    "red": (204, 42, 42),
    "blue": (38, 86, 204),
    "green": (36, 150, 72),
    "yellow": (232, 192, 36),
}
OBJECTS: tuple[tuple[str, str], ...] = (
    ("red", "cube"),
    ("blue", "sphere"),
    ("green", "cylinder"),
    ("yellow", "cube"),
    ("red", "sphere"),
    ("blue", "cylinder"),
    ("green", "cube"),
    ("yellow", "sphere"),
)


@dataclass(frozen=True)
class PairSpec:
    """One object to render and caption."""

    colour: str
    shape: str

    @property
    def id(self) -> str:
        return f"{self.colour}-{self.shape}"

    @property
    def caption(self) -> str:
        return f"a {self.colour} {self.shape}"


def set_seed(seed: int) -> None:
    """Fix random seeds (inference is deterministic on CPU; this guards any sampling)."""
    random.seed(seed)
    torch.manual_seed(seed)


def shade(rgb: tuple[int, int, int], factor: float) -> tuple[int, int, int]:
    """Scale a colour's brightness, clamped to the valid range."""
    return tuple(max(0, min(255, round(c * factor))) for c in rgb)  # type: ignore[return-value]


def draw_object(spec: PairSpec) -> Image.Image:
    """Draw one flat-shaded object, centred on a light ground, with a soft shadow."""
    side = SIZE * SCALE
    image = Image.new("RGB", (side, side), (236, 233, 226))
    ground = ImageDraw.Draw(image)
    for row in range(side // 2, side):
        t = (row - side / 2) / (side / 2)
        ground.line((0, row, side, row), fill=shade((228, 224, 214), 1 - 0.08 * t))

    cx, ground_y, size = side * 0.5, side * 0.74, side * 0.46
    rgb = COLOURS[spec.colour]

    shadow = Image.new("L", image.size, 0)
    ImageDraw.Draw(shadow).ellipse(
        (
            cx - size * 0.55,
            ground_y - size * 0.09,
            cx + size * 0.55,
            ground_y + size * 0.09,
        ),
        fill=90,
    )
    image.paste(
        Image.new("RGB", image.size, (40, 36, 30)),
        (0, 0),
        shadow.filter(ImageFilter.GaussianBlur(8 * SCALE)),
    )

    draw = ImageDraw.Draw(image)
    if spec.shape == "cube":
        depth = size * 0.35
        left, right = cx - size / 2 - depth / 4, cx + size / 2 - depth / 4
        top, bottom = ground_y - size, ground_y
        draw.polygon(
            [(left, top), (right, top), (right, bottom), (left, bottom)], fill=rgb
        )
        draw.polygon(
            [
                (left, top),
                (left + depth, top - depth * 0.7),
                (right + depth, top - depth * 0.7),
                (right, top),
            ],
            fill=shade(rgb, 1.25),
        )
        draw.polygon(
            [
                (right, top),
                (right + depth, top - depth * 0.7),
                (right + depth, bottom - depth * 0.7),
                (right, bottom),
            ],
            fill=shade(rgb, 0.7),
        )
    elif spec.shape == "sphere":
        radius = size / 2
        cy = ground_y - radius
        for step in range(40):
            t = step / 39
            r = radius * (1 - 0.82 * t)
            offset = radius * 0.35 * t
            draw.ellipse(
                (cx - offset - r, cy - offset - r, cx - offset + r, cy - offset + r),
                fill=shade(rgb, 0.72 + 0.62 * t),
            )
    else:  # cylinder
        width, height = size * 0.9, size * 1.05
        rx, ry = width / 2, width * 0.16
        top_y = ground_y - height
        for band in range(24):
            t = band / 23
            x0 = cx - rx + width * band / 24
            x1 = cx - rx + width * (band + 1) / 24
            draw.rectangle(
                (x0, top_y, x1 + 1, ground_y),
                fill=shade(rgb, 0.7 + 0.5 * (1 - abs(t - 0.35) / 0.65)),
            )
        draw.ellipse(
            (cx - rx, ground_y - ry, cx + rx, ground_y + ry), fill=shade(rgb, 0.75)
        )
        draw.ellipse((cx - rx, top_y - ry, cx + rx, top_y + ry), fill=shade(rgb, 1.3))

    return image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)


def pca_whiten(features: torch.Tensor, dim: int) -> torch.Tensor:
    """Project rows onto their top `dim` principal components and scale each to unit variance."""
    centred = features - features.mean(dim=0, keepdim=True)
    _, _, vh = torch.linalg.svd(centred, full_matrices=False)
    projected = centred @ vh[:dim].T
    return projected / projected.std(dim=0, unbiased=False).clamp_min(1e-8)


@torch.no_grad()
def encode(
    model: torch.nn.Module,
    preprocess,
    tokenizer,
    images: list[Image.Image],
    texts: list[str],
) -> tuple[torch.Tensor, torch.Tensor]:
    """L2-normalised CLIP image and text embeddings."""
    image_batch = torch.stack([preprocess(image) for image in images])
    image_features = model.encode_image(image_batch)
    text_features = model.encode_text(tokenizer(texts))
    return (
        image_features / image_features.norm(dim=-1, keepdim=True),
        text_features / text_features.norm(dim=-1, keepdim=True),
    )


def hex_colour(rgb: tuple[int, int, int]) -> str:
    """#rrggbb for a colour tuple."""
    return "#" + "".join(f"{channel:02x}" for channel in rgb)


def main() -> None:
    """Render, encode, reduce and write the playground data."""
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--out-images", type=Path, default=Path("public/demo/clip"))
    parser.add_argument(
        "--out", type=Path, default=Path("content/demo/clip-playground.json")
    )
    parser.add_argument(
        "--dim", type=int, default=7, help="features kept per modality after PCA"
    )
    parser.add_argument("--model", default="ViT-L-14")
    parser.add_argument("--pretrained", default="openai")
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    if args.dim >= len(OBJECTS):
        raise ValueError(
            f"--dim must be below the number of pairs ({len(OBJECTS)}) for a full-rank PCA"
        )
    set_seed(args.seed)

    specs = [PairSpec(colour, shape) for colour, shape in OBJECTS]
    images = [draw_object(spec) for spec in specs]
    args.out_images.mkdir(parents=True, exist_ok=True)
    for spec, image in zip(specs, images):
        image.save(args.out_images / f"{spec.id}.webp", "WEBP", quality=88, method=6)

    model, _, preprocess = open_clip.create_model_and_transforms(
        args.model, pretrained=args.pretrained, device="cpu"
    )
    model.eval()
    tokenizer = open_clip.get_tokenizer(args.model)
    image_features, text_features = encode(
        model, preprocess, tokenizer, images, [spec.caption for spec in specs]
    )

    matched = (image_features * text_features).sum(dim=-1)
    logger.info(
        "full-space cosine of matched pairs: %s",
        ", ".join(f"{value:.3f}" for value in matched.tolist()),
    )

    image_reduced = pca_whiten(image_features, args.dim)
    text_reduced = pca_whiten(text_features, args.dim)

    public_root = args.out_images
    while public_root.name != "public" and public_root.parent != public_root:
        public_root = public_root.parent
    output = {
        "model": args.model,
        "pretrained": args.pretrained,
        "created": date.today().isoformat(),
        "env": {
            "python": platform.python_version(),
            "torch": torch.__version__,
            "open_clip": open_clip.__version__,
            "device": "cpu",
            "seed": str(args.seed),
            "reduction": f"separate PCA per modality, top {args.dim} components, whitened",
        },
        "featureDim": args.dim,
        "pairs": [
            {
                "id": spec.id,
                "image": "/"
                + (args.out_images / f"{spec.id}.webp")
                .relative_to(public_root)
                .as_posix(),
                "caption": spec.caption,
                "colour": hex_colour(COLOURS[spec.colour]),
                "imageFeatures": [
                    round(value, 4) for value in image_reduced[index].tolist()
                ],
                "textFeatures": [
                    round(value, 4) for value in text_reduced[index].tolist()
                ],
            }
            for index, spec in enumerate(specs)
        ],
        "note": "",
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(output, indent=2) + "\n")
    logger.info(
        "wrote %d pairs (%d-D features) to %s and images to %s",
        len(specs),
        args.dim,
        args.out,
        args.out_images,
    )


if __name__ == "__main__":
    main()
