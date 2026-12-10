"""Soft, seamlessly looping cloud textures and the pale mountain for the about section.

    python3 tools/make-clouds.py

Needs numpy and Pillow. Output goes to assets/images/clouds/ and assets/images/photos/.
The clouds are generated rather than photographed, so they carry no licence and match the
page. Each texture repeats exactly across its width, so a strip of two copies can drift
forever, and fades to nothing at its top and bottom so its edges never show.
"""
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "assets", "images", "clouds")
PHOTOS = os.path.join(HERE, "assets", "images", "photos")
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


def save(name, grey, alpha):
    g = np.clip(grey, 0, 255).astype(np.uint8)
    a = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(np.dstack([g, g, g, a]), "RGBA").save(os.path.join(OUT, name), "WEBP", quality=80, alpha_quality=85, method=6)
    print(name, f"{os.path.getsize(os.path.join(OUT, name)) // 1024} KB")


def edges(y, top, bottom):
    """1 in the middle, easing to exactly 0 at the top and bottom rows."""
    return smooth(y / top) * smooth((1 - y) / bottom)


def bank(name, w, h, cells, seed, rise, threshold, softness, strength, shade, foot=0.10):
    """Cloud that billows up from the bottom: dense below, broken and soft along the top."""
    d = fbm(w, h, cells, 3, 6, 0.55, seed)
    y = (np.arange(h, dtype=np.float32) / (h - 1))[:, None]
    body = d + (y - rise) * 1.35
    alpha = smooth((body - threshold) / softness) * edges(y, 0.18, foot) * strength
    # Light from above: the undersides of each billow are a little grey, the tops white.
    under = np.roll(d, -max(2, h // 40), axis=0)
    shadow = smooth((d - under) * 6 + 0.5) * shade
    save(name, 255 - shadow * 255, alpha)


def wisps(name, w, h, cells, seed, threshold, softness, tone, strength):
    """Thin streaks of cloud for a white sky."""
    d = fbm(w, h, cells, 2, 6, 0.6, seed)
    y = (np.arange(h, dtype=np.float32) / (h - 1))[:, None]
    alpha = smooth((d - threshold) / softness) * edges(y, 0.35, 0.35) * strength
    save(name, np.full((h, w), tone, np.float32), alpha)


# White banks that pass through the mountain: one farther and thinner, one close and full.
bank("bank-far.webp", 2400, 560, 4, seed=11, rise=0.62, threshold=0.42, softness=0.30, strength=0.82, shade=0.07, foot=0.45)
bank("bank-near.webp", 2400, 720, 3, seed=29, rise=0.55, threshold=0.36, softness=0.34, strength=1.0, shade=0.09)
# Faint grey streaks that drift across the white sky behind the statement.
wisps("sky.webp", 2400, 520, 4, seed=47, threshold=0.50, softness=0.24, tone=200, strength=0.42)


def pale(src, dst, lift=0.42, grain=7.0, seed=3):
    """The mountain lifted towards white with a fine grain, so it sits in the page like a print."""
    im = np.asarray(Image.open(os.path.join(PHOTOS, src)).convert("L"), np.float32)
    rng = np.random.default_rng(seed)
    out = 255 - (255 - im) * (1 - lift) + rng.normal(0, grain, im.shape)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "L").save(os.path.join(PHOTOS, dst), "WEBP", quality=80, method=6)
    print(dst, f"{os.path.getsize(os.path.join(PHOTOS, dst)) // 1024} KB")


pale("mist-1920.webp", "mist-pale-1920.webp")
pale("mist-1100.webp", "mist-pale-1100.webp", grain=5.0)
