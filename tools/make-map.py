"""The dot map of North America and Europe.

    python3 tools/make-map.py

Needs Pillow. Reads tools/data/ne_110m_land.geojson (Natural Earth, public domain) and
writes assets/data/atlantic.json: a grid of dots over the North Atlantic, each marked as
North America (n), Europe (e), other land (l) or sea (.), with the two region markers and
the projection, so the page can draw the map and the live line between day and night.
"""
import json
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "data", "ne_110m_land.geojson")
OUT = os.path.join(ROOT, "assets", "data", "atlantic.json")

# The view: from the Pacific coast of North America to the east of Europe.
LON0, LON1, LAT0, LAT1 = -128.0, 42.0, 14.0, 72.0
K = math.cos(math.radians(45))      # equal-area-ish squeeze of longitude at mid latitudes
STEP = 0.86                         # spacing between dots, in projected degrees
PX = 12                             # raster resolution per projected degree

W = (LON1 - LON0) * K
H = LAT1 - LAT0
COLS, ROWS = int(W / STEP), int(H / STEP)


def project(lon, lat):
    return ((lon - LON0) * K * PX, (LAT1 - lat) * PX)


def region(lon, lat):
    if lon < -50 and lat > 7 and not (lon > -75 and lat > 59):     # not Greenland
        return "n"
    if -25 <= lon <= 40 and lat >= 36 and not (lon > 26 and lat < 42.5):   # not Anatolia
        return "e"
    return "l"


land = Image.new("L", (int(W * PX) + 1, int(H * PX) + 1), 0)
draw = ImageDraw.Draw(land)
for f in json.load(open(SRC))["features"]:
    g = f["geometry"]
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for poly in polys:
        for k, ring in enumerate(poly):
            draw.polygon([project(x, y) for x, y in ring], fill=255 if k == 0 else 0)

cells = []
for r in range(ROWS):
    row = ""
    for c in range(COLS):
        x, y = (c + 0.5) * STEP, (r + 0.5) * STEP
        on = land.getpixel((int(x * PX), int(y * PX))) > 0
        lon, lat = LON0 + x / K, LAT1 - y
        row += region(lon, lat) if on else "."
    cells.append(row)


def at(lon, lat):
    return [round((lon - LON0) * K / W, 4), round((LAT1 - lat) / H, 4)]


data = {
    "cols": COLS, "rows": ROWS,
    "view": {"lon0": LON0, "lon1": LON1, "lat0": LAT0, "lat1": LAT1, "k": round(K, 6), "step": STEP},
    "hubs": {"na": at(-97, 41), "eu": at(9, 49)},
    "cells": "".join(cells),
    "source": "Natural Earth 1:110m land (public domain)",
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(data, open(OUT, "w"), separators=(",", ":"))
counts = {k: data["cells"].count(k) for k in "nel."}
print(OUT, COLS, "x", ROWS, counts, os.path.getsize(OUT) // 1024, "KB")
