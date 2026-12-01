# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["pillow>=10"]
# ///
"""Render two-object scenes for the CLIP attribute-binding demo on the homepage.

Each scene shows two different shapes (cube, sphere, cylinder) in two different
colours, side by side on a light ground, with simple flat shading so that CLIP
sees clean, unambiguous objects. The scene list is written as JSON for
compute_scores.py.

Usage:
    uv run scripts/binding-demo/draw_shapes.py --out public/demo \
        --spec scripts/binding-demo/scenes.json --count 12 --seed 0
"""

from __future__ import annotations

import argparse
import itertools
import json
import logging
import random
from dataclasses import asdict, dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

logger = logging.getLogger(__name__)

CANVAS = 512
COLOURS: dict[str, tuple[int, int, int]] = {
    "red": (204, 42, 42),
    "blue": (38, 86, 204),
    "green": (36, 150, 72),
    "yellow": (232, 192, 36),
}
SHAPES: tuple[str, ...] = ("cube", "sphere", "cylinder")
Point = tuple[float, float]


@dataclass(frozen=True)
class SceneObject:
    """One object in a scene: a shape name and a colour name."""

    shape: str
    colour: str


@dataclass(frozen=True)
class Scene:
    """A rendered scene: two objects, left to right, and the image path under public/."""

    id: str
    image: str
    objects: tuple[SceneObject, SceneObject]


def shade(rgb: tuple[int, int, int], factor: float) -> tuple[int, int, int]:
    """Scale a colour's brightness, clamped to the valid range."""
    return tuple(max(0, min(255, round(channel * factor))) for channel in rgb)  # type: ignore[return-value]


def draw_shadow(image: Image.Image, cx: float, ground_y: float, width: float) -> None:
    """Paint a soft elliptical contact shadow under an object."""
    layer = Image.new("L", image.size, 0)
    ImageDraw.Draw(layer).ellipse(
        (
            cx - width * 0.55,
            ground_y - width * 0.09,
            cx + width * 0.55,
            ground_y + width * 0.09,
        ),
        fill=90,
    )
    layer = layer.filter(ImageFilter.GaussianBlur(10))
    shadow = Image.new("RGB", image.size, (40, 36, 30))
    image.paste(shadow, (0, 0), layer)


def draw_cube(
    draw: ImageDraw.ImageDraw,
    cx: float,
    ground_y: float,
    size: float,
    rgb: tuple[int, int, int],
) -> None:
    """Draw a cube in a simple oblique projection: front, top and right faces."""
    depth = size * 0.35
    left, right = cx - size / 2 - depth / 4, cx + size / 2 - depth / 4
    bottom, top = ground_y, ground_y - size
    front: list[Point] = [(left, top), (right, top), (right, bottom), (left, bottom)]
    top_face: list[Point] = [
        (left, top),
        (left + depth, top - depth * 0.7),
        (right + depth, top - depth * 0.7),
        (right, top),
    ]
    side: list[Point] = [
        (right, top),
        (right + depth, top - depth * 0.7),
        (right + depth, bottom - depth * 0.7),
        (right, bottom),
    ]
    draw.polygon(front, fill=rgb)
    draw.polygon(top_face, fill=shade(rgb, 1.25))
    draw.polygon(side, fill=shade(rgb, 0.7))


def draw_sphere(
    image: Image.Image,
    cx: float,
    ground_y: float,
    size: float,
    rgb: tuple[int, int, int],
) -> None:
    """Draw a sphere with a soft highlight toward the upper left."""
    radius = size / 2
    cy = ground_y - radius
    draw = ImageDraw.Draw(image)
    steps = 40
    for step in range(steps):
        t = step / (steps - 1)
        r = radius * (1 - 0.82 * t)
        offset = radius * 0.35 * t
        colour = shade(rgb, 0.72 + 0.62 * t)
        draw.ellipse(
            (cx - offset - r, cy - offset - r, cx - offset + r, cy - offset + r),
            fill=colour,
        )


def draw_cylinder(
    draw: ImageDraw.ImageDraw,
    cx: float,
    ground_y: float,
    size: float,
    rgb: tuple[int, int, int],
) -> None:
    """Draw an upright cylinder: shaded body, darker base arc and lighter top ellipse."""
    width, height = size * 0.9, size * 1.05
    rx, ry = width / 2, width * 0.16
    top_y = ground_y - height
    bands = 24
    for band in range(bands):
        t = band / (bands - 1)
        x0 = cx - rx + width * band / bands
        x1 = cx - rx + width * (band + 1) / bands
        brightness = 0.7 + 0.5 * (1 - abs(t - 0.35) / 0.65)
        draw.rectangle((x0, top_y, x1 + 1, ground_y), fill=shade(rgb, brightness))
    draw.ellipse(
        (cx - rx, ground_y - ry, cx + rx, ground_y + ry), fill=shade(rgb, 0.75)
    )
    draw.ellipse((cx - rx, top_y - ry, cx + rx, top_y + ry), fill=shade(rgb, 1.3))


def render(scene: Scene, out_path: Path) -> None:
    """Render one scene to a WebP file."""
    image = Image.new("RGB", (CANVAS, CANVAS), (236, 233, 226))
    ground = ImageDraw.Draw(image)
    for row in range(CANVAS // 2, CANVAS):  # a slightly darker floor toward the viewer
        t = (row - CANVAS / 2) / (CANVAS / 2)
        ground.line((0, row, CANVAS, row), fill=shade((228, 224, 214), 1 - 0.08 * t))

    ground_y = CANVAS * 0.7
    for position, obj in zip((0.3, 0.7), scene.objects):
        cx = CANVAS * position
        size = CANVAS * 0.27
        draw_shadow(image, cx, ground_y, size)
        rgb = COLOURS[obj.colour]
        if obj.shape == "cube":
            draw_cube(ImageDraw.Draw(image), cx, ground_y, size, rgb)
        elif obj.shape == "sphere":
            draw_sphere(image, cx, ground_y, size, rgb)
        else:
            draw_cylinder(ImageDraw.Draw(image), cx, ground_y, size, rgb)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    image.save(out_path, "WEBP", quality=88, method=6)


def make_scenes(count: int, seed: int) -> list[Scene]:
    """Choose `count` distinct scenes with two different shapes and two different colours."""
    combos = [
        (SceneObject(s1, c1), SceneObject(s2, c2))
        for s1, s2 in itertools.permutations(SHAPES, 2)
        for c1, c2 in itertools.permutations(COLOURS, 2)
    ]
    rng = random.Random(seed)
    rng.shuffle(combos)
    if count > len(combos):
        raise ValueError(f"--count {count} exceeds the {len(combos)} possible scenes")
    return [
        Scene(
            id=f"scene-{index + 1:02d}",
            image=f"/demo/scene-{index + 1:02d}.webp",
            objects=objects,
        )
        for index, objects in enumerate(combos[:count])
    ]


def main() -> None:
    """Render the scenes and write their spec."""
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("public/demo"),
        help="directory for the WebP images",
    )
    parser.add_argument(
        "--spec",
        type=Path,
        default=Path("scripts/binding-demo/scenes.json"),
        help="scene list (JSON)",
    )
    parser.add_argument("--count", type=int, default=12, help="number of scenes")
    parser.add_argument(
        "--seed", type=int, default=0, help="random seed for scene selection"
    )
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    scenes = make_scenes(args.count, args.seed)
    for scene in scenes:
        render(scene, args.out / Path(scene.image).name)
        left, right = scene.objects
        logger.info(
            "%s: %s %s | %s %s",
            scene.id,
            left.colour,
            left.shape,
            right.colour,
            right.shape,
        )

    args.spec.parent.mkdir(parents=True, exist_ok=True)
    args.spec.write_text(
        json.dumps([asdict(scene) for scene in scenes], indent=2) + "\n"
    )
    logger.info("wrote %d scenes to %s and %s", len(scenes), args.out, args.spec)


if __name__ == "__main__":
    main()
