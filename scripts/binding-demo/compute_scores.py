# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["open_clip_torch>=2.24", "torch>=2.2", "pillow>=10"]
# ///
"""Score the correct caption against the colour-swapped caption with CLIP.

For each scene from draw_shapes.py, CLIP compares the image with two captions:
"a red cube and a blue sphere" (correct) and "a blue cube and a red sphere"
(colours swapped). The output feeds the binding demo on the homepage.

`examples` holds the scenes at the minimum, median and maximum preference for the
correct caption (an honest spread, not the worst cases), and `summary` covers all
scenes. `note` is left empty on purpose: write the copy by hand to match the
numbers (the site build fails until it is filled in).

Usage:
    uv run scripts/binding-demo/compute_scores.py --scenes scripts/binding-demo/scenes.json \
        --out content/demo/binding.json --model ViT-L-14 --pretrained openai --margin 0.10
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
from PIL import Image

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ScoredScene:
    """CLIP scores for one scene: cosine similarities and two-way softmax for both captions."""

    scene: dict
    correct: str
    swapped: str
    cosine: tuple[float, float]
    prob: tuple[float, float]


def set_seed(seed: int) -> None:
    """Fix random seeds (inference is deterministic on CPU; this guards any sampling)."""
    random.seed(seed)
    torch.manual_seed(seed)


def captions_for(scene: dict) -> tuple[str, str]:
    """Return the correct caption and the caption with the two colours swapped."""
    (first, second) = scene["objects"]
    correct = f"a {first['colour']} {first['shape']} and a {second['colour']} {second['shape']}"
    swapped = f"a {second['colour']} {first['shape']} and a {first['colour']} {second['shape']}"
    return correct, swapped


@torch.no_grad()
def score_scene(
    model: torch.nn.Module,
    preprocess,
    tokenizer,
    image_path: Path,
    texts: tuple[str, str],
) -> tuple[tuple[float, float], tuple[float, float]]:
    """Cosine similarity and CLIP's two-way softmax (with its learned temperature) for both captions."""
    image = preprocess(Image.open(image_path).convert("RGB")).unsqueeze(0)
    image_features = model.encode_image(image)
    text_features = model.encode_text(tokenizer(list(texts)))
    image_features = image_features / image_features.norm(dim=-1, keepdim=True)
    text_features = text_features / text_features.norm(dim=-1, keepdim=True)
    cosine = (image_features @ text_features.T).squeeze(0)
    prob = (model.logit_scale.exp() * cosine).softmax(dim=-1)
    return (float(cosine[0]), float(cosine[1])), (float(prob[0]), float(prob[1]))


def to_example(scored: ScoredScene) -> dict:
    """Shape one scored scene for content/demo/binding.json."""
    (first, second) = scored.scene["objects"]
    return {
        "id": scored.scene["id"],
        "image": scored.scene["image"],
        "alt": f"A {first['colour']} {first['shape']} next to a {second['colour']} {second['shape']}",
        "captions": [
            {
                "text": scored.correct,
                "correct": True,
                "cosine": round(scored.cosine[0], 4),
                "prob": round(scored.prob[0], 4),
            },
            {
                "text": scored.swapped,
                "correct": False,
                "cosine": round(scored.cosine[1], 4),
                "prob": round(scored.prob[1], 4),
            },
        ],
    }


def main() -> None:
    """Score every scene and write the demo data."""
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--scenes", type=Path, default=Path("scripts/binding-demo/scenes.json")
    )
    parser.add_argument(
        "--public",
        type=Path,
        default=Path("public"),
        help="directory the image paths are relative to",
    )
    parser.add_argument("--out", type=Path, default=Path("content/demo/binding.json"))
    parser.add_argument("--model", default="ViT-L-14")
    parser.add_argument("--pretrained", default="openai")
    parser.add_argument(
        "--margin",
        type=float,
        default=0.10,
        help="'close' means p(correct) < 0.5 + margin",
    )
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    set_seed(args.seed)
    torch.set_num_threads(max(1, torch.get_num_threads()))
    model, _, preprocess = open_clip.create_model_and_transforms(
        args.model, pretrained=args.pretrained, device="cpu"
    )
    model.eval()
    tokenizer = open_clip.get_tokenizer(args.model)

    scenes = json.loads(args.scenes.read_text())
    scored: list[ScoredScene] = []
    for scene in scenes:
        texts = captions_for(scene)
        cosine, prob = score_scene(
            model,
            preprocess,
            tokenizer,
            args.public / scene["image"].lstrip("/"),
            texts,
        )
        scored.append(
            ScoredScene(
                scene=scene,
                correct=texts[0],
                swapped=texts[1],
                cosine=cosine,
                prob=prob,
            )
        )
        logger.info(
            "%s  p(correct)=%.3f  cos=%.4f/%.4f  | %s  vs  %s",
            scene["id"],
            prob[0],
            *cosine,
            *texts,
        )

    by_preference = sorted(scored, key=lambda item: item.prob[0])
    picks = [
        by_preference[0],
        by_preference[len(by_preference) // 2],
        by_preference[-1],
    ]
    close_or_wrong = sum(item.prob[0] < 0.5 + args.margin for item in scored)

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
        },
        "summary": {
            "scenes": len(scored),
            "closeOrWrong": close_or_wrong,
            "margin": args.margin,
            "minProb": round(by_preference[0].prob[0], 4),
            "maxProb": round(by_preference[-1].prob[0], 4),
        },
        "note": "",
        "examples": [to_example(item) for item in picks],
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(output, indent=2) + "\n")
    logger.info(
        "p(correct) range %.3f-%.3f; %d of %d scenes below %.2f; wrote %s",
        output["summary"]["minProb"],
        output["summary"]["maxProb"],
        close_or_wrong,
        len(scored),
        0.5 + args.margin,
        args.out,
    )


if __name__ == "__main__":
    main()
