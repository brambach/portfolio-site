# brycerambach.com

<a href="https://brycerambach.com"><img src="public/og/home-tahoe.jpg" alt="Bryce Rambach above a green 911 on the road overlooking Lake Tahoe at sunset" width="100%"></a>

My portfolio opens on a stretch of road above Lake Tahoe. Drag the dial from noon to midnight, turn on the forest sounds, or click the car to take the wheel. The sky starts at sunset. The light and your place in the project list stick around when you come back from a story.

## What's in it

| Where | What it is |
| --- | --- |
| `/` | The lake, selected work, and a little photo album behind four illustrated stamps. Press ⌘K or Ctrl K to jump around. |
| `/#work` | Try AI teammate, Psyche, Dervo and Trace with example data. The demos run locally in the browser. Two private projects have previews only. |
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
| `src/site/tahoe/` | The home page, time dial, album, work browser, shared chrome, 404 and story styles. |
| `public/tahoe/` | Three aligned AI-generated illustrations and a sheet of stamps. Keep the sky, sun and car aligned when replacing them. Their hit areas live in `hero.css`. |
| `src/site/avenue/` | Project data, stories, the demos, the motion sandbox and the command bar. |
| `src/site/look.ts`, `src/site/SiteApp.tsx` | Theme choice and route handling. New routes also need rewrites in `vercel.json`. |
| `src/site/meta.ts`, `public/og/` | Page metadata and link previews. |
| `src/site/world/` | The winter lake. |
| `src/projects/`, `src/prototype/` | The original road, glovebox, and 3D drive. |

## Licence

No open-source licence is attached, so treat it as all rights reserved. The 3D, audio and texture assets carry their own terms, credited in the drive. If you want to reuse something, ask.
