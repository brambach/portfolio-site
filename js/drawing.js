// The drawing underneath. The page is glazed letters on paper; under the paper is the blue sheet they were made from.
// One control cuts a hole and the hole can grow to the size of the window. Everything on the sheet is measured from the
// same numbers that draw the page, at the moment you're looking at it.
import * as THREE from 'three';
import { createPen, lineMaterial, view } from './pen.js';
import { ends } from './letters.js';

const SHEET = '#2144b8', PAPER = '#f3efe6', LINE = '#e6ebf6';

export function createDrawing({ wake, sound }) {
  const $ = s => document.querySelector(s), root = document.documentElement, btn = $('#draw'), notes = $('#notes'), plate = $('#plate'), under = [...document.querySelectorAll('.under')], theme = $('meta[name=theme-color]');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** @type {any} */ let stage = null; /** @type {any} */ let C = null;
  let winked = false, pen = null, hole = null, ink = null, marks = null, built = null, wiping = false;
  const s = { on: false, r: 0, v: 0, x: 0, y: 0, lens: false, t: 1, from: 0, to: 0, held: 0 };
  const far = () => Math.hypot(Math.max(s.x, innerWidth - s.x), Math.max(s.y, innerHeight - s.y)) + 60;

  function attach(st) {
    stage = st; ink = lineMaterial(LINE); pen = createPen(ink, 14000); pen.mesh.layers.set(1); pen.mesh.renderOrder = 40; pen.mesh.userData.ink = true; st.scene.add(pen.mesh);
    marks = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { view, ink: ink.uniforms.ink }, vertexShader: 'attribute float on; varying float vOn; uniform vec3 view; void main() { vOn = on; float em = length(modelViewMatrix[0].xyz) * 1000.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(em * .036, 2.6, 6.5) * view.z; }', fragmentShader: 'varying float vOn; uniform vec3 ink; void main() { vec2 p = abs(gl_PointCoord - .5) * 2.; float d = vOn > .5 ? max(p.x, p.y) : length(p), a = vOn > .5 ? step(d, .86) : smoothstep(.95, .8, d) * smoothstep(.42, .56, d); if (a < .02) discard; gl_FragColor = vec4(ink, a * (vOn > .5 ? 1. : .8)); }' });
    hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { c: { value: new THREE.Vector4() } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `
      uniform vec4 c; void main() { float d = c.z - distance(gl_FragCoord.xy, c.xy); if (d < 0.) discard;
        float k = c.z - distance(gl_FragCoord.xy - vec2(9., -15.) * c.w, c.xy), a = .42 * (1. - smoothstep(-3. * c.w, 15. * c.w, k)); // the paper's edge, throwing its shadow on the sheet
        float rim = 1. - smoothstep(.8 * c.w, 1.8 * c.w, d); gl_FragColor = mix(vec4(vec3(.02, .06, .30) * a, a), vec4(1., .99, .96, 1.), rim); }` }));
    Object.assign(hole.material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); hole.frustumCulled = false; hole.renderOrder = -100; hole.visible = false; hole.userData.hole = true; hole.layers.enableAll(); st.scene.add(hole);
  }
  // Each letter carries its own drawing: outlines front and back, and the points and handles it was drawn with.
  function build() {
    if (!C || built === C) return; built = C;
    for (const w of Object.values(C.words)) for (const l of w.letters) {
      const d = ends(l.ch, l.g), m = new THREE.Mesh(d.lines, ink), p = new THREE.Points(d.points, marks);
      for (const o of [m, p]) { o.layers.set(1); o.userData.ink = true; o.renderOrder = 20; l.mesh.add(o); }
    }
    for (const m of Object.values(C.machines)) m.drawn?.(o => { o.traverse(q => { q.layers.set(1); q.userData.ink = true; }); }, ink);
    if (wiping) stencil(true);
  }
  function stencil(on) {
    wiping = on;
    stage.scene.traverse(o => { if (!o.material || o.userData.hole) return; for (const m of [].concat(o.material)) { m.stencilWrite = on; m.stencilRef = 1; m.stencilFunc = o.userData.ink ? THREE.EqualStencilFunc : THREE.NotEqualStencilFunc; } });
  }
  const cover = () => { const c = `circle(${Math.max(0, s.r).toFixed(1)}px at ${s.x.toFixed(1)}px ${s.y.toFixed(1)}px)`; for (const u of under) u.style.clipPath = c; };

  function go(on, x, y) {
    if (!stage || !C) return; winked = true;
    if (x !== undefined) { s.x = x; s.y = y; }
    s.on = on; s.lens = false; build(); btn.setAttribute('aria-pressed', on); root.classList.toggle('drafting', on);
    if (!wiping) { root.classList.remove('drawn'); if (!on) s.r = far(); } 
    s.from = s.r; s.to = on ? far() : 0; s.t = still ? 1 : 0; sound.sheet?.(on); wake();
  }
  // --- The control. Click it and the whole sheet comes up out of the ball. Drag it and it's a loupe.
  let down = null;
  btn.addEventListener('pointerdown', e => { if (e.button) return; down = { x: e.clientX, y: e.clientY, moved: false }; btn.setPointerCapture(e.pointerId); });
  btn.addEventListener('pointermove', e => {
    if (!down) return; if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return;
    if (!down.moved) { down.moved = true; if (s.on || !C) return; build(); s.lens = true; s.r = Math.max(8, s.r); s.v = 0; s.x = e.clientX; s.y = e.clientY; root.classList.add('loupe'); }
    s.tx = e.clientX; s.ty = e.clientY - (e.pointerType === 'touch' ? 96 : 0); wake();
  });
  const up = () => { if (!down) return; const d = down; down = null; if (d.moved && s.lens) { s.lens = false; s.from = s.r; s.to = 0; s.t = 0; root.classList.remove('loupe'); wake(); } if (d.moved) btn.dataset.skip = 1; };
  btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
  btn.addEventListener('click', () => { if (btn.dataset.skip) { delete btn.dataset.skip; return; } toggle(); });
  function toggle() { const b = C?.ball ?? { x: innerWidth / 2, y: innerHeight / 2 }; go(!s.on, Math.min(innerWidth, Math.max(0, b.x)), Math.min(innerHeight, Math.max(0, b.y))); }
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea/i.test(e.target.tagName)) return; if (e.key === 'd' || e.key === 'D') toggle(); else if (e.key === 'Escape' && s.on && $('#index-list').hidden) toggle(); });

  // --- Notes: small type that follows what it measures
  const pool = new Map(); let used = new Set();
  function note(key, x, y, text, side = 'l') {
    let n = pool.get(key); if (!n) { n = document.createElement('span'); notes.append(n); pool.set(key, n); }
    used.add(key); if (n._t !== text) n.textContent = n._t = text; if (n._s !== side) n.className = n._s = side; n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (n.hidden) n.hidden = false;
  }

  // --- The plate in the corner
  const g = plate.querySelector('canvas'), q = g.getContext('2d'), times = new Float32Array(90), cells = Object.fromEntries([...plate.querySelectorAll('[data-k]')].map(e => [e.dataset.k, e])); let ti = 0, tick = 0, work = 0;
  const put = (k, t) => { if (cells[k] && cells[k]._t !== t) cells[k].textContent = cells[k]._t = t; };
  function graph() {
    const d = Math.min(2, devicePixelRatio || 1), w = g.clientWidth, h = g.clientHeight; if (!w) return; if (g.width !== Math.round(w * d)) { g.width = Math.round(w * d); g.height = Math.round(h * d); }
    q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, w, h); q.fillStyle = 'rgb(230 235 246/.9)'; const bw = w / times.length;
    for (let i = 0; i < times.length; i++) { const v = times[(ti + i) % times.length], b = Math.min(h, v / 33.4 * h); q.fillRect(i * bw, h - b, Math.max(.6, bw - 1), b); }
    q.fillStyle = 'rgb(230 235 246/.5)'; for (let x = 0; x < w; x += 6) q.fillRect(x, Math.round(h / 2), 3, 1);
  }

  return {
    attach, toggle,
    /** Once, at the start: the ball lets you see there's something under the paper. */
    wink() { if (still || winked || s.on || s.lens || s.r > 0 || !C?.ball) return; winked = true; build(); s.x = C.ball.x + C.R * 2; s.y = C.ball.y + C.R * 3; s.from = 0; s.to = C.mobile ? 74 : 132; s.t = 0; wake(); setTimeout(() => { if (s.on || s.lens || down) return; s.from = s.r; s.to = 0; s.t = 0; wake(); }, 1900); },
    /** Hold the hole open at one size, for taking pictures. */
    peek(x, y, r) { build(); s.x = s.tx = x; s.y = s.ty = y; s.from = s.to = s.r = r; s.t = 1; s.on = false; s.lens = false; }, get on() { return s.on; }, get seen() { return s.r > 0; }, get wiping() { return wiping; },
    /** Called when the page has been laid out again. */
    laid(c) { C = c; built = null; if (s.r > 0) build(); },
    /** Before the frame: how big is the hole. */
    step(dt) {
      if (!stage) return false; let busy = false;
      if (s.lens) { const k = 1 - Math.exp(-dt * 22), want = innerWidth < 821 ? 118 : 190; s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; s.v += ((want - s.r) * 210 - s.v * 20) * dt; s.r += s.v * dt; busy = true; }
      else if (s.t < 1) { s.t = Math.min(1, s.t + dt / (s.to > s.from ? .95 : .7) * (Math.abs(s.to - s.from) < 400 ? 2.4 : 1)); const t = s.t, e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; s.r = s.from + (s.to - s.from) * e; busy = true; }
      else if (s.r !== s.to) s.r = s.to;
      const full = !s.lens && s.on && s.t >= 1, open = s.r > 0 && !full;
      if (open !== wiping) stencil(open);
      hole.visible = open; const cam = stage.camera.layers; cam.set(0); if (s.r > 0) cam.enable(1); if (full) cam.disable(0);
      stage.renderer.shadowMap.autoUpdate = !full; stage.wall.visible = !full;
      if (open) { cover(); const d = stage.size.dpr; hole.material.uniforms.c.value.set(s.x * d, (stage.size.h + stage.size.over - s.y + stage.slip) * d, s.r * d, d); }
      for (const u of under) if (u.hidden === open) u.hidden = !open;
      if (root.classList.contains('drawn') !== full) { root.classList.toggle('drawn', full); theme.content = full ? SHEET : PAPER; }
      notes.style.clipPath = open ? `circle(${s.r.toFixed(1)}px at ${s.x.toFixed(1)}px ${(s.y + scrollY).toFixed(1)}px)` : ''; const show = s.r > 0; if (notes.hidden === show) notes.hidden = !show;
      return busy;
    },
    /** After the frame has been worked out: put it all on the sheet. */
    draw(i, at, ball, speed) {
      if (!(s.r > 0) || !C) return; const { run, R, vh, W } = C, y0 = scrollY - 90, y1 = scrollY + vh + 90; used = new Set(); pen.begin();
      // the whole route: solid where the ball has been, dashed where it's going, and an outline for every 26 px you scroll
      let last = -1; for (let k = 3; k < run.n; k += 3) { const y = run.y[k]; if (y < y0 || y > y1 || run.w[k]) continue; pen.line(run.x[k - 3], run.y[k - 3], run.z[k - 3], run.x[k], y, run.z[k], k <= i ? 1.5 : 1.1, k <= i ? .95 : .55); }
      const a = Math.max(0, C.p - vh * 1.1), b = Math.min(C.maxScroll, C.p + vh * 1.1); for (let p = Math.ceil(a / 26) * 26; p < b; p += 26) { const k = Math.round(run.find(p)); if (k === last || run.y[k] < y0 || run.y[k] > y1) continue; if (last >= 0 && Math.hypot(run.x[k] - run.x[last], run.y[k] - run.y[last]) < 3) continue; last = k; pen.circle(run.x[k], run.y[k], run.z[k], R, .9, k < i ? .42 : .2, 0, 22); }
      pen.circle(ball.x, ball.y, at.z, ball.r, 2, 1, 1, 40); const c = Math.cos(-at.roll), n = Math.sin(-at.roll); pen.line(ball.x - c * ball.r, ball.y - n * ball.r, at.z, ball.x + c * ball.r, ball.y + n * ball.r, at.z, 1.3, 1, 0, 1);
      const v = Math.hypot(at.vx, at.vy); if (v > 30) { const f = Math.min(150, v * .11) / v, ex = ball.x + at.vx * f, ey = ball.y + at.vy * f, h = Math.atan2(at.vy, at.vx); pen.line(ball.x, ball.y, at.z, ex, ey, at.z, 1.8, 1, 0, 1); for (const d of [2.6, -2.6]) pen.line(ex, ey, at.z, ex + Math.cos(h + d) * 9, ey + Math.sin(h + d) * 9, at.z, 1.8, 1, 0, 1); }
      const right = ball.x > W - 150; if (v > 25) note('ball', ball.x + (right ? -R * 1.6 : R * 1.6), ball.y - R * 1.7, `${Math.round(v).toLocaleString('en-US')} px/s`, right ? 'r' : 'l');
      for (const w of Object.values(C.words)) if (w.bottom > y0 && w.top < y1) word(w);
      for (const [k, m] of Object.entries(C.machines)) if (m.draft && (!m.b || (m.b.y < y1 + 200 && m.b.y + m.b.h > y0 - 200))) m.draft(pen, (key, ...r) => note(k + key, ...r), i, at);
      pen.end(); for (const [k, n] of pool) if (!used.has(k) && !n.hidden) n.hidden = true;
      times[ti] = speed.gap; ti = (ti + 1) % times.length; work += (speed.work - work) * .1;
      if (s.on && ++tick % 6 === 0) { graph(); put('sheet', speed.sheet); put('ms', `${work.toFixed(1)} ms of script a frame`); }
    },
  };
  // What each word is measured by: how wide, how deep, and the spring in whichever letter is moving most.
  function word(w) {
    const l = w.lines[0], a = l.letters[0], e = l.letters.at(-1), y = l.base - l.fs * .75 - 16, z = w.depth; if (w.letters[0].up < .5) return;
    pen.span(a.x, y, e.x + e.w, y, z, .7); note(w.el.id + a.x0 + a.ch + 'w', (a.x + e.x + e.w) / 2, y - 20, `${Math.round(e.x0 + e.w0 - a.x0)} px`, 'c');
    let m = null, big = .012; for (const q of w.letters) { const k = Math.abs(q.y) / 40 + Math.abs(q.z) + Math.abs(q.turn) * 2; if (k > big) { big = k; m = q; } }
    if (m) note('spring', m.x + m.w / 2, m.base + 12, `spring 420, damping 16, ${m.y >= 0 ? '+' : '−'}${Math.abs(m.y).toFixed(1)} px`, 'c');
  }
}
