# Bryce Rambach, portfolio

Plain HTML, CSS and JavaScript modules, with three.js vendored. There's no build step: what's here is what ships.

```bash
python3 -m http.server 8000     # then open http://localhost:8000
npm i --no-save typescript@7 @types/three@0.180 && npx tsc -p .   # type check
```

## How it works

One CSS pixel is one world unit, and the page itself is the wall at z = 0. The browser sets the type, then `js/letters.js` stands a solid letter exactly where each one landed.

- `js/run.js`, `js/route.js`: the ball's path, one line from the B in Bryce to the i in "Say hi", and the map from scroll to a place on it.
- `js/drawing.js`, `js/pen.js`: the blueprint underneath. The glaze and the line work are two layers in one scene, and a stencil decides which one you see. Every measurement on it is read from the values drawing the page. Press D, or drag the Drawing button over the page.
- `js/machines/`: one interactive piece per project.
- `js/golfer.js`: the golf swing, as joint angles over time.

## Where the data comes from

- `assets/minds/`: one run of [Psyche](https://github.com/brambach/psyche), seed 11, stopped in year 348. Names, beliefs, memories, who told whom and the reasons are the engine's own records.
- `js/season.js`: the calls [dryline](https://github.com/brambach/dryline) published each day, from its `data/lines` archive.
- The bakery conversation, the agent runs and the pnpm corrections are made up. So is the golfer.

Fonts are Gloock and Figtree, both under the SIL Open Font License.
