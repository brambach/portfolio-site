# The lakeside

A willow on a hill above a lake, drawn as a field of small glowing dots, turning through the year every 80 seconds.

Run it: `npm install`, then `npm run dev` and open http://localhost:3000/lakeside.

Handy addresses:

- `/lakeside?year=0.25` starts in summer (0 spring, 0.25 summer, 0.5 autumn, 0.75 winter).
- `/lakeside?perf` adds the frame time and the dot grid size to the corner readout.
- Press H, or tap the readout, to tuck it away. It remembers.

Where to tweak:

- `config.ts`: every knob. Season length, start point, dot pitch and radius, bloom, exposure, dither levels, wind, swing push, load-in timing, how often the fish and birds come, and each season's palette.
- `layout.ts`: where the tree, the swing, the far shore and the sun sit, for wide and tall screens.
- `shaders.ts`: how each layer is drawn (sky, shore, water, willow, swing, grass, light shafts, fish and bird, particles, snow), then the dots pass.
- `sim.ts`: what moves on the CPU: the year, breeze, swing, particles, fish, bird, ripples, and the readout text.
- `engine.ts`: the WebGL loop, sizing, pausing off screen and in hidden tabs, and the still frame for reduced motion.

Use it anywhere: `<Lakeside className="..." />` fills whatever box it's given.
