"""Cuts the film from the captured plates: camera (spring/ease-out punch-ins, pull-back into a browser window), the
pointer drawn over the real frames, motion blur on fast moves, and the encode.

python3 composite.py --aspect 169 --p1 plates/169-1 --p2 plates/169-2 --out out.mp4 [--every N] [--only a-b] [--png dir]
"""
import argparse, json, math, os, subprocess, sys
from multiprocessing import Pool
import numpy as np, cv2

ap = argparse.ArgumentParser()
ap.add_argument('--aspect', default='169')
ap.add_argument('--p1'); ap.add_argument('--p2')
ap.add_argument('--out')
ap.add_argument('--png', default=None, help='also (or only) write frames as PNG here')
ap.add_argument('--only', default=None, help='a-b video frame range')
ap.add_argument('--every', type=int, default=1)
ap.add_argument('--jobs', type=int, default=4)
A = ap.parse_args()

FPS, TOTAL = 60, 960
HERE = os.path.dirname(os.path.abspath(__file__))
W = 1920 if A.aspect == '169' else 1440
H = 1080
OW, OH = W, H
TB = 52  # toolbar height, css px

def load_log(d):
    L = json.load(open(os.path.join(d, 'log.json')))
    L['by'] = {r['f']: r for r in L['frames']}
    return L
P1, P2 = load_log(A.p1), load_log(A.p2)
DPR = P1['dpr']

# ---------------------------------------------------------------- timing
def bez(x1, y1, x2, y2):
    def f(t):
        if t <= 0: return 0.0
        if t >= 1: return 1.0
        lo, hi = 0.0, 1.0
        for _ in range(40):
            u = (lo + hi) / 2
            x = 3*(1-u)**2*u*x1 + 3*(1-u)*u*u*x2 + u**3
            lo, hi = (u, hi) if x < t else (lo, u)
        return 3*(1-u)**2*u*y1 + 3*(1-u)*u*u*y2 + u**3
    return f
OUT = bez(0.22, 1, 0.36, 1)
def INOUT(t):
    t = min(1, max(0, t)); return t*t*t*(t*(t*6-15)+10)

def clampF(s, F):
    if s < 1: return F
    hx, hy = W / (2*s), H / (2*s)
    return (min(max(F[0], hx), W - hx), min(max(F[1], hy), H - hy))

def br(s):  # anchored to the bottom right corner of the page
    return (s, W - W/(2*s), H - H/(2*s))
FULL = (1.0, W/2, H/2)
# The macro: shoreline, the name's last word and the scrubber. Held short of the R, so the word is never cut.
MAC_A, MAC_B = (br(1.62), br(1.645)) if A.aspect == '169' else (br(1.56), br(1.58))
WIDE3 = br(1.2)
# The payoff: the willow, as tight as the shot gets (above the name, so no letter is cut).
WCX = 575 if A.aspect == '169' else 430
# The payoff macro: the swing and its strings of lights, the willow's strands, a lit cabin across the water. It stops
# above the name, so no letter is ever cut; the line above the name sits at the bottom like a caption.
WS, WX = (1.78, 860) if A.aspect == '169' else (1.7, 700)
LEAN = (1.045, W/2, H/2)
WIL_A = (WS,) + clampF(WS, (WX, 0))
WIL_B = (WS * 1.035,) + clampF(WS * 1.035, (WX + 10, 0))
SW = 0.8
WIN = (SW, W/2, H/2 - TB/2)
WIN_IN = (SW * 1.045, W/2 + 40, H/2 - TB/2 + 30)

def mix(a, b, p):
    s = math.exp(math.log(a[0]) + (math.log(b[0]) - math.log(a[0])) * p)
    F = (a[1] + (b[1]-a[1])*p, a[2] + (b[2]-a[2])*p)
    return (s,) + clampF(s, F)

def cam(v):
    if v < 2.5: return FULL
    if v < 3.05: return mix(FULL, MAC_A, OUT((v-2.5)/0.55))
    if v < 6.5: return mix(MAC_A, MAC_B, INOUT((v-3.05)/3.45))
    # The payoff plays wide: at a macro the field turns abstract, and every tighter frame cuts a letter or a line.
    # A small lean in, from the click, keeps it moving.
    if v < 7.0: return FULL
    if v < 9.5: return mix(FULL, LEAN, OUT((v-7.0)/2.5))
    if v < 10.15: return mix(LEAN, WIN, OUT((v-9.5)/0.65))
    if v < 12.2: return WIN
    # As the work settles, the camera leans in toward it and is still moving when the cut comes.
    if v < 13.0: return mix(WIN, WIN_IN, INOUT((v-12.2)/1.25))
    if v < 13.3: return WIN
    if v < 14.0: return mix(WIN, FULL, OUT((v-13.3)/0.7))
    return FULL

def plate_of(f):
    return P2 if 390 <= f < 780 else P1

# ---------------------------------------------------------------- assets
CUR = cv2.imread(os.path.join(HERE, 'cursor.png'), cv2.IMREAD_UNCHANGED)  # 8 px per css px, tip at (24,24)
TBAR = cv2.imread(os.path.join(HERE, f'toolbar-{A.aspect}.png'), cv2.IMREAD_COLOR)
if DPR != 2: TBAR = cv2.resize(TBAR, (W*DPR, TB*DPR), interpolation=cv2.INTER_AREA)

def make_bg():
    y, x = np.mgrid[0:OH, 0:OW].astype(np.float32)
    d = np.sqrt(((x - OW/2) / (OW*0.62))**2 + ((y - OH*0.36) / (OH*0.75))**2)
    k = np.clip(1 - d, 0, 1) ** 1.6
    base = np.array([16, 11, 10], np.float32)   # BGR: a near black with a little indigo
    lit = np.array([34, 27, 26], np.float32)
    bg = base + (lit - base) * k[..., None]
    rng = np.random.default_rng(7)
    bg += rng.normal(0, 0.9, (OH, OW, 1)).astype(np.float32)
    return bg
BG = make_bg()

# ---------------------------------------------------------------- pointer
def events(L):
    downs, ups = [], []
    for r in L['frames']:
        if 'down' in r['ev']: downs.append(r['f'] / FPS)
        if 'up' in r['ev']: ups.append(r['f'] / FPS)
    return downs, ups
EV = {id(P1): events(P1), id(P2): events(P2)}

def press(v, L):
    downs, ups = EV[id(L)]
    k = 0.0
    for d in downs:
        u = min([x for x in ups if x >= d] or [d + 0.1])
        if d <= v < u: k = max(k, min(1, (v - d) / 0.06))
        elif v >= u: k = max(k, math.exp(-(v - u) / 0.07) if v - u < 0.5 else 0)
    return k

def rings(v, L):
    downs, _ = EV[id(L)]
    return [v - d for d in downs if 0 <= v - d < 0.42]

_cur_cache = {}
def cursor_img(scale):
    key = round(scale, 3)
    if key not in _cur_cache:
        h, w = CUR.shape[:2]
        _cur_cache[key] = cv2.resize(CUR, (max(1, round(w*scale)), max(1, round(h*scale))), interpolation=cv2.INTER_AREA).astype(np.float32)
    return _cur_cache[key]

def draw_pointer(img, rec, v, L):
    c = rec['cursor']
    if not c: return img
    img = img.astype(np.float32)
    px, py = c['x'] * DPR, c['y'] * DPR
    # A small ring from the tip on each press.
    for age in rings(v, L):
        p = OUT(age / 0.42)
        r = (5 + 17 * p) * DPR
        a = 0.5 * (1 - p) ** 1.4
        ov = np.zeros_like(img)
        cv2.circle(ov, (int(round(px*16)), int(round(py*16))), int(round(r*16)), (255, 255, 255), max(1, int(round(1.3*DPR))), cv2.LINE_AA, 4)
        img = img * (1 - a * ov[..., :1] / 255) + ov * a
    sc = (DPR / 8) * (1 - 0.12 * press(v, L))
    cu = cursor_img(sc)
    ch, cw = cu.shape[:2]
    # Placed with sub-pixel accuracy: the tip (24,24 at 8x) sits on the pointer.
    tx, ty = px - 24*sc, py - 24*sc
    x0, y0 = int(math.floor(tx)), int(math.floor(ty))
    M = np.float32([[1, 0, tx - x0], [0, 1, ty - y0]])
    cu = cv2.warpAffine(cu, M, (cw + 2, ch + 2), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    H_, W_ = img.shape[:2]
    ax0, ay0, ax1, ay1 = max(0, x0), max(0, y0), min(W_, x0 + cw + 2), min(H_, y0 + ch + 2)
    if ax1 <= ax0 or ay1 <= ay0: return img
    sub = cu[ay0-y0:ay1-y0, ax0-x0:ax1-x0]
    al = sub[..., 3:4] / 255.0
    img[ay0:ay1, ax0:ax1] = img[ay0:ay1, ax0:ax1] * (1 - al) + sub[..., :3] * al
    return img

# ---------------------------------------------------------------- camera render
def place(src, s, Fx, Fy, top_css=0.0):
    """Draws src (css box W x (H+top_css), dpr px per css, its css y starting at -top_css) on the output, returns
    (image float32 OHxOW, covered mask bounds). Downscales with area filtering, places with a cubic sub-pixel warp."""
    k = s / DPR
    X0 = OW/2 - s*Fx
    Y0 = OH/2 - s*(Fy + top_css)
    sh, sw_ = src.shape[:2]
    # The part of the source that lands on screen, with a margin.
    sx0 = max(0, int(math.floor((-X0) / k)) - 4); sx1 = min(sw_, int(math.ceil((OW - X0) / k)) + 4)
    sy0 = max(0, int(math.floor((-Y0) / k)) - 4); sy1 = min(sh, int(math.ceil((OH - Y0) / k)) + 4)
    crop = src[sy0:sy1, sx0:sx1]
    ch, cw = crop.shape[:2]
    if k < 1:
        rw, rh = max(1, round(cw*k)), max(1, round(ch*k))
        small = cv2.resize(crop, (rw, rh), interpolation=cv2.INTER_AREA)
        kx, ky = rw / cw, rh / ch
    else:
        small, kx, ky = crop, 1.0, 1.0
    M = np.float32([[k/kx, 0, X0 + k*sx0], [0, k/ky, Y0 + k*sy0]])
    ident = abs(M[0, 0] - 1) < 1e-6 and abs(M[1, 1] - 1) < 1e-6 and abs(M[0, 2] - round(M[0, 2])) < 1e-4 and abs(M[1, 2] - round(M[1, 2])) < 1e-4
    out = cv2.warpAffine(small, M, (OW, OH), flags=cv2.INTER_NEAREST if ident else cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    return out

YY, XX = np.mgrid[0:OH, 0:OW].astype(np.float32)
def rrect_sdf(x0, y0, w, h, r):
    cx, cy = x0 + w/2, y0 + h/2
    qx = np.abs(XX + 0.5 - cx) - (w/2 - r)
    qy = np.abs(YY + 0.5 - cy) - (h/2 - r)
    return np.sqrt(np.maximum(qx, 0)**2 + np.maximum(qy, 0)**2) + np.minimum(np.maximum(qx, qy), 0) - r

def render(src, s, Fx, Fy):
    X0 = OW/2 - s*Fx; Y0 = OH/2 - s*Fy
    if X0 <= 0.01 and Y0 <= 0.01 and X0 + s*W >= OW - 0.01 and Y0 + s*H >= OH - 0.01:
        return place(src, s, Fx, Fy).astype(np.float32)
    win = np.vstack([TBAR, src.astype(np.uint8) if src.dtype != np.uint8 else src])
    img = place(win, s, Fx, Fy, top_css=TB).astype(np.float32)
    wx, wy, ww, wh = X0, Y0 - TB*s, W*s, (H + TB)*s
    r = 12 * s
    d = rrect_sdf(wx, wy, ww, wh, r)
    mask = np.clip(0.5 - d, 0, 1)[..., None]
    # The window's shadow: a wide soft one and a tight contact one.
    ds = rrect_sdf(wx, wy + 22*s, ww, wh, r)
    sh = 0.62 * np.exp(-np.maximum(ds, 0) / (46*s))[..., None] * (ds > -1e9)[..., None]
    ds2 = rrect_sdf(wx, wy + 3*s, ww, wh, r)
    sh2 = 0.5 * np.exp(-np.maximum(ds2, 0) / (5*s))[..., None]
    out = BG * (1 - sh) * (1 - sh2)
    out = out * (1 - mask) + img * mask
    # A hairline at the window's edge.
    edge = np.clip(1 - np.abs(d + 0.7), 0, 1)[..., None] * 0.14
    out = out * (1 - edge) + 255 * edge * 0.55
    return out

# ---------------------------------------------------------------- frames
def src_for(f):
    L = plate_of(f)
    rec = L['by'].get(f)
    if rec is None or not rec['file'] or not os.path.exists(rec['file']):
        # (previews captured every Nth frame) the nearest one we have
        have = [r for r in L['frames'] if r['file']]
        rec = min(have, key=lambda r: abs(r['f'] - f))
    return L, rec

def frame(f):
    v = f / FPS
    L, rec = src_for(f)
    img = cv2.imread(rec['file'], cv2.IMREAD_COLOR)
    rec_now = L['by'].get(f, rec)
    img = draw_pointer(img, rec_now, v, L)
    s0, fx0, fy0 = cam(v)
    # Motion blur: a half-frame shutter, as many samples as the move needs.
    SH = 0.22 / FPS  # an 80 degree shutter: enough to smooth a fast scale, not enough to smear the dots
    s1, fx1, fy1 = cam(v - SH)
    corners = lambda s, fx, fy: np.array([OW/2 - s*fx, OH/2 - s*fy, OW/2 + s*(W - fx), OH/2 + s*(H - fy)])
    disp = np.abs(corners(s0, fx0, fy0) - corners(s1, fx1, fy1)).max()
    # Hard cuts: never blur across one.
    cut = any(abs(v - c) < 0.5 / FPS + 1e-6 for c in (6.5, 13.0)) or v < 0.5 / FPS
    n = 1 if cut or disp < 1.0 else int(min(24, math.ceil(disp / 0.8)))
    acc = None
    for i in range(n):
        t = v - (i / max(1, n - 1)) * SH if n > 1 else v
        o = render(img, *cam(t))
        acc = o if acc is None else acc + o
    out = acc / n
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)

def job(f):
    o = frame(f)
    if A.png:
        cv2.imwrite(os.path.join(A.png, f'v{f:04d}.png'), o)
    return f, o[..., ::-1].tobytes() if A.out else None

if __name__ == '__main__':
    lo, hi = (0, TOTAL) if not A.only else map(int, A.only.split('-'))
    fs = list(range(lo, hi, A.every))
    if A.png: os.makedirs(A.png, exist_ok=True)
    enc = None
    if A.out:
        # A lossless master; the delivery encodes are made from it (encode.sh).
        enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-',
                                '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgr0', A.out], stdin=subprocess.PIPE)
    with Pool(A.jobs) as pool:
        for i, (f, buf) in enumerate(pool.imap(job, fs, chunksize=2)):
            if enc: enc.stdin.write(buf)
            if i % 60 == 0: print('frame', f, file=sys.stderr, flush=True)
    if enc:
        enc.stdin.close(); enc.wait()
