// Psyche. 53,793 dots, one per mind, standing as two faces with a vase between them. The ball drops through the vase,
// and what was figure turns to ground. Every dot is a person from one run of the simulation: tap one and you're in their
// head, then follow what they believe back through the crowd to whoever it really happened to.
import * as THREE from 'three';

let town = null, asked = null; const heads = new Map();
/** Everybody's name, age and beliefs. Fetched once the page is up. */
export const callTown = () => asked ??= fetch('assets/minds/town.json').then(r => r.json()).then(open).catch(() => null);
function open(d) {
  const read = s => { const o = new Uint8Array(d.n); for (let i = 0; i < d.n; i++) { const c = s.charCodeAt(i); o[i] = c - (c > 92 ? 36 : 35); } return o; }, mask = new Uint16Array(d.n), at = new Uint16Array(d.n); let k = 0;
  for (let i = 0; i < d.n; i++) { const a = d.M.charCodeAt(i * 2), b = d.M.charCodeAt(i * 2 + 1); mask[i] = (a - (a > 92 ? 36 : 35)) | (b - (b > 92 ? 36 : 35)) << 6; }
  for (let i = 0; i < d.runs.length; i += 2) for (let j = 0; j < d.runs[i]; j++) at[k++] = d.runs[i + 1];
  const F = read(d.F), L = read(d.L), A = read(d.A), K = read(d.C), W = read(d.K);
  return town = { ...d, mask, who: i => ({ i, first: d.first[F[i]], last: d.last[L[i]], age: A[i], craft: d.craft[K[i]], town: d.towns[at[i]], creed: W[i] ? d.creeds[W[i] - 1] : null, died: d.D[i] }) };
}
const head = i => { const b = i >> 10; if (!heads.has(b)) heads.set(b, fetch(`assets/minds/${b}.json`).then(r => r.json())); return heads.get(b).then(d => ({ s: d.s, ...d.rows[i & 1023] })); };

const COUNT = 53793;
// Half the gap between the two faces, from forehead to throat, then around the back of the head. Units: 1 is the band's height.
const PROFILE = 'M .330 .045 C .285 .075 .262 .125 .256 .180 C .252 .220 .256 .245 .262 .268 C .270 .290 .268 .305 .256 .325 C .238 .355 .206 .392 .180 .425 C .168 .440 .172 .456 .192 .463 C .210 .468 .222 .472 .222 .484 C .222 .496 .205 .505 .199 .520 C .195 .533 .204 .543 .218 .549 C .208 .555 .200 .566 .203 .581 C .206 .597 .222 .602 .228 .615 C .234 .630 .220 .648 .218 .670 C .216 .702 .240 .722 .275 .728 C .318 .735 .352 .728 .378 .742 C .398 .755 .402 .800 .396 .850 C .390 .900 .372 .940 .350 .975 L .800 .975 C .760 .900 .752 .800 .772 .720 C .800 .620 .850 .520 .846 .390 C .842 .200 .730 .045 .560 .022 C .470 .010 .385 .018 .330 .045 Z';

export function minds(C) {
  const b = C.box('[data-machine=minds]'), { R, mobile } = C, W = b.w, H = b.h, cx = b.x + W / 2;
  // Where the faces are, painted once and read back dot by dot.
  const S = 2, c = document.createElement('canvas'); c.width = Math.ceil(W / S); c.height = Math.ceil(H / S);
  const q = c.getContext('2d', { willReadFrequently: true }), p = new Path2D(PROFILE), size = mobile ? Math.min(H * .86, W * .5 / .52) : H * .97, top = (H - size) * .5;
  for (const d of [1, -1]) { q.setTransform(d * size / S, 0, 0, size / S, W / 2 / S, top / S); q.fill(p); }
  const px = q.getImageData(0, 0, c.width, c.height).data;
  const pos = new Float32Array(COUNT * 3), kind = new Float32Array(COUNT), seed = new Float32Array(COUNT);
  const step = Math.sqrt(W * H / COUNT), hex = Math.sqrt(2 / Math.sqrt(3)) * step, rowH = hex * Math.sqrt(3) / 2;
  // A close-packed crowd, everyone a little out of line. Count out exactly 53,793 places.
  const rows = Math.round(H / rowH); let n = 0, rnd = 7; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < rows; r++) {
    const m = Math.floor((COUNT - n) / (rows - r));
    for (let k = 0; k < m; k++, n++) {
      const x = (k + .5 + (r % 2 ? .25 : -.25)) / m * W + (rand() - .5) * step * .36, y = (r + .5) / rows * H + (rand() - .5) * step * .36;
      const i = (Math.min(c.height - 1, Math.max(0, Math.floor(y / S))) * c.width + Math.min(c.width - 1, Math.max(0, Math.floor(x / S)))) * 4;
      pos[n * 3] = b.x + x; pos[n * 3 + 1] = -(b.y + y); kind[n] = px[i + 3] / 255; seed[n] = rand();
    }
  }
  // Seat people so that neighbours in the town are neighbours in the crowd: walk the seats along a curve that never jumps.
  { const key = new Uint32Array(COUNT), span = Math.max(W, H); for (let i = 0; i < COUNT; i++) { const u = pos[i * 3] - b.x, v = -pos[i * 3 + 1] - b.y, wx = Math.sin(v * .021 + 1) * 17 + Math.sin(v * .067 + u * .013) * 8 + Math.sin(u * .11 + v * .05) * 3, wy = Math.sin(u * .019 + 2) * 17 + Math.sin(u * .061 - v * .017) * 8 + Math.sin(v * .12 - u * .04) * 3; let x = Math.max(0, Math.min(1023, (u + wx) / span * 1000 + 12)) | 0, y = Math.max(0, Math.min(1023, (v + wy) / span * 1000 + 12)) | 0, d = 0; for (let s = 512; s > 0; s >>= 1) { const rx = (x & s) > 0 ? 1 : 0, ry = (y & s) > 0 ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 1023 - x; y = 1023 - y; } const t = x; x = y; y = t; } } key[i] = d; }
    const o = Uint32Array.from({ length: COUNT }, (_, i) => i).sort((p, q) => key[p] - key[q]), P = pos.slice(), K = kind.slice(); for (let i = 0; i < COUNT; i++) { const j = o[i]; pos[i * 3] = P[j * 3]; pos[i * 3 + 1] = P[j * 3 + 1]; kind[i] = K[j]; } }
  const hold = new Float32Array(COUNT), gone = new Float32Array(COUNT);
  const g = new THREE.BufferGeometry(); g.setAttribute('hold', new THREE.BufferAttribute(hold, 1)); g.setAttribute('gone', new THREE.BufferAttribute(gone, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, -(b.y + H / 2), 0), Math.hypot(W, H) / 2);
  const U = { ball: { value: new THREE.Vector3(0, 1e5, 0) }, R: { value: R }, poke: { value: new THREE.Vector4(0, 1e5, 0, 0) }, flip: { value: new THREE.Vector4(cx, -b.y, 0, 0) }, wave: { value: new THREE.Vector4(0, 0, -1, 0) }, time: { value: 0 }, size: { value: step }, dpr: { value: C.dpr }, band: { value: new THREE.Vector4(-b.y, H, C.W, 0) }, eye: { value: new THREE.Vector3(cx, -(b.y + H / 2), 1) }, seat: { value: new THREE.Vector2(cx, -(b.y + H / 2)) }, creed: { value: new THREE.Vector4(cx, -b.y, 0, 0) } };
  const vert = shadow => `
    attribute float kind, seed, hold, gone; uniform vec3 ball, eye; uniform vec2 seat; uniform vec4 creed; uniform vec4 poke, flip, wave, band; uniform float R, time, size, dpr; varying float vBlue, vLift, vY, vS;
    void main() {
      vec3 p = position; float lift = .35 + .65 * seed;
      // idle: everyone shifts their weight now and then
      lift += .5 * smoothstep(.93, 1., sin(time * (.5 + seed) + seed * 90.));
      // make way for the ball, and close up again behind it
      vec2 d = p.xy - ball.xy; float behind = max(0., d.y), l = length(vec2(d.x, d.y > 0. ? d.y * .16 : d.y));
      float push = R * 1.5 * exp(-l * l / (R * R * 2.2)) * smoothstep(R * 26., 0., behind);
      float below = smoothstep(R * 1.3, -R * 1.3, d.y); // under the ball they're nudged down, behind it only sideways
      p.xy += normalize(vec2(sign(d.x + .001) * (abs(d.x) + R * .35), -below * R * 1.1)) * push;
      lift += push / R * 1.6;
      vec2 e = p.xy - poke.xy; float k = poke.z * exp(-dot(e, e) / (poke.w * poke.w)); p.xy += normalize(e + .001) * k * poke.w * .42; lift += k * 2.2;
      // a change of mind spreads outwards from where the ball fell in
      float far = distance(position.xy, flip.xy) + (seed - .5) * 90., f = smoothstep(flip.z, flip.z - 60., far);
      float edge = 1. - min(1., abs(far - flip.z) / 90.); lift += edge * 1.6 * step(1., flip.z);
      float w = distance(position.xy, wave.xy) - wave.z; float ring = exp(-w * w / 900.) * wave.w; lift += ring * 3.; f = mix(f, 1. - f, step(0., -w) * step(.001, wave.w) * smoothstep(0., .5, wave.w));
      vBlue = mix(kind, 1. - kind, f);
      // one belief at a time: everyone who holds it stands up blue, and the rest go pale
      float said = distance(position.xy, creed.xy) + (seed - .5) * 60., c = smoothstep(creed.z, creed.z - 70., said) * creed.w; vBlue = mix(vBlue, hold, c); lift = mix(lift, .3 + hold * 1.9, c); lift += (1. - min(1., abs(said - creed.z) / 70.)) * creed.w * 1.4 * step(creed.z, 4000.);
      // and in close: the crowd spreads out around whoever you're looking at
      p.xy = seat + (p.xy - eye.xy) * eye.z; float near = smoothstep(2., 9., eye.z); vBlue = mix(vBlue, 1. - gone, near); lift = mix(lift, .8 - gone * .3, near); vLift = lift;
      float in_ = step(1.001, eye.z), y = (band.x - p.y) / band.y, fade = smoothstep(0., .085, y + (seed - .5) * .05) * smoothstep(1., .915, y + (seed - .5) * .05); fade = mix(fade, 1., smoothstep(1., 2.2, eye.z));
      float s = size * mix(1., eye.z * .82, step(1.001, eye.z)) * (.86 + .16 * lift) * mix(.94, 1.04, vBlue) * fade;
      ${shadow ? 'p.xy += vec2(.42, -.55) * size * (.35 + lift * .75) * mix(1., eye.z * .55, step(1.001, eye.z)); p.z = 1.; s *= 1.25;' : 'p.z = 3. + lift * size;'}
      vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = s * dpr; vS = in_ * s / band.y; vY = mix(.5, (band.x - p.y) / band.y, in_);
    }`;
  const mat = shadow => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: vert(shadow), fragmentShader: shadow ? `
    varying float vBlue, vLift, vY, vS; void main() { float edge = vY + (gl_PointCoord.y - .5) * vS; edge = smoothstep(0., .07, edge) * smoothstep(1., .93, edge); float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.11, .16, .47, .34 * smoothstep(1., .25, r) * edge); }` : `
    varying float vBlue, vLift, vY, vS; void main() {
      float edge = vY + (gl_PointCoord.y - .5) * vS; edge = smoothstep(0., .07, edge) * smoothstep(1., .93, edge);
      vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard;
      vec3 n = vec3(p.x, -p.y, sqrt(1. - r)); float l = max(0., dot(n, normalize(vec3(-.5, .65, .75))));
      vec3 c = mix(mix(vec3(.80, .79, .80), vec3(1., .995, .97), l), mix(vec3(.05, .10, .40), vec3(.13, .28, .80), l), vBlue);
      c += pow(max(0., dot(n, normalize(vec3(-.42, .55, .95)))), 18.) * mix(.05, .5, vBlue);
      gl_FragColor = vec4(c, smoothstep(1., mix(.72, .95, clamp(vS * 12., 0., 1.)), r) * edge);
    }` });
  const a = new THREE.Points(g, mat(true)), d = new THREE.Points(g, mat(false)); a.renderOrder = 1; d.renderOrder = 2; C.group.add(a, d);
  let poke = 0, wt = 9;

  const pale = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, ink: { value: new THREE.Color(.9, .92, .96) } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: `
    attribute float kind, seed, hold; uniform vec3 eye; uniform vec2 seat; uniform vec4 creed, band; uniform float size, dpr; varying float vA, vY, vS; void main() { vec3 p = position; p.xy = seat + (p.xy - eye.xy) * eye.z; float y = (band.x - p.y) / band.y; vA = mix(kind, hold, creed.w) * smoothstep(0., .08, y) * smoothstep(1., .92, y); gl_Position = projectionMatrix * viewMatrix * vec4(p.xy, 3., 1.); float s = size * mix(1., eye.z * .82, step(1.001, eye.z)); gl_PointSize = s * dpr; vY = y; vS = s / band.y; }`, fragmentShader: `
    uniform vec3 ink; uniform vec3 eye; varying float vA, vY, vS; void main() { float edge = vY + (gl_PointCoord.y - .5) * vS; edge = smoothstep(0., .07, edge) * smoothstep(1., .93, edge); float r = length(gl_PointCoord - .5) * 2., w = clamp(1. / eye.z, .035, 1.), a = eye.z < 2. ? smoothstep(.8, .4, r) * (.12 + vA * .75) : smoothstep(1., 1. - w * .6, r) * smoothstep(1. - w * 2.4, 1. - w * 1.4, r) * step(.001, vA + .4); gl_FragColor = vec4(ink, a * edge); }` }));
  pale.frustumCulled = false; pale.renderOrder = 12;
  // --- Going in
  const el = document.querySelector('[data-machine=minds]'), card = document.querySelector('.mind'), names = document.querySelector('.names'), tag = document.querySelector('.tag'), list = document.querySelector('.creeds'), Q = s => card.querySelector(s), aim = mobile ? [W * .5, H * .2] : [W * .3, H * .5], ZOOM = Math.min(46, (mobile ? 74 : 104) / step);
  const me = C.keep.mind ??= { i: -1, z: 1, x: cx, y: b.y + H / 2, path: [], creed: -1 }; me.i = me.last = -1; me.z = 1; me.x = cx; me.y = b.y + H / 2; card.hidden = tag.hidden = true; names.replaceChildren(); el.classList.remove('in'); Object.assign(card.style, mobile ? { top: `${b.y + H * .36}px`, maxHeight: `${H * .62}px` } : { top: `${b.y + H / 2}px`, maxHeight: `${H - 70}px` }); let fly = null, stay = null, over = -1;
  let few = [], rings = [];
  const X = i => pos[i * 3], Y = i => -pos[i * 3 + 1], spot = (x, y) => [b.x + aim[0] * me.k + (1 - me.k) * W / 2 + (x - me.x) * me.z, b.y + aim[1] * me.k + (1 - me.k) * H / 2 + (y - me.y) * me.z]; me.k = me.z > 1 ? 1 : 0;
  const nearest = (px, py) => { const [ox, oy] = spot(me.x, me.y), x = me.x + (px - ox) / me.z, y = me.y + (py - oy) / me.z; let best = 1e9, k = 0; for (let i = 0; i < COUNT; i++) { const d = (X(i) - x) ** 2 + (Y(i) - y) ** 2; if (d < best) { best = d; k = i; } } return k; };
  /** Fly there the way a camera would: pull back until both ends are in view, then drop in. */
  function go(x, y, z) {
    const d = Math.hypot(x - me.x, y - me.y), far = Math.min(Math.log(me.z), Math.log(z), Math.max(0, Math.log(Math.max(1, (W * (mobile ? .8 : .5)) / Math.max(1, d))))), a = Math.log(me.z), e = Math.log(z), dip = z > 1 && me.z > 1 ? Math.max(0, Math.min(a, e) - far) : 0, n = 60, sum = [0];
    const lz = t => { const q = t * t * (3 - 2 * t); return a + (e - a) * q - dip * Math.sin(Math.PI * t) ** 1.5; }; for (let i = 1; i <= n; i++) sum.push(sum[i - 1] + 1 / Math.exp(lz((i - .5) / n)));
    fly = { t: 0, T: C.still ? .001 : (z === 1 || me.z === 1 ? 1.15 : .7 + dip * .42), x0: me.x, y0: me.y, x, y, lz, sum, n, k0: me.k, k1: z > 1 ? 1 : 0 }; names.replaceChildren(); C.wake();
  }
  const place = () => { if (mobile) return; const h = card.offsetHeight / 2, y = scrollY; card.style.top = `${Math.max(b.y + h + 16, Math.min(b.y + H - h - 16, Math.max(y + h + 72, y + C.vh / 2)))}px`; };
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  /** Open a head. On the way back along a chain, show that person's telling of it rather than whatever else they believe. */
  async function visit(i, on = null) {
    const T = town ?? await callTown(); if (!T) return; clearTimeout(stay); const p = T.who(i), h = await head(i); me.last = on ? me.i : -1; me.i = i; el.classList.add('in'); over = -1; tag.hidden = true;
    const c = on?.c ?? h.c ?? [], say = on?.s ?? h.s, k = on?.k ?? 0, [, , line, year] = c[k] ?? [], up = c[k + 1], end = c.at(-1);
    Q('h3').textContent = `${p.first} ${p.last}`; const job = p.craft === 'child' ? '' : `, ${p.craft}`;
    Q('.is').textContent = p.died > 0 ? `Died in year ${p.died}, at ${p.age}${job && `. ${p.craft.replace(/^./, x => x.toUpperCase())}`} in ${p.town}.` : p.died < 0 ? `Gone from ${p.town}, but not forgotten.` : `${p.age}${job} in ${p.town}`;
    Q('.creed').hidden = k > 0; Q('.creed').textContent = p.creed ? `“${p.creed}.”` : 'Holds no core belief yet.';
    Q('.trail').innerHTML = k ? c.slice(0, k + 1).map((x, j) => `<li>${j === k ? `<b>${esc(x[1])}</b>` : esc(x[1])}</li>`).join('') : '';
    Q('.why').innerHTML = line === undefined ? '' : `<p>${up ? `${k ? 'Had it' : `${esc(p.first)} had that`} from ${esc(up[1])}, in year ${year}:` : `${k ? 'Lived it' : `${esc(p.first)} lived it`}, ${year > 0 ? `in year ${year}` : `${1 - year} years before the story starts`}:`}</p><p class="said">${esc(say[line])}</p>`;
    const go_ = () => walk({ c, s: say, k: k + 1 }), n = Q('.back'); n.hidden = !up; n.onclick = go_; if (up) n.textContent = k ? `On to ${up[1]}` : c.length > 2 ? `Follow it back to ${end[1]}` : `Ask ${up[1]}`;
    const m = h.m ?? []; Q('.fades').innerHTML = m.length ? `<h4>${p.died ? `What’s left of ${esc(p.first)}` : `What ${esc(p.first)} remembers`}</h4>` + m.map(([q, yr, a, from]) => `<p style="--k:${(.16 + a / 100 * .84).toFixed(2)}">${esc(h.s[q])}<i>${from ? `from ${esc(from)}, ` : ''}${yr > 0 ? `year ${yr}` : 'before the story'}${a < 22 ? ', nearly gone' : ''}</i></p>`).join('') : '';
    Q('.did').innerHTML = k ? '' : h.a ? `<h4>What ${esc(p.first)} did, and why</h4><p>Year ${h.a[0]}. ${esc(h.s[h.a[1]])}</p>${h.a.slice(2).map(q => `<p class="because">${esc(h.s[q])}</p>`).join('')}` : h.g ? `<h4>A grudge</h4><p>${esc(h.s[h.g[0]])}.</p><p class="because">${esc(h.s[h.g[1]])}</p>` : '';
    go(X(i), Y(i), ZOOM); card.hidden = false; card.scrollTop = 0; place(); C.note(12 - k * 2, .7);
    if (k && up && !C.still) stay = setTimeout(() => { if (el.classList.contains('in')) go_(); }, 3300);
  }
  const walk = on => { while (on.k < on.c.length && on.c[on.k][0] < 0) on.k++; if (on.k < on.c.length) visit(on.c[on.k][0], on); };
  function leave() { if (!el.classList.contains('in')) return; clearTimeout(stay); el.classList.remove('in'); card.hidden = true; me.i = -1; me.last = -1; names.replaceChildren(); go(cx, b.y + H / 2, 1); C.wake(); }
  function believe(k) {
    me.creed = me.creed === k ? -1 : k; [...list.querySelectorAll('button')].forEach((n, j) => n.setAttribute('aria-pressed', String(j === me.creed))); leave();
    if (me.creed >= 0 && town) { few = []; for (let i = 0; i < COUNT; i++) if ((hold[i] = town.mask[i] >> k & 1) && few.length < 41) few.push(i); rings = [];
      if (few.length < 41) {
        const fit = all => { const xs = all.map(X), ys = all.map(Y), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2; return { all, x, y, r: Math.max(...all.map(k => Math.hypot(X(k) - x, Y(k) - y))) + (mobile ? 9 : 13) }; };
        for (const i of few) { let c = fit([i]), k; while ((k = rings.findIndex(q => Math.hypot(q.x - c.x, q.y - c.y) < q.r + c.r + 12)) >= 0) c = fit([...c.all, ...rings.splice(k, 1)[0].all]); rings.push(c); }
      }
      g.attributes.hold.needsUpdate = true; U.creed.value.z = 0; U.creed.value.w = 1; }
    if (me.creed >= 0 && b.y + H - scrollY < C.vh * .5) scrollTo({ top: b.y + H - C.vh * .74, behavior: C.still ? 'auto' : 'smooth' }); // on a phone the crowd is above the list, so bring it back into view
    C.note(4 + k, .8); C.wake();
  }
  el.onclick = e => { const k = nearest(e.pageX, e.pageY); visit(k); };
  Q('.shut').onclick = leave; card.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); leave(); } };
  document.querySelector('#start').onclick = async () => { const T = town ?? await callTown(); if (T) { me.star = ((me.star ?? -1) + 1) % T.star.length; visit(T.star[me.star]); el.scrollIntoView({ block: 'center', behavior: C.still ? 'auto' : 'smooth' }); } };
  [...list.querySelectorAll('button')].forEach((n, k) => { n.onclick = async () => { town ?? await callTown(); believe(k); }; }); if (me.creed >= 0) { const k = me.creed; me.creed = -1; believe(k); U.creed.value.z = 1e4; }
  const bury = () => { if (town) { for (let i = 0; i < COUNT; i++) gone[i] = +(town.D[i] !== 0); g.attributes.gone.needsUpdate = true; } }; bury(); if (!town) (window.requestIdleCallback ?? setTimeout)(() => callTown().then(bury));
  function label() {
    if (me.z < 5 || !town) return; const r = Math.max(aim[0], W - aim[0]) / me.z, near = []; for (let i = 0; i < COUNT; i++) { const x = X(i) - me.x, y = Y(i) - me.y; const v = (spot(X(i), Y(i))[1] - b.y) / H; if (Math.abs(x) < r && v > .06 && v < .9) near.push([x * x + y * y, i]); }
    near.sort((p, q) => p[0] - q[0]); const z = step * me.z, bare = ([, i]) => !near.some(([, j]) => j !== i && Math.hypot(Math.max(0, Math.abs(X(j) - X(i)) * me.z - 17), (Y(j) - Y(i)) * me.z - z * .44 - 10) < z * .41 + 5); // a name only goes where it isn't on top of somebody else
    names.replaceChildren(...near.slice(0, mobile ? 26 : 90).filter(bare).map(([, i]) => { const n = document.createElement('span'), w = town.who(i), [x, y] = spot(X(i), Y(i)); n.textContent = w.first; if (i === me.i) n.className = 'on'; else if (w.died) n.className = 'gone'; n.style.transform = `translate(${x}px,${y + step * me.z * .44}px)`; return n; }));
  }
  // ink on the page itself: a ring round whoever you're visiting, and the thread to the last person who told them
  const thread = nib => {
    if (me.creed >= 0 && me.z < 1.4) { const { x: fx, y: fy, z, w } = U.creed.value; for (const c of rings) { const t = Math.min(1, Math.max(0, (z - Math.hypot(c.x - fx, -c.y - fy)) / 500)); if (t > 0) nib.circle(...spot(c.x, c.y), 9, c.r + 40 * (1 - t) ** 3, 1.8, t * w * (1.4 - me.z) / .4, 0, 60); } } // hardly anybody: ring them, or you'd never find them
    if (me.z < 1.4 || me.i < 0) return; const r = step * me.z * .42, [x, y] = spot(X(me.i), Y(me.i)), a = Math.min(1, (me.z - 1.4) / 3);
    nib.circle(x, y, 9, r * 1.14, 2.4, a, 0, 44); if (me.last >= 0 && me.last !== me.i) { const [u, w] = spot(X(me.last), Y(me.last)), lo = b.y + H * .05, hi = b.y + H * .95, cut = v => Math.abs(w - y) < 1 ? 0 : (v - y) / (w - y), t = w < lo ? cut(lo) : w > hi ? cut(hi) : 1; if (t > 0) nib.line(x, y, 9, x + (u - x) * t, y + (w - y) * t, 9, 2, a * .9); if (t === 1) nib.circle(u, w, 9, Math.max(4, r * 1.14), 1.6, a, 0, 30); }
  };
  return {
 b, cx, ambient: true, thread,
    drawn(add) { add(pale); C.group.add(pale); },
    /** On the drawing: who told whom. A line from a sample of people to the person beside them in the record. */
    draft(pen, note) {
      const [x, y] = me.z > 1.01 ? spot(me.x, me.y) : [0, 0]; if (me.z > 1.4) { note('z', x, y + step * me.z * .5 + 26, `${me.z.toFixed(1)}x, dot ${me.i.toLocaleString('en-US')} of 53,793`, 'c'); thread(pen); }
      else note('n', b.x + W / 2, b.y + 14, '53,793 points, 1 draw call', 'c');
    },
    visit, walkBack: () => Q('.back').click(), leave, believe,
    density(d) { U.dpr.value = d; },
    update(i, t, dt, o) {
      U.time.value = C.still ? 0 : t; U.ball.value.set(o.x, C.still ? 1e5 : -o.y, o.z);
      const f = C.still ? 0 : C.run.part('vase', 'vaseEnd', i); U.flip.value.set(cx, -(b.y + H * .12), f > 0 ? f * Math.hypot(W / 2, H) * 1.16 : 0, 0);
      const P = C.pointer, near = P.on && !P.taken && P.y > b.y && P.y < b.y + H; poke += ((near ? 1 : 0) - poke) * Math.min(1, dt * 8);
      const v = U.poke.value; if (near) { v.x += (P.x - v.x) * Math.min(1, dt * 14); v.y += (-P.y - v.y) * Math.min(1, dt * 14); } v.z = poke; v.w = mobile ? 34 : 58;
      // the camera
      let y0 = scrollY; if (el.classList.contains('in') && (b.y > y0 + C.vh + 40 || b.y + H < y0 - 40)) leave();
      if (fly) { fly.t = Math.min(1, fly.t + dt / fly.T); const q = fly.t < .5 ? 2 * fly.t ** 2 : 1 - (2 - 2 * fly.t) ** 2 / 2, j = q * fly.n, a = Math.min(fly.n - 1, Math.floor(j)), s = (fly.sum[a] + (fly.sum[a + 1] - fly.sum[a]) * (j - a)) / fly.sum[fly.n]; me.z = Math.exp(fly.lz(q)); me.x = fly.x0 + (fly.x - fly.x0) * s; me.y = fly.y0 + (fly.y - fly.y0) * s; me.k = fly.k0 + (fly.k1 - fly.k0) * q; if (fly.t >= 1) { me.x = fly.x; me.y = fly.y; me.z = Math.exp(fly.lz(1)); if (me.z < 1.01) me.z = 1; fly = null; label(); } }
      { const [sx, sy] = spot(me.x, me.y); U.eye.value.set(me.x, -me.y, me.z); U.seat.value.set(sx, -sy); if (me.z > 1.01) { U.ball.value.set(0, 1e5, 0); v.z = 0; } }
      const cr = U.creed.value; if (me.creed >= 0) cr.z = C.still ? 1e4 : cr.z + dt * 1500; else cr.w = Math.max(0, cr.w - dt * 4);
      // who's under the pointer
      if (near && me.z === 1 && town && !C.still && P.x > b.x && P.x < b.x + W) { const k = nearest(P.x, P.y); if (k !== over) { over = k; const w = town.who(k); tag.textContent = `${w.first} ${w.last}, ${w.age}`; } tag.hidden = false; tag.style.transform = `translate(${P.x}px,${P.y - 34}px)`; } else if (!tag.hidden) tag.hidden = true;
      wt += dt; U.wave.value.z = wt * 620; U.wave.value.w = Math.max(0, Math.min(1, 2.2 - wt * 1.1));
      return !C.still || !!fly;
    },
  };
}
