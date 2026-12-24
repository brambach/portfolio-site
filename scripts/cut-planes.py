"""Cuts the generated landscape plates into the planes the page scrolls through.

    python3 scripts/cut-planes.py folder-of-plates [name ...]

The plates are flat screenprint art, on #00ff00 or already cut out. This lifts them off the green, takes the green back out of the edges,
trims what's empty and writes public/tahoe/planes/<name>.webp. Where each one goes is in src/site/tahoe/planes.css.
Needs Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent / 'public' / 'tahoe' / 'planes'
OUT.mkdir(exist_ok=True)

# name: width in pixels, webp quality, and what part of the height to keep (0 to 1), or None to trim to the art.
PLATES = {
    'range-sky': (1600, 78, (0, 1)), 'range-trees': (1920, 80, None), 'range-turf': (1920, 78, None),
    'dusk-far': (2200, 80, None), 'dusk-mid': (2200, 80, None), 'dusk-near': (2400, 82, None),
}

# Air between you and a plane, mixed in here so the plane stays solid: its color and how much of it.
HAZE = {'range-sky': ((248, 238, 218), .34), 'range-trees': ((244, 231, 205), .50), 'range-turf': ((246, 236, 212), .22)}


def blur(plane, radius):
    x = np.arange(-3 * radius, 3 * radius + 1)
    bell = np.exp(-x * x / (2 * radius * radius))
    bell /= bell.sum()
    for axis in (0, 1):
        plane = np.apply_along_axis(np.convolve, axis, plane.astype(float), bell, 'same')
    return plane


def lift(rgb):
    """Green to alpha. What's over in green against both of the other two is backing. The last few pixels of an edge have
    the backing's color in them (these were JPEGs once), so they take the color of the ink just inside instead."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    over = g - np.maximum(r, b)
    alpha = 1 - np.clip((over - 34) / 150, 0, 1)
    alpha[alpha < .06] = 0
    a = np.maximum(alpha, .02)[..., None]
    ink = np.clip((rgb - (1 - a) * np.array([0, 255, 0])) / a, 0, 255)
    ink[..., 1] = np.minimum(ink[..., 1], np.maximum(ink[..., 0], ink[..., 2]) + 14)
    clear = Image.fromarray(((alpha < .98) * 255).astype('uint8'))
    edge = np.asarray(clear.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(.8))) / 255.
    inside = np.asarray(clear.filter(ImageFilter.MaxFilter(5))) == 0
    near = blur(inside, 3)
    for c in range(3):
        borrowed = blur(np.where(inside, ink[..., c], 0), 3) / np.maximum(near, 1e-4)
        trust = edge * np.clip(near * 60, 0, 1)
        # Keep the edge's own light and dark, and borrow the hue.
        ink[..., c] = ink[..., c] * (1 - trust) + borrowed * trust
    return np.dstack([ink, alpha * 255]).round().astype('uint8')


for name, (across, quality, keep) in PLATES.items():
    src = Path(sys.argv[1]) / f'{name}.png'
    if len(sys.argv) > 2 and name not in sys.argv[2:]:
        continue
    if not src.exists():
        print('no', src.name)
        continue
    plate = Image.open(src)
    if plate.mode == 'RGBA' and plate.getextrema()[3][0] == 0:
        art = plate
    elif keep:
        art = plate.convert('RGB')
    else:
        art = Image.fromarray(lift(np.asarray(plate.convert('RGB')).astype(float)), 'RGBA')
    if name in HAZE:
        air, much = HAZE[name]
        pixels = np.asarray(art).astype(float)
        pixels[..., :3] = pixels[..., :3] * (1 - much) + np.array(air) * much
        art = Image.fromarray(pixels.round().astype('uint8'), art.mode)
    if name == 'dusk-near':
        # Nothing in the last plane is darker than the footer it lands on, so there's no seam.
        pixels = np.asarray(art).copy()
        pixels[..., :3] = np.maximum(pixels[..., :3], (8, 25, 48))
        art = Image.fromarray(pixels, 'RGBA')
    w, h = art.size
    top, bottom, left, right = 0, h, 0, w
    if not keep:
        solid = np.asarray(art)[..., 3] > 24
        rows, cols = np.flatnonzero(solid.sum(1) > 2), np.flatnonzero(solid.sum(0) > 2)
        top, bottom, left, right = max(0, rows[0] - 2), rows[-1] + 1, max(0, cols[0] - 2), cols[-1] + 1
        art = art.crop((left, top, right, bottom))
    size = (round(across * art.width / w), round(across * art.height / w))
    if size[0] != art.width:
        # Premultiplied, so a resize can't pull the backing into an edge.
        art = art.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA') if art.mode == 'RGBA' else art.resize(size, Image.LANCZOS)
    art.save(OUT / f'{name}.webp', quality=quality, method=6)
    print(f'{name}: {art.size}, {(OUT / f"{name}.webp").stat().st_size // 1024} KB, kept x {left / w:.3f} to {right / w:.3f}, y {top / h:.3f} to {bottom / h:.3f}')
