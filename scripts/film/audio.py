"""The optional sound pass: an understated pulse on a 120 BPM grid (16 s = 8 bars, so it loops with the picture), soft
low thuds under the cuts, a small shimmer when the lights come on, and the site's own click voices (avenue/tick.ts:
band-passed noise with a low knock) on the scrubber and the star. Rendered circularly so the tail of the last bar
rings into the first: the loop has no seam.

python3 audio.py plates/169-1/log.json out.wav
"""
import json, sys, math
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR, BPM, LEN = 48000, 120, 16.0
N = int(SR * LEN)
BEAT = 60 / BPM
rng = np.random.default_rng(11)
L = np.zeros((2, 2 * N))  # rendered over two loops, then folded

def add(sig, t, pan=0.0, gain=1.0):
    i = int(round(t * SR)) % N
    sig = np.asarray(sig) * gain
    if sig.ndim == 1:
        l, r = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
        sig = np.vstack([sig * l * 1.414, sig * r * 1.414])
    n = sig.shape[1]
    L[:, i:i + n] += sig[:, :2 * N - i]

def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def lp(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, f, q):
    bw = f / q
    return sosfilt(butter(2, [max(20, f - bw / 2), min(SR / 2 - 100, f + bw / 2)], 'band', fs=SR, output='sos'), x)

midi = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------------------------------------------------------- the bed
# Two chords a bar each, four times: Dmaj9 and Bm11, voiced low and close. A soft detuned saw pad, filtered dark,
# breathing a little with each bar.
CH = [[38, 45, 54, 61, 64], [35, 42, 50, 57, 64]]
t_all = np.arange(2 * N) / SR
pad = np.zeros((2, 2 * N))
for bar in range(8):
    notes = CH[bar % 2]
    t0 = bar * 4 * BEAT
    n = int(4 * BEAT * SR * 1.6)
    t = np.arange(n) / SR
    e = np.minimum(1, t / 0.35) * np.exp(-np.maximum(0, t - 4 * BEAT * 0.85) / 0.35)
    for ch, det in ((0, -0.07), (1, 0.07)):
        s = np.zeros(n)
        for m in notes:
            f = midi(m) * 2 ** (det / 12)
            ph = rng.uniform(0, 1)
            s += (2 * ((f * t + ph) % 1) - 1) * (0.7 if m < 50 else 0.45)
        s = lp(s, 900, 2) * e
        i = int(t0 * SR)
        pad[ch, i:i + n] += s[:2 * N - i]
L += pad * 0.05

# The pulse: muted plucks on the eighths, root and fifth up high, quiet, pushed back.
ARP = [[62, 69, 66, 69], [59, 66, 62, 66]]
for k in range(64):
    t0 = k * BEAT / 2
    bar = int(t0 // (4 * BEAT))
    m = ARP[bar % 2][k % 4]
    n = int(0.32 * SR)
    t = np.arange(n) / SR
    f = midi(m)
    s = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t + 0.3)) * env(n, 0.003, 0.09)
    s = lp(s, 2400)
    accent = 1.0 if k % 2 == 0 else 0.62
    add(s, t0, pan=(-0.35 if k % 4 < 2 else 0.35), gain=0.05 * accent)

# A soft kick on one and three, felt more than heard.
def kick(g):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 46 + 70 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env(n, 0.002, 0.12) * g
for b in range(32):
    if b % 2 == 0:
        add(kick(0.30 if b % 4 == 0 else 0.2), b * BEAT)

# Air on the offbeats once the hand comes in (2.5 s to 13 s).
for k in range(64):
    t0 = k * BEAT / 2
    if k % 2 == 1 and 2.5 <= t0 < 13.0:
        n = int(0.05 * SR)
        s = hp(rng.uniform(-1, 1, n), 7000) * env(n, 0.001, 0.012)
        add(s, t0, pan=0.25, gain=0.035)

# ---------------------------------------------------------------- the cuts and the payoff
def thud(g):
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = 38 + 50 * np.exp(-t / 0.05)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.2)
    s += lp(rng.uniform(-1, 1, n), 300) * env(n, 0.001, 0.03) * 0.5
    return s * g
for t0, g in ((2.5, 0.32), (6.5, 0.38), (9.5, 0.3), (13.0, 0.36)):
    add(thud(g), t0)

# The lights: a small shimmer, a rising handful of soft bell partials over a second.
for j, m in enumerate([74, 78, 81, 85, 86, 90]):
    n = int(2.4 * SR)
    t = np.arange(n) / SR
    f = midi(m)
    s = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2.76 * t)) * env(n, 0.004, 0.55)
    add(s, 7.02 + j * 0.085, pan=(-0.5 + j * 0.2), gain=0.028)

# ---------------------------------------------------------------- the site's clicks
VOICES = {'tick': (5200, 2.2, 8, 0.16, 0), 'soft': (2600, 1.4, 10, 0.1, 0), 'detent': (3400, 2.8, 12, 0.2, 140)}
def click(kind):
    f, q, ms, g, knock = VOICES[kind]
    n = int((ms / 1000 + 0.03) * SR)
    t = np.arange(n) / SR
    s = bp(rng.uniform(-1, 1, n), f, q)
    s = s / (np.abs(s).max() + 1e-9) * g * np.minimum(1, t / 0.0008) * np.exp(-t / (ms / 1000 / 4))
    if knock:
        fr = knock * 1.6 * np.exp(-t / 0.02 * math.log(1.6))
        s += np.sin(2 * np.pi * np.cumsum(np.maximum(fr, knock)) / SR) * g * 0.9 * np.minimum(1, t / 0.001) * np.exp(-t / 0.006)
    return s

log = json.load(open(sys.argv[1]))
tr = log['R']['track']
last = None
for r in log['frames']:
    f, v = r['f'], r['f'] / 60
    if 'down' in r['ev']: add(click('detent'), v, pan=0.4, gain=1.6)
    if 'up' in r['ev']: add(click('soft'), v, pan=0.4, gain=1.6)
    if r['down'] and r['cursor']:
        d = int(((r['cursor']['x'] - tr['x']) / tr['w']) * 4)
        if last is not None and d != last: add(click('tick'), v, pan=0.4, gain=1.8)
        last = d
    else:
        last = None
add(click('detent'), 7.0, pan=0.45, gain=1.8)   # the star

# ---------------------------------------------------------------- room, fold, level
ir_n = int(1.8 * SR)
t = np.arange(ir_n) / SR
ir = rng.normal(0, 1, (2, ir_n)) * np.exp(-t / 0.42)
ir = np.vstack([lp(ir[0], 5000), lp(ir[1], 5000)])
dry = L[:, :N] + L[:, N:]
wet = np.zeros_like(dry)
for c in range(2):
    full = fftconvolve(np.concatenate([dry[c], dry[c]]), ir[c])[: 2 * N]
    wet[c] = full[N:]   # the second pass: already carrying the first loop's tail
mix = dry + wet * 0.045
mix = hp(mix, 28)
rms = np.sqrt((mix ** 2).mean())
mix *= 10 ** (-17 / 20) / rms
peak = np.abs(mix).max()
if peak > 0.89: mix *= 0.89 / peak
out = (np.clip(mix, -1, 1).T * 32767).astype('<i2')
import wave
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('rms dBFS', 20 * math.log10(np.sqrt((mix ** 2).mean())), 'peak', 20 * math.log10(np.abs(mix).max()))
