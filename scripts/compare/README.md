# Comparison and film scripts

These made the before-and-after images and the short film. They expect Playwright with Chrome, and two local
servers: the original build (`main`, `npx vite preview --port 4100`) and this branch's build (`--port 4300`).
Paths at the top of each script point at the machine they were written on; change them to yours.

| Script | What it makes |
| --- | --- |
| `compare-shots.mjs` | Matched captures of both sites: same viewport, 2x pixels, same browser. Sunset, night, day and the work section, desktop and phone. |
| `compose.mjs` | Lays those out as comparison images, once blind (A/B from an answer key) and once labeled Before/After. |
| `day-film.mjs` | Steps the lake's clock a frame at a time (`window.lakeClock.set`) and saves stills for ffmpeg. |
| `poster.mjs` | The still print used when the live one can't be drawn. |
| `hours.mjs`, `shoot-page.mjs` | First screen at a list of hours, and a whole page screen by screen. |

Film encode: `ffmpeg -framerate 30 -i frames/f%04d.jpg -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 17 -preset slow -movflags +faststart out.mp4`
