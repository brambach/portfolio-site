"""Learn how the lake's inks change through the day, and bake it into colour lookup tables.

The three aligned prints in public/tahoe (day, sunset, night) are the same blocks in three colourways.
We split the day print's land into K inks (k-means in Lab), solve the palette that best reproduces the
sunset and night prints from the same ink weights, and bake "day colour -> sunset colour" and
"day colour -> night colour" into two N^3 tables. Any artwork drawn in the day palette can then be
re-inked for any hour by blending the tables in the shader (src/site/plates/engine).

Usage: python3 -I scripts/plates/learn_inks.py   (writes public/plates/inks.png)
"""
import numpy as np, cv2, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'public', 'tahoe')
OUT = os.path.join(ROOT, 'public', 'plates')
K, N, SIGMA = 40, 32, 8.0
W, H = 1584, 992

def load(name):
    return cv2.resize(cv2.imread(os.path.join(SRC, name + '.webp')), (W, H), interpolation=cv2.INTER_AREA)

def sky_mask(img):
    """Sky = what a flood from the top edge reaches, plus sky-coloured gaps between branches above the ridge."""
    blur = cv2.GaussianBlur(img, (0, 0), 2)
    mask = np.zeros((H + 2, W + 2), np.uint8)
    for x in range(8, W, 40):
        if not mask[1, x + 1]:
            cv2.floodFill(blur, mask, (x, 2), 0, (3, 3, 3), (3, 3, 3), 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY)
    sky = mask[1:-1, 1:-1] > 0
    rows = np.array([np.median(img[y][sky[y]], axis=0) if sky[y].sum() > 50 else [np.nan] * 3 for y in range(H)])
    ok = ~np.isnan(rows[:, 0]); ys = np.arange(H)
    model = np.stack([np.interp(ys, ys[ok], rows[ok, c]) for c in range(3)], 1)
    dist = np.abs(img.astype(np.float32) - model[:, None, :]).max(2)
    horizon = int(ys[ok].max())
    gaps = (dist < 16) & (ys[:, None] < horizon)
    return sky | gaps

def weights(lab_px, centers):
    d2 = ((lab_px[:, None, :] - centers[None]) ** 2).sum(-1)
    w = np.exp(-(d2 - d2.min(1, keepdims=True)) / (2 * SIGMA ** 2))
    return w / w.sum(1, keepdims=True)

def main():
    day, sunset, night = load('day'), load('sunset'), load('night')
    land = ~sky_mask(day)
    # The car's lamps and the lit road at night are light, not ink. Keep them out of the fit.
    land[int(H * .70):int(H * .86), int(W * .47):int(W * .72)] &= False
    lab = cv2.cvtColor(day, cv2.COLOR_BGR2LAB).astype(np.float32)
    px = lab[land][::5]
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 80, 0.1)
    _, _, centers = cv2.kmeans(px[::4].copy(), K, None, crit, 4, cv2.KMEANS_PP_CENTERS)
    w = weights(px, centers)
    pal = {}
    for name, img in (('day', day), ('sunset', sunset), ('night', night)):
        t = img[land][::5].astype(np.float32)
        pal[name], *_ = np.linalg.lstsq(w, t, rcond=None)
    # Bake: every day colour -> how far each ink moves at sunset and at night. Storing the move (not the
    # result) keeps the print's own fine texture: out = day + move.
    g = (np.arange(N) + .5) / N * 255
    b, gg, r = np.meshgrid(g, g, g, indexing='ij')           # index order: [b][g][r]
    cells = np.stack([b, gg, r], -1).reshape(-1, 1, 3).astype(np.uint8)
    cells_lab = cv2.cvtColor(cells, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    cw = weights(cells_lab, centers)
    base = cw @ pal['day']
    strips = []
    for name in ('sunset', 'night'):
        out = np.clip(cells.reshape(-1, 3).astype(np.float32) + (cw @ pal[name] - base), 0, 255)
        cube = out.reshape(N, N, N, 3)                        # [b][g][r]
        strips.append(np.concatenate([cube[i] for i in range(N)], axis=1))  # N tiles side by side, one per blue slice
    cv2.imwrite(os.path.join(OUT, 'inks.png'), np.concatenate(strips, 0).astype(np.uint8))
    # Proof sheet: the artist's sunset and night beside ours.
    def reink(img, name):
        l = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
        out = np.empty((l.shape[0], 3), np.float32)
        for i in range(0, l.shape[0], 200000):
            ww = weights(l[i:i + 200000], centers)
            out[i:i + 200000] = img.reshape(-1, 3)[i:i + 200000] + ww @ (pal[name] - pal['day'])
        return np.clip(out, 0, 255).reshape(img.shape).astype(np.uint8)
    sheet = np.vstack([np.hstack([sunset, reink(day, 'sunset')]), np.hstack([night, reink(day, 'night')])])
    cv2.imwrite('/tmp/inks-proof.jpg', cv2.resize(sheet, (1584, 992)), [cv2.IMWRITE_JPEG_QUALITY, 86])
    cv2.imwrite('/tmp/sky-mask.png', (land * 255).astype(np.uint8))
    print('inks.png', N * N, 'x', N * 2)

if __name__ == '__main__':
    main()
