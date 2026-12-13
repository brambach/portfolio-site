"""Turn the source art in art/plates into the plates the print is pulled from.

far-shore.jpg  -> far.webp  (sky cut away) + far-aux.png (B = lake water, for the light on it)
road.jpg       -> road.webp (magenta cut away)
pine.jpg       -> pine.webp (magenta cut away)
public/tahoe/day.webp -> car.webp (the 911 from the first print, cut out by hand-drawn outline)

Every plate is drawn in the daylight palette; the hour's inks are applied in the shader.
Usage: python3 -I scripts/plates/build_plates.py
"""
import numpy as np, cv2, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART, OUT = os.path.join(ROOT, 'art', 'plates'), os.path.join(ROOT, 'public', 'plates')

def fill_edges(bgr, alpha):
    """Give see-through pixels the colour of the art beside them, so no key colour shows in a soft edge."""
    a = (alpha > 250).astype(np.float32)
    col = bgr.astype(np.float32) * a[..., None]
    for _ in range(3):
        num = cv2.blur(col, (9, 9)); den = cv2.blur(a, (9, 9))[..., None]
        spread = num / np.maximum(den, 1e-4)
        m = (a < 1) & (den[..., 0] > 0.02)
        col[m] = spread[m]; a[m] = 1
    out = bgr.copy().astype(np.float32)
    soft = alpha < 251
    out[soft] = col[soft]
    return np.clip(out, 0, 255).astype(np.uint8)

def key_magenta(name):
    img = cv2.imread(os.path.join(ART, name + '.jpg'))
    b, g, r = [img[..., i].astype(np.float32) for i in range(3)]
    mag = np.minimum(r, b) - g                      # how magenta a pixel is
    alpha = 1 - np.clip((mag - 38) / 70, 0, 1)
    alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (0, 0), .7)
    a8 = (alpha * 255).astype(np.uint8)
    return fill_edges(img, a8), a8

def save(name, bgr, a, width=None, q=88):
    if width and bgr.shape[1] > width:
        h = round(bgr.shape[0] * width / bgr.shape[1])
        bgr = cv2.resize(bgr, (width, h), interpolation=cv2.INTER_AREA); a = cv2.resize(a, (width, h), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(OUT, name + '.webp'), np.dstack([bgr, a]), [cv2.IMWRITE_WEBP_QUALITY, q])
    return bgr.shape[1], bgr.shape[0]

def far():
    img = cv2.imread(os.path.join(ART, 'far-shore.jpg'))
    H, W = img.shape[:2]
    blur = cv2.GaussianBlur(img, (0, 0), 2.5)
    mask = np.zeros((H + 2, W + 2), np.uint8)
    for x in range(10, W, 60):
        if not mask[3, x + 1]:
            cv2.floodFill(blur, mask, (x, 2), 0, (2, 2, 2), (2, 2, 2), 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY)
    sky = mask[1:-1, 1:-1]
    sky[int(H * .47):] = 0                                   # the flood never belongs below the ridge
    sky = cv2.morphologyEx(sky, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    sky = cv2.dilate(sky, np.ones((11, 11), np.uint8))      # bite two pixels into the ridge so no sky rides along
    alpha = 255 - cv2.GaussianBlur(sky, (0, 0), .9)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    ys = np.arange(H)[:, None] / H
    water = ((hsv[..., 0] > 80) & (hsv[..., 0] < 106) & (hsv[..., 1] > 70) & (ys > .5)).astype(np.uint8) * 255
    water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    water = cv2.morphologyEx(water, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    water[int(H * .6):] = 255
    water = cv2.GaussianBlur(water, (0, 0), 1.5)
    # The art has a few pale patches of glare lying on the lake. The light on the water is drawn live, under
    # wherever the sun is, so paint those patches back to water.
    pale = ((hsv[..., 1] < 105) & (hsv[..., 2] > 150) & (water > 200) & (ys > .56)).astype(np.uint8) * 255
    pale = cv2.dilate(cv2.morphologyEx(pale, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), np.ones((9, 9), np.uint8))
    img = cv2.inpaint(img, pale, 7, cv2.INPAINT_TELEA)
    size = save('far', fill_edges(img, alpha), alpha)
    aux = cv2.resize(water, (W // 2, H // 2), interpolation=cv2.INTER_AREA)       # one grey channel: where the lake is
    cv2.imwrite(os.path.join(OUT, 'far-aux.png'), aux)
    return size

def car():
    """The green 911 from the first print. Its outline is traced by hand in print coordinates (0..1)."""
    day = cv2.imread(os.path.join(ROOT, 'public', 'tahoe', 'day.webp'))
    H, W = day.shape[:2]
    x0, x1, y0, y1 = int(W * .478), int(W * .686), int(H * .705), int(H * .892)
    crop = day[y0:y1, x0:x1]
    h, w = crop.shape[:2]
    lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
    # Grab the car by what it isn't: road grey and its blue shadows are low chroma or blue; paint, glass, chrome
    # and lamps are found by growing from seeds inside the body.
    gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
    cv2.ellipse(gc, (int(w * .5), int(h * .5)), (int(w * .47), int(h * .44)), 0, 0, 360, cv2.GC_PR_FGD, -1)
    cv2.ellipse(gc, (int(w * .5), int(h * .46)), (int(w * .33), int(h * .27)), 0, 0, 360, cv2.GC_FGD, -1)
    gc[:int(h * .04)] = cv2.GC_BGD; gc[int(h * .97):] = cv2.GC_BGD; gc[:, :int(w * .03)] = cv2.GC_BGD; gc[:, int(w * .975):] = cv2.GC_BGD
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(crop, gc, None, bg, fg, 8, cv2.GC_INIT_WITH_MASK)
    m = ((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(m)
    m = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8) * 255
    scale = 3
    big = cv2.resize(crop, (w * scale, h * scale), interpolation=cv2.INTER_LANCZOS4)
    soft = cv2.GaussianBlur(big, (0, 0), 1.2); big = cv2.addWeighted(big, 1.45, soft, -.45, 0)
    a = cv2.GaussianBlur(cv2.resize(m, (w * scale, h * scale), interpolation=cv2.INTER_CUBIC), (0, 0), 1.6)
    a = np.clip((a.astype(np.float32) - 96) * 2.4, 0, 255).astype(np.uint8)
    return save('car', fill_edges(big, a), a, q=92)

if __name__ == '__main__':
    print('far', far())
    for n, width in (('road', 2200), ('pine', 1500)):
        bgr, a = key_magenta(n)
        print(n, save(n, bgr, a, width))
    print('car', car())
