"""Soft, seamlessly looping cloud textures for the about section.

    python3 tools/make-clouds.py

Needs numpy and Pillow. Output goes to assets/images/clouds/. The textures are
generated rather than photographed, so they carry no licence and match the page.
Each one tiles horizontally, so a strip of two copies can drift forever.
"""
import os

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "images", "clouds")
os.makedirs(OUT, exist_ok=True)


def fbm(w, h, cells_x, cells_y, octaves, persistence, seed):
    """Fractal noise that repeats exactly across the width."""
    rng = np.random.default_rng(seed)
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        nx = cells_x * 2 ** o
        ny = max(2, int(cells_y * 2 ** o))
        grid = rng.random((ny + 1, nx), dtype=np.float32)
        tiled = np.concatenate([grid] * 3, axis=1)
        img = Image.fromarray((tiled * 255).astype(np.uint8)).resize((w * 3, h), Image.BICUBIC)
        total += np.asarray(img, np.float32)[:, w:2 * w] / 255.0 * amp
        norm += amp
        amp *= persistence
    return total / norm


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def cloud(name, w, h, cells_x, cells_y, seed, threshold, softness, tone, strength, band=0.30):
    d = fbm(w, h, cells_x, cells_y, 6, 0.56, seed)
    # Wider bands than tall: clouds lie along the horizon.
    y = (np.arange(h, dtype=np.float32) / (h - 1))[:, None]
    envelope = np.exp(-(((y - 0.5) / band) ** 2))
    alpha = smooth((d - threshold) / softness) * envelope ** 0.9 * strength
    rgba = np.dstack([np.full((h, w), c, np.uint8) for c in tone] + [(alpha * 255).astype(np.uint8)])
    path = os.path.join(OUT, name)
    Image.fromarray(rgba, "RGBA").save(path, "WEBP", quality=78, alpha_quality=82, method=6)
    print(name, f"{os.path.getsize(path) // 1024} KB")


# White banks that move over the mountain.
cloud("bank-far.webp", 2400, 520, 5, 3, seed=11, threshold=0.47, softness=0.22, tone=(255, 255, 255), strength=0.85)
cloud("bank-near.webp", 2400, 640, 3, 3, seed=29, threshold=0.44, softness=0.26, tone=(255, 255, 255), strength=1.0, band=0.34)
# Pale cool wisps that move across the white sky behind the statement.
cloud("sky.webp", 2400, 520, 4, 3, seed=47, threshold=0.50, softness=0.20, tone=(190, 201, 216), strength=0.55, band=0.26)
