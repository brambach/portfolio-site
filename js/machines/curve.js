// easeprint. The track is a cubic-bezier: pull a handle and the track, the numbers and everything riding on it change.
// Underneath, your curve races a real spring. Pull the spring's ball and let go. A bezier can't do that, so it copies
// out as linear(), which is what the extension does too.
import * as THREE from 'three';
import { layRails } from '../rails.js';

const K = 210, D = 9.5; // the spring: stiffness and damping, mass 1
/** How the spring gets from 0 to 1, as CSS can say it. */
export function springCSS() {
  const w = Math.sqrt(K - D * D / 4), f = t => 1 - Math.exp(-D / 2 * t) * (Math.cos(w * t) + D / 2 / w * Math.sin(w * t)); let end = 0; for (let t = 0; t < 3; t += .01) if (Math.abs(f(t) - 1) > .004) end = t; const T = Math.ceil(end * 20) / 20, n = 26, p = []; for (let i = 0; i <= n; i++) p.push(+f(T * i / n).toFixed(3)); p[n] = 1;
  return { css: `linear(${p.join(', ')})`, ms: Math.round(T * 1000), f };
}
const SPRING = springCSS();

export function curve(C) {
  const b = C.box('[data-machine=curve]'), { R, mat, mobile } = C, el = document.querySelector('[data-machine=curve]'), grips = [...el.querySelectorAll('.grip')], code = document.querySelector('#bezier'), race = C.box('.race'), pull = document.querySelector('.pull');
  const box = { x: b.x + b.w * (mobile ? .06 : .16), y: b.y + b.h * (mobile ? .08 : .16), w: 0, h: 0 }; box.w = b.x + b.w - R * 1.4 - box.x; box.h = b.y + b.h - R * 4 - box.y;
  const v = C.keep.curve ??= [.62, .02, .18, 1];
  const at = t => { const u = 1 - t, a = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [box.x + box.w * (a * v[0] + c * v[2] + d), box.y + box.h * (a * v[1] + c * v[3] + d)]; };
  const solve = x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2, u = 1 - m; 3 * u * u * m * v[0] + 3 * u * m * m * v[2] + m * m * m < x ? lo = m : hi = m; } return (at(lo)[1] - box.y) / box.h; };
  const g = new THREE.Group(); C.group.add(g); const z = C.z, rod = new THREE.CylinderGeometry(1, 1, 1, 10), orb = new THREE.SphereGeometry(1, 30, 22);
  const knobs = [0, 1].map(() => { const k = new THREE.Mesh(orb, mat.knob); k.scale.setScalar(R * .46); k.castShadow = true; g.add(k); const s = new THREE.Mesh(rod, mat.rod); s.castShadow = true; g.add(s); return { k, s, r: R * .46, v: 0 }; });

  // --- The race: two rails, two balls. The top one goes by your curve, the bottom one hangs on a spring.
  const lr = R * (mobile ? 1.05 : .92), x0 = race.x + lr + 2, x1 = race.x + race.w - lr - 2, rows = [race.y + race.h * .2, race.y + race.h * .72], home = x0 + (x1 - x0) * .62;
  const mesh = (geo, m, sx, sy, sz, x, y, zz) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, -y, zz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const y of rows) { const r = mesh(rod, mat.rod, R * .1, x1 - x0 + lr * 2, R * .1, (x0 + x1) / 2, y, z); r.rotation.z = Math.PI / 2; for (const x of [x0 - lr, x1 + lr]) { const p = mesh(rod, mat.rod, R * .13, z, R * .13, x, y, z / 2); p.rotation.x = Math.PI / 2; } }
  const curveBall = mesh(orb, mat.bead, lr, lr, lr, x0, rows[0], z), springBall = mesh(orb, mat.knob, lr, lr, lr, home, rows[1], z); for (const x of [x0, x1]) mesh(orb, mat.bone, lr * .3, lr * .3, lr * .3, x, rows[0], z);
  // the coil, wound again every time it stretches
  const TURNS = 11, SEG = TURNS * 14, SIDE = 7, cp = new Float32Array((SEG + 1) * (SIDE + 1) * 3), cn = cp.slice(), idx = []; for (let i = 0; i < SEG; i++) for (let j = 0; j < SIDE; j++) { const a = i * (SIDE + 1) + j, c = a + SIDE + 1; idx.push(a, c, a + 1, c, c + 1, a + 1); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('normal', new THREE.BufferAttribute(cn, 3)); cg.setIndex(idx); const coil = new THREE.Mesh(cg, mat.rod); coil.castShadow = coil.receiveShadow = true; coil.frustumCulled = false; g.add(coil);
  function wind(a, c) {
    const L = Math.max(4, c - a), rr = lr * .62 * Math.min(1.12, Math.max(.8, (home - x0) / L) ** .22), w = lr * .1; let o = 0;
    for (let i = 0; i <= SEG; i++) { const u = i / SEG, q = u * TURNS * Math.PI * 2, e = Math.min(1, u * 14, (1 - u) * 14), r = rr * (.25 + .75 * e), cx = a + L * u, cy = Math.cos(q) * r, cz = Math.sin(q) * r, tx = L / (TURNS * Math.PI * 2 * rr), l = Math.hypot(tx, 1), nx = 0, ny = Math.cos(q), nz = Math.sin(q), bx = 1 / l, by = -tx / l * -Math.sin(q), bz = -tx / l * Math.cos(q);
      for (let j = 0; j <= SIDE; j++, o += 3) { const s = j / SIDE * Math.PI * 2, c1 = Math.cos(s), s1 = Math.sin(s); cn[o] = nx * c1 + bx * s1; cn[o + 1] = ny * c1 + by * s1; cn[o + 2] = nz * c1 + bz * s1; cp[o] = cx + cn[o] * w; cp[o + 1] = -rows[1] + cy + cn[o + 1] * w; cp[o + 2] = z + cz + cn[o + 2] * w; } }
    cg.attributes.position.needsUpdate = cg.attributes.normal.needsUpdate = true;
  }
  const sp = { x: home, v: 0, held: null }; let run = null, trace = [], clock = 0;
  const fire = () => { run = { t: 0 }; if (!sp.held) { sp.x = x0 + lr * 1.4; sp.v = 0; } trace = []; clock = 0; C.wake(); };
  Object.assign(pull.style, { left: 0, top: `${rows[1] - race.y - 30}px` }); const move = () => { pull.style.transform = `translateX(${sp.x - race.x - 30}px)`; };
  pull.onpointerdown = e => { pull.setPointerCapture(e.pointerId); pull.classList.add('held'); sp.held = { dx: sp.x - e.clientX, x: sp.x, t: performance.now() }; sp.want = sp.x; C.wake(); };
  pull.onpointermove = e => { if (!sp.held) return; sp.want = Math.max(x0 + lr * 1.2, Math.min(x1, e.clientX + sp.held.dx)); C.wake(); };
  pull.onpointerup = pull.onpointercancel = () => { if (!sp.held) return; sp.held = null; pull.classList.remove('held'); trace = []; clock = 0; C.note(9, .7); C.wake(); };
  pull.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); sp.x = d < 0 ? x0 + lr * 1.4 : x1; sp.v = 0; trace = []; clock = 0; C.wake(); } };
  document.querySelector('#race').onclick = fire;

  let track = null; const Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3();
  function draw(quick) {
    const r = C.run;
    if (r.marks.curveEnd) { // bend the part of the run that lives here
      const a = r.marks.curve, e = r.marks.curveEnd; for (let i = a; i <= e; i++) { const p = at((i - a) / (e - a)); r.x[i] = p[0]; r.y[i] = p[1]; }
      if (track) { track.traverse(o => { if (o.isMesh && o.geometry.type === 'TubeGeometry') o.geometry.dispose(); }); g.remove(track); }
      track = new THREE.Group(); g.add(track); layRails({ x: r.x, y: r.y, z: r.z, rails: [{ a, b: e, side: 1, pins: true }] }, mat.rod, track, R);
      if (r.s && !quick) r.settle(C.vh, C.maxScroll);
    }
    const ends = [[0, 0], [1, 1]];
    knobs.forEach(({ k, s }, i) => {
      const kx = box.x + box.w * v[i * 2], ky = box.y + box.h * v[i * 2 + 1], ex = box.x + box.w * ends[i][0], ey = box.y + box.h * ends[i][1], kz = z + R * 1.5;
      k.position.set(kx, -ky, kz); V.set(kx - ex, -(ky - ey), kz - z); const l = V.length(); s.scale.set(R * .055, l, R * .055); s.position.set((kx + ex) / 2, -(ky + ey) / 2, (kz + z) / 2); s.quaternion.setFromUnitVectors(Y, V.normalize());
      grips[i].style.transform = `translate(${kx - b.x - 22}px,${ky - b.y - 22}px)`;
    });
    code.textContent = `cubic-bezier(${v.map(n => +n.toFixed(2)).join(', ')})`;
    C.wake();
  }
  const set = (i, x, y) => { const a = Math.round(v[i * 2] * 20), c = Math.round(v[i * 2 + 1] * 20); v[i * 2] = Math.min(1, Math.max(0, x)); v[i * 2 + 1] = Math.min(1.16, Math.max(-.16, y)); if (a !== Math.round(v[i * 2] * 20) || c !== Math.round(v[i * 2 + 1] * 20)) C.note(4 + Math.round(v[i * 2 + 1] * 8), .25); draw(true); };
  // Let go of a handle and the word itself plays your curve, a letter at a time. Then the race runs.
  const perform = () => { const w = C.words.easeprint; C.play = { t: 0 }; void w; C.run.settle(C.vh, C.maxScroll); fire(); };
  grips.forEach((el, i) => {
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); el.classList.add('held'); knobs[i].v = 90; e.preventDefault(); el.focus({ preventScroll: true }); C.wake(); };
    el.onpointermove = e => { if (el.hasPointerCapture(e.pointerId)) set(i, (e.clientX + scrollX - box.x) / box.w, (e.clientY + scrollY - box.y) / box.h); };
    el.onpointerup = el.onpointercancel = () => { if (el.classList.contains('held')) perform(); el.classList.remove('held'); };
    el.onkeydown = e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key]; if (d) { e.preventDefault(); set(i, v[i * 2] + d[0], v[i * 2 + 1] + d[1]); } };
    el.onkeyup = e => { if (/^Arrow/.test(e.key)) perform(); };
  });
  wind(x0 - lr, home - lr); move(); let seen = false;
  const BEZ = .72, all = { x: Math.min(b.x, race.x), y: Math.min(b.y, race.y) };
  return {
    b: { x: all.x, y: all.y, w: 1, h: Math.max(b.y + b.h, race.y + race.h) - all.y }, box, at, draw, spring: SPRING,
    update(i, t, dt) {
      let busy = false; if (C.still) return false;
      if (!seen && race.y + race.h * .8 < scrollY + C.vh) { seen = true; fire(); }
      for (const k of knobs) { const w = k === knobs[0] ? grips[0] : grips[1], want = R * (w.classList.contains('held') ? .6 : .46); k.v += ((want - k.r) * 420 - k.v * 20) * dt; k.r += k.v * dt; k.k.scale.setScalar(k.r); if (Math.abs(k.v) > .5) busy = true; }
      const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; for (let q = 0; q < n; q++) { if (sp.held) { const was = sp.x; sp.x += (sp.want - sp.x) * Math.min(1, h * 40); sp.v = sp.v * .8 + (sp.x - was) / h * .2; } else { sp.v += ((home - sp.x) * K - sp.v * D) * h; sp.x += sp.v * h; const lo = x0 + lr * 1.05; if (sp.x < lo) { sp.x = lo; sp.v = Math.abs(sp.v) * .4; } if (sp.x > x1) { sp.x = x1; sp.v = -Math.abs(sp.v) * .4; } } }
      const moving = sp.held || Math.abs(sp.v) > .6 || Math.abs(sp.x - home) > .2; if (moving) { busy = true; springBall.position.x = sp.x; springBall.rotation.z = -sp.x / lr; wind(x0 - lr, sp.x - lr * .9); move(); clock += dt; if (clock < 2.2) trace.push([clock, sp.x]); }
      if (run) { run.t += dt; const u = Math.min(1, run.t / BEZ); curveBall.position.x = x0 + (x1 - x0) * solve(u); curveBall.rotation.z = -curveBall.position.x / lr; busy = true; if (u >= 1 && run.t > BEZ + .75) { run = { back: 1, t: 0 }; } }
      if (run?.back) { const u = Math.min(1, run.t / BEZ); curveBall.position.x = x1 - (x1 - x0) * solve(u); curveBall.rotation.z = -curveBall.position.x / lr; if (u >= 1) run = null; busy = true; }
      if (C.play) { const p = C.play; p.t += dt; const w = C.words.easeprint; let on = false; w.letters.forEach((l, k) => { const u = (p.t - k * .055) / BEZ; if (u > 0 && u < 2.1) { on = true; const q = u < 1 ? solve(u) : u < 1.1 ? 1 : 1 - solve(Math.min(1, u - 1.1)); l.ty = -q * w.fs * .3; } }); if (!on && p.t > .3) C.play = null; busy = true; }
      return busy;
    },
    draft(pen, note, i) {
      // the control polygon, the box it lives in, and how fast you'd be going at every moment
      const P = (x, y) => [box.x + box.w * x, box.y + box.h * y], hz = z + R * 1.5; pen.rect(box.x, box.y, box.w, box.h, 2, 1, .5, 5); const pts = [P(0, 0), P(v[0], v[1]), P(v[2], v[3]), P(1, 1)];
      pen.line(...pts[0], z, ...pts[1], hz, 1.6, 1); pen.line(...pts[2], hz, ...pts[3], z, 1.6, 1); pen.line(...pts[1], hz, ...pts[2], hz, 1, .4, 5); for (const k of [1, 2]) pen.circle(...pts[k], hz, knobs[k - 1].r, 1.8, 1, 1); for (const k of [0, 3]) pen.circle(...pts[k], z, 5, 1.4, 1, 0, 14);
      let was = P(0, 0); for (let k = 1; k <= 60; k++) { const p = at(k / 60); pen.line(...was, z, ...p, z, 2.2, 1); was = p; }
      let top = 0; const sl = []; for (let k = 0; k < 60; k++) { const s = (solve((k + 1) / 60) - solve(k / 60)) * 60; sl.push(s); top = Math.max(top, Math.abs(s)); } const by = box.y + box.h, hgt = box.h * .32; for (let k = 1; k < 60; k++) pen.line(box.x + box.w * (k - .5) / 60, by - sl[k - 1] / top * hgt, 2, box.x + box.w * (k + .5) / 60, by - sl[k] / top * hgt, 2, 1.1, .7);
      note('a', pts[1][0] + R, pts[1][1] - R * 1.4, `${v[0].toFixed(2)}, ${v[1].toFixed(2)}`); note('b', pts[2][0] - R, pts[2][1] + R * .7, `${v[2].toFixed(2)}, ${v[3].toFixed(2)}`, 'r'); note('v', box.x + 8, by - 20, `speed, ${top.toFixed(1)}x average at its fastest`);
      for (const [y, x] of [[rows[0], curveBall.position.x], [rows[1], sp.x]]) { pen.line(x0 - lr, y, z, x1 + lr, y, z, 1.2, .8); pen.circle(x, y, z, lr, 1.8, 1, y === rows[1] ? 1 : 0); }
      for (let k = 0, o = null; k <= 132; k++) { const u = k / 132, p = [x0 - lr + (sp.x - x0 + lr * .1) * u, rows[1] - Math.cos(u * TURNS * Math.PI * 2) * lr * .62]; if (o) pen.line(...o, z, ...p, z, 1.3, .95); o = p; }
      const th = rows[1] + lr * 1.35; for (let k = 1; k < trace.length; k++) pen.line(trace[k - 1][1], th + trace[k - 1][0] * 15, 2, trace[k][1], th + trace[k][0] * 15, 2, 1.3, .9); note('s', x1 + lr, rows[1] - lr - 24, `k ${K}, c ${D}, x ${Math.round(sp.x - home)} px, v ${Math.round(sp.v)} px/s`, 'r');
    },
  };
}
