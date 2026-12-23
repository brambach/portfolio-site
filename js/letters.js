// Turns the page's headings into solid letters, exactly where the browser set them.
import * as THREE from 'three';
import { FONT } from './glyphs.js';
import { DIST } from './stage.js';
import { lineGeometry } from './pen.js';

const cache = new Map(), EM = FONT.upm;

// --- The glaze ------------------------------------------------------------------------------------------------------
// Enamel pools on a letter and rounds off towards its edges. That surface is baked once per letter: the distance to the
// edge becomes a height, the height becomes a normal map, and all of them share one texture.
const CELL = 256, COLS = 6, SPAN = 1240, LOW = -290, LEFT = -90; // a cell covers 1240 font units each way
let atlas, slots = 0;
function sheet() {
  if (atlas) return atlas;
  const c = document.createElement('canvas'); c.width = CELL * COLS; c.height = CELL * COLS;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#8080ff'; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return atlas = { c, g, t };
}
export const glazeMap = () => sheet().t;

function distance(ink, n) { // exact squared distance to the nearest empty pixel (Felzenszwalb and Huttenlocher)
  const f = new Float32Array(n * n), d = new Float32Array(n), v = new Int16Array(n), z = new Float32Array(n + 1), row = new Float32Array(n);
  for (let i = 0; i < n * n; i++) f[i] = ink[i] ? 1e6 : 0;
  const pass = (at, step) => {
    let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
    for (let q = 0; q < n; q++) row[q] = f[at + q * step];
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (row[q] + q * q - row[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e9; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + row[v[k]]; }
    for (let q = 0; q < n; q++) f[at + q * step] = d[q];
  };
  for (let x = 0; x < n; x++) pass(x, n);
  for (let y = 0; y < n; y++) pass(y * n, 1);
  return f;
}
function blur(h, n, r) {
  const o = new Float32Array(n * n);
  for (let k = 0; k < 2; k++) {
    for (let y = 0; y < n; y++) { let s = 0; for (let x = -r; x < n; x++) { s += h[y * n + Math.min(n - 1, x + r)] - (x > r ? h[y * n + x - r - 1] : 0); if (x >= 0) o[y * n + x] = s / (2 * r + 1); } }
    for (let x = 0; x < n; x++) { let s = 0; for (let y = -r; y < n; y++) { s += o[Math.min(n - 1, y + r) * n + x] - (y > r ? o[(y - r - 1) * n + x] : 0); if (y >= 0) h[y * n + x] = s / (2 * r + 1); } }
  }
  return h;
}
function bake(shapes, seed) {
  const { g, t } = sheet(), n = CELL, k = n / SPAN, slot = slots++, ox = slot % COLS * n, oy = Math.floor(slot / COLS) * n;
  const c = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d', { willReadFrequently: true });
  q.setTransform(k, 0, 0, -k, -LEFT * k, n + LOW * k); q.beginPath();
  const draw = p => { const s = p.getPoints(16); q.moveTo(s[0].x, s[0].y); for (const v of s) q.lineTo(v.x, v.y); q.closePath(); };
  for (const s of shapes) { draw(s); s.holes.forEach(draw); } q.fill('evenodd');
  const px = q.getImageData(0, 0, n, n).data, ink = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) ink[i] = +(px[i * 4 + 3] > 110);
  const d = distance(ink, n), h = new Float32Array(n * n), w = 74 * k; // the edge rounds over 74 units
  for (let i = 0; i < n * n; i++) { const e = Math.min(1, Math.sqrt(d[i]) / w); h[i] = Math.sqrt(1 - (1 - e) ** 2) * w * .5; }
  blur(h, n, 2);
  const T = Math.PI * 2 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += Math.sin((x * 1.3 + y * .7) * T + seed) * 1.15 + Math.sin((x * -.6 + y * 1.7) * T + seed * 2.1) * .95 + Math.sin((x * 2.9 + y * 2.2) * T + seed * .7) * .2; // hand glazed, so never quite flat
  const im = q.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (h[y * n + Math.min(n - 1, x + 1)] - h[y * n + Math.max(0, x - 1)]) / 2, dy = (h[Math.min(n - 1, y + 1) * n + x] - h[Math.max(0, y - 1) * n + x]) / 2, l = 1 / Math.hypot(dx, dy, 1);
    im.data[i * 4] = 127.5 - dx * l * 127.5; im.data[i * 4 + 1] = 127.5 + dy * l * 127.5; im.data[i * 4 + 2] = 127.5 + l * 127.5; im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, ox, oy); t.needsUpdate = true;
  const S = CELL * COLS;
  return (x, y) => [(ox + (x - LEFT) * k) / S, 1 - (oy + n - (y - LOW) * k) / S];
}

/** A spot on the shared texture that is perfectly even, for things with no baked surface of their own. */
const plainUV = () => { const S = COLS; return [(S - .5) / S, .5 / S]; };

// --- The letters ----------------------------------------------------------------------------------------------------
function outline(ch) {
  const t = FONT.glyphs[ch].d.split(' '), path = new THREE.ShapePath();
  for (let i = 0; i < t.length;) {
    const op = t[i++], n = () => +t[i++];
    if (op === 'M') path.moveTo(n(), n());
    else if (op === 'L') path.lineTo(n(), n());
    else if (op === 'Q') path.quadraticCurveTo(n(), n(), n(), n());
    else if (op === 'C') path.bezierCurveTo(n(), n(), n(), n(), n(), n());
  }
  return path;
}

/** One letter at 1000 units to the em, plus the points along its edge that a ball could touch. */
function glyph(ch, { dotless = false } = {}) {
  const key = ch + (dotless ? '*' : '');
  if (cache.has(key)) return cache.get(key);
  let shapes = outline(ch).toShapes(false), dot = null;
  if (ch === 'i') {
    shapes.sort((a, b) => Math.min(...a.getPoints(4).map(p => p.y)) - Math.min(...b.getPoints(4).map(p => p.y)));
    const pts = shapes[1].getPoints(10), xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    dot = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, r: (Math.max(...ys) - Math.min(...ys)) / 2 };
    if (dotless) shapes = [shapes[0]];
  }
  const geo = finish(new THREE.ExtrudeGeometry(shapes, { depth: 184, curveSegments: 10, bevelEnabled: true, bevelThickness: 10, bevelSize: 5, bevelOffset: 0, bevelSegments: 3 }), bake(shapes, ch.charCodeAt(0)));
  const edge = [];
  for (const s of shapes) {
    const p = s.getPoints(14);
    for (let i = 0; i < p.length; i++) { // fill long straight edges so the ball can't fall between two points
      const a = p[i], b = p[(i + 1) % p.length], k = Math.max(1, Math.ceil(a.distanceTo(b) / 14));
      for (let j = 0; j < k; j++) edge.push(a.x + (b.x - a.x) * j / k, a.y + (b.y - a.y) * j / k);
    }
  }
  const out = { geo, edge, dot, bare: dotless, w: FONT.glyphs[ch].w };
  cache.set(key, out);
  return out;
}

/** The drawing a letter was cut from: outlines at the front and the back, and every point and handle. Same units as its mesh. */
const drafts = new Map();
export function ends(ch, g) {
  const key = ch + (g.dot ? '.' : '') + g.edge.length; if (drafts.has(key)) return drafts.get(key);
  const seg = [], pts = [], on = [], F = 196, B = -8, t = FONT.glyphs[ch].d.split(' '), dotless = ch === 'i' && g.bare; let x = 0, y = 0, sx = 0, sy = 0, skip = false;
  const line = (ax, ay, bx, by) => { if (skip) return; seg.push([ax, ay, F, bx, by, F, 1.7, 1], [ax, ay, B, bx, by, B, 1, .38]); }, mark = (px, py, o) => { if (!skip) { pts.push(px, py, F); on.push(o); } }, arm = (ax, ay, bx, by) => { if (!skip) seg.push([ax, ay, F, bx, by, F, .9, .55]); }, post = (px, py) => { if (!skip) seg.push([px, py, B, px, py, F, .9, .3]); };
  const bend = (f, n) => { let ax = x, ay = y; for (let i = 1; i <= n; i++) { const [bx, by] = f(i / n); line(ax, ay, bx, by); ax = bx; ay = by; } };
  for (let i = 0; i < t.length;) {
    const op = t[i++], n = () => +t[i++];
    if (op === 'M') { x = sx = n(); y = sy = n(); skip = dotless && y > 560; continue; }
    if (op === 'Z') { if (Math.hypot(x - sx, y - sy) > 1) line(x, y, sx, sy); x = sx; y = sy; continue; }
    if (op === 'L') { const a = n(), b = n(); line(x, y, a, b); x = a; y = b; }
    else if (op === 'Q') { const a = n(), b = n(), c = n(), d = n(), X = x, Y = y; bend(k => { const u = 1 - k; return [u * u * X + 2 * u * k * a + k * k * c, u * u * Y + 2 * u * k * b + k * k * d]; }, 7); arm(x, y, a, b); arm(a, b, c, d); mark(a, b, 0); x = c; y = d; }
    else if (op === 'C') { const a = n(), b = n(), c = n(), d = n(), e = n(), f = n(), X = x, Y = y; bend(k => { const u = 1 - k, p = u * u * u, q = 3 * u * u * k, r = 3 * u * k * k, s = k * k * k; return [p * X + q * a + r * c + s * e, p * Y + q * b + r * d + s * f]; }, 10); arm(x, y, a, b); arm(e, f, c, d); mark(a, b, 0); mark(c, d, 0); x = e; y = f; }
    else continue;
    mark(x, y, 1); post(x, y);
  }
  const points = new THREE.BufferGeometry(); points.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); points.setAttribute('on', new THREE.BufferAttribute(new Float32Array(on), 1)); points.computeBoundingSphere();
  const out = { lines: lineGeometry(seg), points }; for (const o of Object.values(out)) o.userData.shared = true;
  drafts.set(key, out); return out;
}

/** Tidy an extrusion: drop the back nobody sees, smooth the rounded edge, and put face and sides in separate groups. */
export function finish(src, /** @type {(x: number, y: number) => number[]} */ place = plainUV, bevel = 9.5) {
  const P = src.attributes.position, N = src.attributes.normal, n = P.count, sum = new Map(), key = i => `${Math.round(P.getX(i) * 2)},${Math.round(P.getY(i) * 2)},${Math.round(P.getZ(i) * 2)}`;
  const flat = i => Math.abs(N.getZ(i)) > .999, front = [], side = [];
  src.computeBoundingBox(); const back = src.boundingBox.min.z;
  for (let i = 0; i < n; i += 3) {
    if (flat(i) && N.getZ(i) < 0) continue;
    const z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3; if (bevel && z < back + bevel && !flat(i)) continue; // the bevel against the page
    (N.getZ(i) > .4 ? front : side).push(i, i + 1, i + 2);
    if (!flat(i)) for (let j = i; j < i + 3; j++) { const k = key(j); (sum.get(k) ?? sum.set(k, []).get(k)).push(j); }
  }
  const all = front.concat(side), pos = new Float32Array(all.length * 3), nor = new Float32Array(all.length * 3), uv = new Float32Array(all.length * 2);
  all.forEach((i, o) => {
    let x = N.getX(i), y = N.getY(i), z = N.getZ(i);
    if (!flat(i)) {
      let a = 0, b = 0, c = 0;
      for (const j of sum.get(key(i))) if (x * N.getX(j) + y * N.getY(j) + z * N.getZ(j) > .7) { a += N.getX(j); b += N.getY(j); c += N.getZ(j); }
      const l = Math.hypot(a, b, c) || 1; x = a / l; y = b / l; z = c / l;
    }
    nor.set([x, y, z], o * 3); pos.set([P.getX(i), P.getY(i), P.getZ(i)], o * 3); uv.set(place(P.getX(i), P.getY(i)), o * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.addGroup(0, front.length, 0); g.addGroup(front.length, side.length, 1);
  src.dispose();
  return g;
}

/** Every letter of a heading, with springs. */
export function solidify(el, material, group, { depth = 40, lastDotless = false } = {}) {
  const size = n => parseFloat(getComputedStyle(n.parentElement).fontSize), mid = document.documentElement.clientWidth / 2, near = 1 - depth / DIST, letters = [], lines = [], zk = depth / 204;
  let fs = 0;
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
  let node, lineY = null, line;
  while ((node = walk.nextNode())) for (let i = 0, f = size(node), k = f / EM; i < node.data.length; i++) {
    const ch = node.data[i]; if (!FONT.glyphs[ch]) continue;
    range.setStart(node, i); range.setEnd(node, i + 1);
    const r = range.getClientRects()[0]; if (!r || !r.width) continue;
    const x = r.left + scrollX, base = r.top + scrollY + r.height * FONT.ascent / (FONT.ascent + FONT.descent);
    if (lineY === null || Math.abs(base - lineY) > f * .3) { lineY = base; fs = Math.max(fs, f); line = /** @type {any} */ ({ base, letters: [], fs: f }); lines.push(line); }
    const last = lastDotless && ch === 'i', g = glyph(ch, { dotless: last }), mesh = new THREE.Mesh(g.geo, material);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    // up: 0 is flat ink on the page, 1 is standing. y and z are how far it is pushed down and in.
    const L = { ch, mesh, g, k: k * near, k0: k, zk, x: mid + (x - mid) * near, x0: x, w: g.w * k * near, w0: g.w * k, mid, depth, base, up: 0, vup: 0, on: 0, y: 0, vy: 0, ty: 0, z: 0, vz: 0, tz: 0, turn: 0, vturn: 0, wait: 0 };
    if (last) L.dot = { x: L.x + g.dot.x * L.k, y: base - g.dot.y * L.k, r: g.dot.r * L.k };
    letters.push(L); line.letters.push(L); pose(L);
  }
  for (const l of lines) { l.x0 = l.letters[0].x; const e = l.letters.at(-1); l.x1 = e.x + e.w; }
  const b = el.getBoundingClientRect();
  return { el, letters, lines, fs, depth, top: b.top + scrollY, bottom: b.bottom + scrollY };
}

// The page is the wall and the letters stand towards you, so perspective would push them outwards as they rise.
// Drawing each one a touch smaller and closer to the middle keeps its face exactly where the text is.
function pose(L) {
  const m = L.mesh, up = Math.max(.012, L.up - L.z), f = 1 - L.depth * Math.min(1.2, up) / DIST;
  m.scale.set(L.k0 * f, L.k0 * f, L.zk * up);
  m.rotation.z = L.turn;
  const h = L.w0 * f / 2, c = Math.cos(L.turn), s = Math.sin(L.turn); // rock about the foot of the letter, not its left corner
  m.position.set(L.mid + (L.x0 - L.mid) * f + h - h * c, -L.base - L.y - h * s, 10 * L.zk * up);
}

/** Step the springs. Returns true while anything is still moving. */
export function stepWord(word, dt, still) {
  let busy = false;
  for (const L of word.letters) {
    if (still) { L.up = L.on; L.y = L.z = L.turn = 0; pose(L); continue; }
    if (L.wait > 0) { L.wait -= dt; busy = true; continue; }
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      L.vup += ((L.on - L.up) * 190 - L.vup * 17) * h; L.up += L.vup * h;
      L.vy += ((L.ty - L.y) * 420 - L.vy * 16) * h; L.y += L.vy * h;
      L.vz += ((L.tz - L.z) * 380 - L.vz * 18) * h; L.z += L.vz * h;
      L.vturn += (-L.turn * 260 - L.vturn * 13) * h; L.turn += L.vturn * h;
    }
    const e = Math.abs(L.on - L.up) + Math.abs(L.vup) * .1 + (Math.abs(L.ty - L.y) + Math.abs(L.vy) * .05) * .05 + Math.abs(L.tz - L.z) + Math.abs(L.vz) * .1 + Math.abs(L.turn) * 6 + Math.abs(L.vturn);
    if (e > .004) busy = true;
    pose(L);
  }
  return busy;
}

/** Where the centre of a ball of radius R sits as it rolls over a line of letters. Page coordinates, y down. */
export function tops(line, R, step = 3) {
  const pts = [];
  for (const L of line.letters) for (let i = 0; i < L.g.edge.length; i += 2) pts.push([L.x + L.g.edge[i] * L.k, L.base - L.g.edge[i + 1] * L.k]);
  pts.sort((a, b) => a[0] - b[0]);
  const x0 = pts[0][0] - R, x1 = pts.at(-1)[0] + R, out = [];
  let lo = 0;
  for (let x = x0; x <= x1; x += step) {
    while (lo < pts.length && pts[lo][0] < x - R) lo++;
    let y = Infinity;
    for (let i = lo; i < pts.length && pts[i][0] <= x + R; i++) { const d = pts[i][0] - x; y = Math.min(y, pts[i][1] - Math.sqrt(Math.max(0, R * R - d * d))); }
    out.push([x, y]);
  }
  return out;
}
