"""Checks a render: frozen frames (no change from the frame before), sharpness per frame (to catch soft shader
frames away from camera moves), the loop seam (last frame to first), a 1 fps contact sheet and the frames either
side of every cut.

python3 qa.py video.mp4 outdir
"""
import os, subprocess, sys, json
import numpy as np, cv2

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
probe = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=width,height,r_frame_rate,nb_frames,profile,pix_fmt,codec_name', '-of', 'json', src]))['streams'][0]
w, h = probe['width'], probe['height']
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
frames, diffs, sharp, means = [], [], [], []
prev = None
CUTS = {149, 150, 389, 390, 569, 570, 779, 780, 809, 959}
i = 0
first = None
while True:
    buf = p.stdout.read(w * h * 3)
    if len(buf) < w * h * 3: break
    f = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32)
    if first is None: first = g
    if prev is not None: diffs.append(float(np.abs(g - prev).mean()))
    sharp.append(float(cv2.Laplacian(g, cv2.CV_32F).var()))
    means.append(float(g.mean()))
    if i % 60 == 0: cv2.imwrite(os.path.join(out, f'sec{i // 60:02d}.png'), f)
    if i in CUTS: cv2.imwrite(os.path.join(out, f'cut{i:04d}.png'), f)
    prev = g
    i += 1
n = i
seam = float(np.abs(prev - first).mean())
d = np.array(diffs)
print(json.dumps(probe))
print('frames', n, 'seconds', n / 60)
print('frame-to-frame change: median %.3f, min %.3f at %d' % (np.median(d), d.min(), int(d.argmin()) + 1))
frozen = [int(k) + 1 for k in np.where(d < 0.02)[0]]
print('frozen frames (no change at all):', frozen[:40], len(frozen))
print('loop seam (last to first) %.3f vs median step %.3f' % (seam, np.median(d)))
# A shader frame that drops or stalls shows as a step far smaller than its neighbours' (outside camera moves).
low = []
for k in range(2, len(d) - 2):
    nb = np.median([d[k - 2], d[k - 1], d[k + 1], d[k + 2]])
    if nb > 0.15 and d[k] < nb * 0.35: low.append(k + 1)
print('suspicious small steps:', low[:40], len(low))
big = [k + 1 for k in range(len(d)) if d[k] > 12]
print('hard changes (cuts expected at 150, 390, 780; window moves too):', big)
s = np.array(sharp)
soft = []
for k in range(3, n - 3):
    nb = np.median(np.r_[s[k - 3:k], s[k + 1:k + 4]])
    if s[k] < nb * 0.6: soft.append(k)
print('soft frames vs neighbours:', soft[:60], len(soft))
np.savetxt(os.path.join(out, 'steps.txt'), np.c_[np.arange(1, n), d, s[1:]], fmt='%.4f')
# The contact sheet: one frame a second, plus the cuts.
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-vf', 'fps=1,scale=480:-1,tile=4x4:padding=6:margin=6:color=0x141414', '-frames:v', '1', os.path.join(out, 'contact-1fps.jpg')])
print('wrote', out)
