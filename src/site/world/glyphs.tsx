/* Small pictures drawn in dots, 7 by 7, the way the scene is drawn: a tulip for spring, the sun, a leaf, a snowflake,
   and a star for the lights. */

const G = {
  spring: ['.#.#.#.', '.#####.', '.#####.', '..###..', '...#...', '.#.#.#.', '..###..'],
  summer: ['#..#..#', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '#..#..#'],
  autumn: ['....###', '..#####', '.####.#', '.###.##', '.##.###', '.#.###.', '#......'],
  winter: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'],
  lights: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
} as const;

export type GlyphName = keyof typeof G;

export function Glyph({ name, className = 'wd-glyph' }: { name: GlyphName; className?: string }) {
  return <svg className={className} viewBox="0 0 7 7" aria-hidden="true" focusable="false">
    {G[name].flatMap((row, y) => [...row].map((on, x) => on === '#' ? <circle key={`${x}${y}`} cx={x + 0.5} cy={y + 0.5} r={0.36} style={{ ['--k' as string]: x + y }} /> : null))}
  </svg>;
}
