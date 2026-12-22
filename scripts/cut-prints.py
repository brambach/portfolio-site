"""Cuts the four scenes on public/tahoe/places.webp into inks for the press (src/site/tahoe/press).

Each scene is redrawn at three times its size as eight or nine flat inks with clean, cut edges, and saved as one lossless
file per project in public/tahoe/prints. That one file is the plate the press prints from, the picture a browser without
WebGL gets, and the cover of the project's page. The inks were picked by eye and live in inks.json, next to the order
they're pulled in. `cut` holds the few that print in a different color from the one they're cut by, so a sky can be
lightened under type without moving its edges. Every ink in a scene needs its own red value: that's how the press tells
them apart.

    python3 scripts/cut-prints.py        (needs numpy, opencv-python and Pillow)
"""
import json, os
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCALE = 3
CROSS = np.ones((3, 3), np.uint8)


def bgr(ink):
    return [int(ink[i:i + 2], 16) for i in (5, 3, 1)]


def lab(img):
    return cv2.cvtColor(img.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)


def carve(img, sigma=7, window=9, blend=.5, passes=5):
    """A coherence filter: sharpens along the grain of a shape, so an edge comes out as one long cut."""
    h, w = img.shape[:2]
    for _ in range(passes):
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        flow = cv2.cornerEigenValsAndVecs(gray, window, 3).reshape(h, w, 3, 2)
        x, y = flow[:, :, 1, 0], flow[:, :, 1, 1]
        xx, xy, yy = (cv2.Sobel(gray, cv2.CV_32F, a, b, ksize=sigma) for a, b in ((2, 0), (1, 1), (0, 2)))
        dark = x * x * xx + 2 * x * y * xy + y * y * yy < 0
        near = cv2.erode(img, CROSS)
        near[dark] = cv2.dilate(img, CROSS)[dark]
        img = np.uint8(img * (1 - blend) + near * blend)
    return img


def absorb(label, count, area, keep, box=None):
    """Gives every fleck smaller than `area` to the ink around it."""
    h, w = label.shape
    x0, y0, x1, y1 = box or (0, 0, w, h)
    for _ in range(2):
        for k in range(count):
            here = np.uint8(label == k)
            _, part, stats, mid = cv2.connectedComponentsWithStats(here, connectivity=4)
            # `keep` is what's meant to be small: stars, lamps, spray.
            small = (stats[:, 4] < (min(area, 14) if k in keep else area)) & (mid[:, 0] >= x0) & (mid[:, 0] < x1) & (mid[:, 1] >= y0) & (mid[:, 1] < y1)
            small[0] = False
            fleck = small[part] & (here > 0)
            if not fleck.any():
                continue
            _, index = cv2.distanceTransformWithLabels(np.uint8(fleck), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            around = np.zeros(index.max() + 1, np.uint8)
            solid = np.where(~fleck)
            around[index[solid]] = label[solid]
            label[fleck] = around[index[fleck]]
    return label


def cut(sheet, spec):
    h, w = sheet.shape[0] // 2, sheet.shape[1] // 2
    qx, qy = spec['quadrant']
    img = sheet[qy * h:(qy + 1) * h, qx * w:(qx + 1) * w]
    # Take the paper texture out first, so it doesn't get cut as if it were drawing.
    img = cv2.bilateralFilter(cv2.bilateralFilter(img, 5, 16, 3), 7, 14, 5)
    img = carve(cv2.resize(img, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_LINEAR))
    img = cv2.bilateralFilter(img, 9, 14, 5)
    inks = np.array([bgr(i) for i in spec['inks']], np.float32)
    match = np.array([bgr(spec['cut'].get(str(k), i)) for k, i in enumerate(spec['inks'])], np.float32)
    far = np.linalg.norm(lab(img)[:, :, None] - lab(match[None])[0], axis=-1).astype(np.float32)
    # Smooth the distances and not the picture: an edge stays one edge instead of a run of in-between inks.
    for k in range(len(inks)):
        far[:, :, k] = cv2.GaussianBlur(far[:, :, k], (0, 0), 1.9)
    label = np.uint8(np.argmin(far, axis=2))
    label = absorb(label, len(inks), 46, spec['keep'])
    for x0, y0, x1, y1, area in spec['quiet']:
        label = absorb(label, len(inks), area, spec['keep'], [v * SCALE for v in (x0, y0, x1, y1)])
    if spec.get('edge'):
        # This one's sky gets extended upward, so nothing small may be cut off by the top edge.
        _, part, stats, _ = cv2.connectedComponentsWithStats(np.uint8(label != spec['ground']), connectivity=8)
        cut_off = (stats[:, 1] == 0) & (stats[:, 4] < 30000)
        cut_off[0] = False
        label[cut_off[part]] = spec['ground']
    return np.uint8(inks)[label]


if __name__ == '__main__':
    sheet = cv2.cvtColor(np.array(Image.open(f'{ROOT}/public/tahoe/places.webp').convert('RGB')), cv2.COLOR_RGB2BGR)
    out = f'{ROOT}/public/tahoe/prints'
    os.makedirs(out, exist_ok=True)
    for name, spec in json.load(open(f'{ROOT}/src/site/tahoe/press/inks.json')).items():
        reds = [ink[1:3] for ink in spec['inks']]
        assert len(set(reds)) == len(reds), f'{name}: two inks share a red value'
        file = f'{out}/{name}.webp'
        Image.fromarray(cv2.cvtColor(cut(sheet, spec), cv2.COLOR_BGR2RGB)).save(file, lossless=True, quality=100, method=6)
        print(name, f'{os.path.getsize(file) // 1024} KB')
