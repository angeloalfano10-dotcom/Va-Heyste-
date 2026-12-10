"""The high-key print of the summit used in the opening.

    python3 tools/make-pale.py

Needs numpy and Pillow. Lifts the photograph towards white and gives it a fine grain, so it
sits in the page like a print rather than a screen photograph. Output goes next to it in
assets/images/photos/ as peak-pale-<w>.webp.
"""
import os

import numpy as np
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(HERE, "assets", "images", "photos")


def pale(src, dst, width, lift=0.42, gamma=1.3, grain=4.5, mirror=True, seed=3):
    """The summit, mirrored so it stands to the right of the headline, lifted towards white
    with the mid-tones kept, and given a fine grain so it sits in the page like a print."""
    img = Image.open(os.path.join(PHOTOS, src)).convert("L")
    if mirror:
        img = ImageOps.mirror(img)
    img = img.resize((width, round(width * img.height / img.width)), Image.LANCZOS)
    a = np.asarray(img, np.float32) / 255.0
    a = np.power(1 - (1 - a) * (1 - lift), gamma)
    rng = np.random.default_rng(seed)
    out = a * 255 + rng.normal(0, grain, a.shape)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "L").save(os.path.join(PHOTOS, dst), "WEBP", quality=82, method=6)
    print(dst, f"{os.path.getsize(os.path.join(PHOTOS, dst)) // 1024} KB")


pale("peak-1920.webp", "peak-pale-1920.webp", 1920)
# Phones at 3x (most iPhones want about 1200 px) take this one: half the bytes of the 1920.
pale("peak-1920.webp", "peak-pale-1500.webp", 1500, grain=4.0)
pale("peak-1920.webp", "peak-pale-1100.webp", 1100, grain=3.5)
