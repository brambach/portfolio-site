# brycerambach.com

<a href="https://brycerambach.com"><img src="public/og/tahoe-shore.jpg" alt="Bryce Rambach over Lake Tahoe at sunset, with granite boulders under the clear water" width="100%"></a>

My portfolio opens at the edge of Lake Tahoe. The water runs live in a shader and laps onto the page. Tap it. Scroll and the sun sets, and it's dusk by the time you reach the bottom. Under that are my day job, four projects hung as screen prints, and the lake again at night. Switch on the forest sounds, or go to [`/drive`](https://brycerambach.com/drive) and take the wheel.

## What's in it

| Where | What it is |
| --- | --- |
| `/` | The lake at sunset, a motion-captured golf swing you can run along its own timeline, four projects as screen prints, more work, and the lake at night. |
| `/#work` | AI teammate, Dervo, Psyche and Trace. Each print has depth, so the hills lag behind as it scrolls by. Point at one to look around inside it. Two private projects have previews only. |
| `/projects/<name>` | Eight project stories with a shared layout and their original examples, product screens and interactive studies. |
| `/?edition=winter` | The earlier winter lake. Butterfly links with a seed still lead here. |
| `/work` | The old road. Scrolling drives the 911 past a billboard per project, with the archive in the glovebox at the end. |
| `/drive` | The 3D Porsche. Open the door, turn the key, drive from town to a lakeside overlook. `/drive?from=work` skips the walk-up. |

![Dervo's stop on the road](docs/readme/road-stop.jpg)

### The drive

![The 3D drive](docs/readme/drive.jpg)

| Control | Action |
| --- | --- |
| W / Up | Accelerate |
| S / Down | Brake |
| A / D or Left / Right | Steer |
| Q / E | Downshift / upshift |
| Space | Pull over |
| K | Start the engine |
| H | Horn |
| Cruise button | Follow the road and traffic automatically |

Touch controls work too. The scene credits (models, sounds, textures) are in the drive's menu.

## Built with

React 19, TypeScript, Vite 6 and Tailwind 4 for the pages, plus plain CSS where a component owns its look. [Motion](https://motion.dev) and [GSAP](https://gsap.com) for the movement, Three.js r185 for the drive, Vitest for tests. It deploys on Vercel, and the functions in `api/` back the race times and a private admin page.

## Run it

```bash
npm ci
npm run dev
```

The dev server starts on http://localhost:3000. To pick a port, `npm run dev -- --port 3001 --strictPort`.

Run the checks before pushing.

```bash
npm run lint    # tsc --noEmit
npm test        # vitest
npm run build   # guard tests and Vite build
npm run check:site   # Playwright and axe against dist, requires Chromium
```

Every push to `main` deploys to brycerambach.com through Vercel, so a pull request is the safer way to review a preview first.

The race times and admin functions need Upstash/KV environment variables that aren't in the repo. Everything else runs without them.

## Where things are

| Path | What's there |
| --- | --- |
| `src/site/tahoe/` | The lake, the golf swing, the screen prints, shared navigation, 404 and story styles. |
| `src/site/tahoe/press/` | How the prints are made. `inks.json` names each print's inks and the order they go down, `press.ts` prints them with WebGL, and `Slips.tsx` holds the small scenes. |
| `public/tahoe/` | Three aligned AI-generated lake illustrations, four landscape prints, and a transparent sheet of objects. Keep the sky, sun and car aligned when replacing them. `prints/` is cut from `places.webp`, so run `python3 scripts/cut-prints.py` again after changing the artwork or the inks, then `scripts/depth-prints.py`. `planes/` holds the generated ridges, trees and turf the page scrolls through, cut out by `scripts/cut-planes.py`. |
| `src/site/avenue/` | Project data, stories and the interactive demos. |
| `src/site/look.ts`, `src/site/SiteApp.tsx` | Theme choice and route handling. New routes also need rewrites in `vercel.json`. |
| `src/site/meta.ts`, `public/og/` | Page metadata and link previews. |
| `src/site/world/` | The winter lake. |
| `src/projects/`, `src/prototype/` | The original road, glovebox, and 3D drive. |

## Licence

No open-source licence is attached, so treat it as all rights reserved. The 3D, audio and texture assets carry their own terms, credited in the drive. The pencil lettering on the prints is a subset of Caveat, under the SIL Open Font License in `src/site/tahoe/press/pencil-OFL.txt`. If you want to reuse something, ask.
