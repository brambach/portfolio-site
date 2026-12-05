# The X launch film

A 16 s, 60 fps loop of the home page, cut from the real site: Chromium captures the built site frame by frame on a
fake clock (one requestAnimationFrame, so one WebGL frame, per film frame), with real pointer, drag, click and scroll
events. Everything else (camera, browser window, pointer drawing, motion blur, sound) is added afterwards. Output goes
to `video-exports/` (gitignored).

```sh
npm ci && npx vite build && npx vite preview --port 4173 &
export CHROME_PATH=/opt/pw-browsers/chromium   # any Chromium that Playwright can drive
node scripts/film/assets.mjs                    # pointer and toolbar pictures (already committed)
W=video-exports/film-work
for a in 169 43; do for p in 1 2; do node scripts/film/capture.mjs --aspect $a --plate $p --out $W/plates/$a-$p & done; done; wait
for a in 169 43; do
  python3 scripts/film/composite.py --aspect $a --p1 $W/plates/$a-1 --p2 $W/plates/$a-2 --out $W/master-$a.mkv
  python3 scripts/film/audio.py $W/plates/$a-1/log.json $W/audio-$a.wav
done
scripts/film/encode.sh $W/master-169.mkv video-exports/brycerambach-x-16x9-silent.mp4
scripts/film/encode.sh $W/master-169.mkv video-exports/brycerambach-x-16x9-with-audio.mp4 $W/audio-169.wav
python3 scripts/film/qa.py video-exports/brycerambach-x-16x9-silent.mp4 $W/qa-169
python3 scripts/film/deliver_sheet.py video-exports/brycerambach-x-16x9-silent.mp4 video-exports/contact-sheet-16x9.jpg
```

- `capture.mjs`: two plates per aspect. Plate 1 is the spring hero (shots 5, 1 and 2, one continuous take, which is why
  the film loops with no seam) and the scrubber drag. Plate 2 is winter dusk: the star click, then the scroll.
  `window.__film` (set here) stops the field drawing every other frame while the page is idle (lakeside/field.ts), so
  no shader frame repeats. Plates are 2x PNGs, about 11 MB each.
- `composite.py`: the camera (all moves on cubic-bezier(0.22, 1, 0.36, 1)), the Mac window, the pointer with a small
  ring on each press, an 80 degree motion blur on fast moves, written to a lossless FFV1 master.
- `encode.sh`: H.264 High, yuv420p, CRF 14, faststart, one keyframe, grain tuning so the dots keep their shimmer.
- `audio.py`: 120 BPM, 8 bars, rendered circularly so it loops; the clicks are the site's own voices from avenue/tick.ts.
- `qa.py`: frozen frames, loop seam, sharpness, 1 fps sheet and cut frames.

Needs Python with numpy, opencv-python-headless and scipy, and ffmpeg. About 15 minutes to capture on 4 cores,
3 minutes a master.
