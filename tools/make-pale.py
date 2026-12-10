"""The pale print of the mountain used in the opening.

    python3 tools/make-pale.py

Needs numpy and Pillow. Lifts the photograph towards white and gives it a fine grain, so it
sits in the page like a print rather than a screen photograph. Output goes next to it in
assets/images/photos/ as mist-pale-<w>.webp.
"""
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(HERE, "assets", "images", "photos")


def pale(src, dst, lift=0.42, grain=7.0, seed=3):
    """The mountain lifted towards white with a fine grain, so it sits in the page like a print."""
    im = np.asarray(Image.open(os.path.join(PHOTOS, src)).convert("L"), np.float32)
    rng = np.random.default_rng(seed)
    out = 255 - (255 - im) * (1 - lift) + rng.normal(0, grain, im.shape)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "L").save(os.path.join(PHOTOS, dst), "WEBP", quality=80, method=6)
    print(dst, f"{os.path.getsize(os.path.join(PHOTOS, dst)) // 1024} KB")


pale("mist-1920.webp", "mist-pale-1920.webp")
pale("mist-1100.webp", "mist-pale-1100.webp", grain=5.0)
