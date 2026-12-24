/* The three small pictures the water is made from, worked out once when the page opens. Each one repeats without a
   seam. None of them is a file, because together they'd weigh more than the page. */

function random(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** The steepest slope the wave tile can hold, in multiples of the usual one. */
export const STEEP = 3.5;

/** Wind waves. Red and green are the slope, blue and alpha its square, so a mip level still knows how rough the water
 *  under it is after the slopes themselves have averaged out to nothing. The far lake gets its shine from that. */
export function waves(size = 256) {
  const next = random(11), table = new Float32Array(size);
  for (let i = 0; i < size; i++) table[i] = Math.cos(i / size * Math.PI * 2);
  const sx = new Float32Array(size * size), sy = new Float32Array(size * size);
  for (let n = 0; n < 40; n++) {
    const k = 2 + 24 * next() ** 1.7;
    // Mostly across the view, with enough spread to break the crests into short pieces.
    const angle = Math.PI / 2 + (next() + next() + next() - 1.5) * 1.25;
    const kx = Math.round(k * Math.cos(angle)), ky = Math.round(k * Math.sin(angle));
    const long = Math.hypot(kx, ky) || 1, slope = long ** -.45;
    const ax = slope * kx / long, ay = slope * ky / long, phase = Math.floor(next() * size);
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i++) {
        const s = table[(kx * x + ky * y + phase) & (size - 1)];
        sx[i] += ax * s;
        sy[i] += ay * s;
      }
    }
  }
  let power = 0;
  for (let i = 0; i < sx.length; i++) power += sx[i] * sx[i] + sy[i] * sy[i];
  const unit = 1 / Math.sqrt(power / sx.length);
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < sx.length; i++) {
    const x = Math.max(-1, Math.min(1, sx[i] * unit / STEEP)), y = Math.max(-1, Math.min(1, sy[i] * unit / STEEP));
    sx[i] *= unit;
    sy[i] *= unit;
    pixels.set([(x * .5 + .5) * 255, (y * .5 + .5) * 255, x * x * 255, y * y * 255], i * 4);
  }
  return { size, pixels, sx, sy };
}

/** Sunlight through those same waves, landing on the bottom. Every point of the surface bends its light sideways by its
 *  slope, and where a lot of it lands is bright. That's all a caustic is. */
export function caustics({ size, sx, sy }: ReturnType<typeof waves>) {
  const light = new Float32Array(size * size), mask = size - 1, throwBy = 5.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x, right = y * size + (x + 1 & mask), below = (y + 1 & mask) * size + x;
      for (let half = 0; half < 4; half++) {
        const a = half & 1, b = half >> 1;
        const slopeX = sx[i] + (a ? (sx[right] - sx[i]) / 2 : 0) + (b ? (sx[below] - sx[i]) / 2 : 0);
        const slopeY = sy[i] + (a ? (sy[right] - sy[i]) / 2 : 0) + (b ? (sy[below] - sy[i]) / 2 : 0);
        const u = x + a / 2 + slopeX * throwBy + size * 4, v = y + b / 2 + slopeY * throwBy + size * 4;
        const x0 = Math.floor(u), y0 = Math.floor(v), f = u - x0, g = v - y0;
        light[(y0 & mask) * size + (x0 & mask)] += (1 - f) * (1 - g) / 4;
        light[(y0 & mask) * size + (x0 + 1 & mask)] += f * (1 - g) / 4;
        light[(y0 + 1 & mask) * size + (x0 & mask)] += (1 - f) * g / 4;
        light[(y0 + 1 & mask) * size + (x0 + 1 & mask)] += f * g / 4;
      }
    }
  }
  return Uint8Array.from(light, v => Math.min(255, v * 64));
}

/** How wide the bottom's tile is, and how tall its tallest rock, in metres. */
export const BED = { across: 11, tall: 1.05 };

/** The bottom at Sand Harbor: pale sand and rounded granite. Red is height, green and blue its slope, alpha which rock. */
export function bed(size: number) {
  const next = random(29), metre = size / BED.across, mask = size - 1;
  const height = new Float32Array(size * size), tone = new Uint8Array(size * size);
  const drop = (radius: number) => {
    const cx = next() * size, cy = next() * size, r = radius * metre, reach = Math.ceil(r * 1.35);
    const lump = [next() * 6.3, next() * 6.3, next() * 6.3], squash = .68 + next() * .3, turn = next() * 3.2;
    const c = Math.cos(turn), s = Math.sin(turn), top = Math.min(1, radius * (.8 + next() * .35) / BED.tall), shade = 40 + next() * 215;
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const u = (x * c + y * s) / r, v = (y * c - x * s) / r / squash, angle = Math.atan2(v, u);
        const edge = 1 + .09 * Math.sin(angle * 2 + lump[0]) + .06 * Math.sin(angle * 3 + lump[1]) + .03 * Math.sin(angle * 5 + lump[2]);
        const rho = Math.hypot(u, v) / edge;
        if (rho >= 1) continue;
        const h = top * (1 - rho ** 2.2) ** .62, i = ((cy + y) & mask) * size + ((cx + x) & mask);
        if (h > height[i]) { height[i] = h; tone[i] = shade; }
      }
    }
  };
  for (let i = 0; i < 11; i++) drop(.6 + next() * .62);
  for (let i = 0; i < 40; i++) drop(.22 + next() * .3);
  for (let i = 0; i < 150; i++) drop(.05 + next() ** 2 * .14);
  const pixels = new Uint8Array(size * size * 4), scale = BED.tall * metre / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (height[y * size + (x + 1 & mask)] - height[y * size + (x - 1 & mask)]) * scale;
      const dy = (height[(y + 1 & mask) * size + x] - height[(y - 1 & mask) * size + x]) * scale;
      const long = Math.hypot(dx, dy, 1);
      pixels[i * 4] = height[i] * 255;
      pixels[i * 4 + 1] = (dx / long * .5 + .5) * 255;
      pixels[i * 4 + 2] = (dy / long * .5 + .5) * 255;
      pixels[i * 4 + 3] = tone[i];
    }
  }
  return pixels;
}
