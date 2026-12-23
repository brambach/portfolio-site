// Benchmark Motion. A swing you can hold: pull the orange knob back, let go, and it swings through and hits the ball.
// Drag the figure to turn it. Leave it alone and the scroll does the swinging.
import * as THREE from 'three';
import { BALL, golfer, measure, speeds, TIMES } from '../golfer.js';

const { top: T1, impact: T2, finish: T3 } = TIMES, STROBE = 58;
const limb = new THREE.LatheGeometry([[.001, 0], [.7, .001], [.92, .12], [1, .34], [.86, .66], [.66, .97], [.6, .999], [.001, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 18), rod = new THREE.CylinderGeometry(1, 1, 1, 8), orb = new THREE.SphereGeometry(1, 26, 18);
for (const g of [limb, rod, orb]) g.userData.shared = true;
const SPEED = speeds(120);

export function swing(C) {
  const el = document.querySelector('[data-machine=swing]'), b = C.box('[data-machine=swing]'), { R, mat, mobile, W } = C, g = new THREE.Group(); C.group.add(g);
  const S = mobile ? W * .66 : Math.min(b.h * .74, W * .335), ground = b.y + b.h - (mobile ? 142 : 152), cx = mobile ? W * .5 : W - S * .9 - Math.max(14, W * .012), DEEP = .5, back = 46 + S * .1, pivot = .2;
  const me = C.keep.swing ??= { yaw: 0, vy: 0, mine: false, t: 0, v: 0, go: false }, YAW = mobile ? .3 : .34;
  const at = (p, yaw = YAW + me.yaw) => { const z = p[2] - pivot, c = Math.cos(yaw), s = Math.sin(yaw), x = p[0] * c + z * s, q = -p[0] * s + z * c; return [cx + x * S, ground - p[1] * S, back + (q + .42) * S * DEEP]; };
  const tee = at(BALL, YAW), zt = tee[2] + R * .2;

  const make = (geo, m, n, cast = true) => { const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; g.add(im); return im; };
  const limbs = make(limb, mat.bone, 14), orbs = make(orb, mat.tint, 40), club = make(rod, mat.rod, 3), ghosts = make(rod, mat.tint, STROBE), dots = make(orb, mat.tint, STROBE), balls = make(orb, mat.bone, 9);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3(), basis = new THREE.Matrix4();
  const WHITE = new THREE.Color(0xf7f3ea), BLUE = new THREE.Color(0x1637b4), BARE = new THREE.Color(0xf4f0e6), tint = new THREE.Color();
  const v3 = (o, p) => { const r = at(p); return o.set(r[0], -r[1], r[2]); };
  const stick = (im, p, c, r, k = 1) => { v3(A, p); v3(B, c); V.subVectors(B, A); const l = V.length() || 1; q.setFromUnitVectors(Y, V.divideScalar(l)); const mid = im === limbs ? A : A.addScaledVector(V, l / 2); m4.compose(mid, q, s3.set(r * S, l, r * S * k)); im.setMatrixAt(im.count++, m4); };
  const ball = (im, p, r, c) => { v3(A, p); m4.makeScale(r * S, r * S, r * S).setPosition(A); im.setMatrixAt(im.count, m4); if (c) im.setColorAt(im.count, c); im.count++; };
  const egg = (p, ex, ey, r, c) => { // an ellipsoid facing the way the body does
    const o = at(p), e = v => { const w = at([p[0] + v[0], p[1] + v[1], p[2] + v[2]]); return [w[0] - o[0], -(w[1] - o[1]), (w[2] - o[2]) / DEEP]; }; X.fromArray(e(ex)).normalize(); V.fromArray(e(ey)).normalize(); Z.crossVectors(X, V).normalize(); V.crossVectors(Z, X);
    basis.makeBasis(X.multiplyScalar(r[0] * S), V.multiplyScalar(r[1] * S), Z.multiplyScalar(r[2] * S)); basis.elements[2] *= .8; basis.elements[6] *= .8; basis.elements[10] *= .8; basis.setPosition(o[0], -o[1], o[2]); orbs.setMatrixAt(orbs.count, basis); orbs.setColorAt(orbs.count++, c);
  };
  const BACK = 22, trail = Array.from({ length: STROBE }, (_, i) => golfer(i < BACK ? T1 * (i + .5) / BACK : T1 + (T3 - T1) * (i - BACK + .5) / (STROBE - BACK))); let G = golfer(0), dressed = -1, fine = null;
  const BONES = g => [[g.HL, g.KL, .042], [g.HR, g.KR, .042], [g.KL, g.AL, .034], [g.KR, g.AR, .034], [g.SL, g.EL, .029], [g.SR, g.ER, .029], [g.EL, g.gl, .025], [g.ER, g.gr, .025]];

  function pose(t) {
    G = golfer(t); for (const im of [limbs, orbs, club, ghosts, dots]) im.count = 0;
    const L = (/** @type {any} */ [a, c, r]) => stick(limbs, a, c, r), J = (p, r) => ball(orbs, p, r, BLUE);
    for (const k of BONES(G)) L(k); L([G.C, G.skull, .024]);
    for (const p of [G.KL, G.KR]) J(p, .0265); for (const p of [G.EL, G.ER]) J(p, .021); for (const p of [G.AL, G.AR]) J(p, .02); for (const p of [G.SL, G.SR]) J(p, .032); for (const p of [G.HL, G.HR]) J(p, .032); for (const p of [G.gl, G.gr]) J(p, .019);
    egg(G.C.map((v, i) => v - G.U[i] * .045), G.sx, G.U, [.1, .112, .07], WHITE); egg(G.pelvis.map((v, i) => v + G.U[i] * .008), G.hx, [0, 1, 0], [.09, .066, .068], WHITE); egg(G.mid.map((v, i) => v - G.U[i] * .012), G.sx, G.U, [.056, .05, .046], BLUE);
    egg(G.skull, [G.look[2], 0, -G.look[0]], [0, 1, 0], [.05, .066, .058], WHITE);
    for (const [a, c] of [[G.AL, G.TL], [G.AR, G.TR]]) { const m = a.map((v, i) => v * .42 + c[i] * .58 - (i === 1 ? .012 : 0)), f = c.map((v, i) => v - a[i]); egg(m, [f[2], 0, -f[0]], [-f[0] * f[1] * 8, 1, -f[2] * f[1] * 8], [.032, .025, .076], WHITE); }
    stick(club, G.butt, G.head, .0052); stick(club, G.butt, G.butt.map((v, i) => v + G.c[i] * .15), .0088);
    const toe = [G.c[1] * .2 + .04, 0, 1]; egg(G.head, toe, G.c, [.03, .017, .012], BLUE);
    // where the club has been: evenly spaced in time, so wide gaps are fast
    const fade = Math.max(0, 1 - Math.max(0, t - T1) / .16); // once the club comes down, the way up melts back into the paper
    trail.forEach((k, i) => { if (k.t > t || (i < BACK && fade <= 0)) return; const o = i < BACK ? fade : 1; tint.copy(i < BACK ? BARE : BLUE); ghosts.setColorAt(ghosts.count, tint); stick(ghosts, k.G, k.head, .0021 * o); ball(dots, k.head, .0084 * o, tint); });
    for (const im of [limbs, orbs, club, ghosts, dots]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }

  // --- The dial
  const dial = el.querySelector('.dial'), marks = [...dial.querySelectorAll('button')], read = [...el.querySelectorAll('.angles b')], turn = el.querySelector('.turn');
  const dw = mobile ? b.w - 8 : Math.min(620, S * 1.42), dx = mobile ? b.x + 4 : Math.min(cx - dw / 2, W - dw - 40), dy = ground + (mobile ? 62 : 64), X_ = t => dx + dw * t / T3; Object.assign(dial.style, { left: `${dx - b.x}px`, width: `${dw}px`, top: `${dy - b.y - 26}px` });
  [0, T1, T2, T3].forEach((t, i) => { marks[i].style.left = `${t / T3 * 100}%`; }); el.querySelector('.angles').style.left = `${dx - b.x}px`; el.querySelector('.angles').style.width = `${dw}px`;
  const rail = new THREE.Mesh(rod, mat.rod); rail.scale.set(R * .1, dw, R * .1); rail.rotation.z = Math.PI / 2; rail.position.set(dx + dw / 2, -dy, C.z * .8); rail.castShadow = true; g.add(rail);
  for (const t of [0, T1, T2, T3]) { const p = new THREE.Mesh(orb, mat.rod); p.scale.setScalar(R * .2); p.position.set(X_(t), -dy, C.z * .8); p.castShadow = true; g.add(p); }
  const knob = new THREE.Mesh(orb, mat.knob); knob.castShadow = true; g.add(knob); let kr = R * .52, kv = 0, held = null;
  const take = () => { me.mine = true; };
  const flying = []; let teed = 1;
  function strike(rate) { if (teed < .6) return; teed = 0; C.note(1, 1); C.crack?.(Math.min(1, rate)); const k = Math.min(1.25, .3 + rate * .75), p = at(BALL), y = YAW + me.yaw; flying.push({ x: p[0], y: p[1], z: p[2], vx: Math.cos(y) * 2300 * k, vy: -620 * k - 120, vz: -Math.sin(y) * 900 * k + 160, a: 0 }); if (flying.length > 7) flying.shift(); }
  const nudge = (t, dt) => { const was = me.t; me.t = Math.max(0, Math.min(T3, t)); if (was < T2 - .002 && me.t >= T2 - .002 && dt) strike((me.t - was) / dt); if ((was < T1) !== (me.t < T1)) C.note(6, .5); };
  dial.onpointerdown = e => { if (e.button) return; const t = marks.indexOf(e.target.closest('button')); held = { x: e.clientX, t: me.t, last: performance.now(), mark: t }; take(); me.go = false; me.v = 0; dial.setPointerCapture(e.pointerId); const k = Math.abs(e.clientX + scrollX - X_(me.t)); if (k > 34 && t < 0) { held.t = (e.clientX + scrollX - dx) / dw * T3; me.want = held.t; } else me.want = me.t; dial.classList.add('held'); C.wake(); };
  dial.onpointermove = e => { if (!held) return; const d = e.clientX - held.x; if (Math.abs(d) > 5) held.moved = true; me.want = Math.max(0, Math.min(T3, held.t + d / dw * T3)); C.wake(); };
  dial.onpointerup = dial.onpointercancel = e => {
    if (!held) return; dial.classList.remove('held'); if (!held.moved && held.mark >= 0) { me.want = [0, T1, T2, T3][held.mark]; me.glide = true; } else if (me.t > T1 * .3 && me.t < T2 - .01 && e.type === 'pointerup') { me.go = true; me.v = 0; } else me.want = me.t;
    held = null; C.wake();
  };
  dial.onkeydown = e => { const d = { ArrowLeft: -.03, ArrowRight: .03, Home: -9, End: 9 }[e.key]; if (d) { e.preventDefault(); take(); me.go = false; me.want = Math.max(0, Math.min(T3, me.t + d)); me.glide = true; C.wake(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); take(); me.t = me.want = T1; me.go = true; C.wake(); } };
  let spin = null; turn.onpointerdown = e => { spin = { x: e.clientX, yaw: me.yaw }; me.vy = 0; turn.setPointerCapture(e.pointerId); turn.classList.add('held'); };
  turn.onpointermove = e => { if (!spin) return; const y = spin.yaw + (e.clientX - spin.x) / S * 2.4; me.vy = (y - me.yaw) * 30; me.yaw = y; C.wake(); };
  turn.onpointerup = turn.onpointercancel = () => { spin = null; turn.classList.remove('held'); C.wake(); };

  let last = -9, lastYaw = 9;
  const say = () => { const m = measure(G); [m.shoulders, m.hips, m.wrist].forEach((v, i) => { const t = `${v}°`; if (read[i]._t !== t) read[i].textContent = read[i]._t = t; }); const k = me.shown < T1 * .5 ? 0 : me.shown < (T1 + T2) / 2 ? 1 : me.shown < T2 + .2 ? 2 : 3; if (dressed !== k) { dressed = k; marks.forEach((n, i) => n.classList.toggle('on', i === k)); } dial.setAttribute('aria-valuenow', String(Math.round(me.shown / T3 * 100))); dial.setAttribute('aria-valuetext', marks[k].textContent); };
  return {
    b, tee: tee[0], ground: tee[1] - R + 1, z: zt,
    update(i, time, dt, ob) {
      const r = C.run, a = r.marks.swing, e = r.marks.swingEnd; let busy = false;
      // the scroll's idea of where the swing is
      const auto = C.still ? T2 : i <= a ? T1 * .62 * r.part('address', 'swing', i) : i < e ? (() => { const p = r.part('swing', 'swingEnd', i); return p < .5 ? T1 * (.62 + .38 * p * 2) : T1 + (T2 - T1) * (p * 2 - 1); })() : T2 + (T3 - T2) * r.part('swingEnd', 'bounce', i);
      const away = Math.abs(i - (a + e) / 2) > 2600; if (me.mine && away && !held) { me.mine = false; me.yaw = 0; me.go = false; }
      if (!me.mine) { me.t = me.want = auto; }
      else if (me.go) { me.v = Math.min(1, me.v + dt * 7); nudge(me.t + dt * me.v, dt); if (me.t >= T3 - .001) me.go = false; me.want = me.t; busy = true; }
      else if (Math.abs(me.want - me.t) > .0005) { const k = 1 - Math.exp(-dt * (me.glide ? 9 : 26)); nudge(me.t + (me.want - me.t) * k, dt); busy = true; if (Math.abs(me.want - me.t) < .001) { me.t = me.want; me.glide = false; } }
      if (!spin && Math.abs(me.vy) > .01) { me.yaw += me.vy * dt; me.vy *= Math.exp(-dt * 3.4); busy = true; }
      if (spin) busy = true;
      me.shown = me.t; if (Math.abs(me.t - last) > 1e-5 || Math.abs(me.yaw - lastYaw) > 1e-4) { last = me.t; lastYaw = me.yaw; pose(me.t); say(); }
      const kw = R * (held ? .66 : .52); kv += ((kw - kr) * 420 - kv * 22) * dt; kr += kv * dt; if (Math.abs(kv) > .5) busy = true; knob.scale.setScalar(kr); knob.position.set(X_(me.t), -dy, C.z * .8);
      // white balls, for when you do the hitting
      balls.count = 0; if (teed < 1 && !flying.some(f => f.a < .5)) teed = Math.min(1, teed + dt * 3); if (me.mine && !C.still && Math.hypot(ob.x - tee[0], ob.y - tee[1]) > R * 3) { const o = at(BALL), k = R * .5 * teed; m4.makeScale(k, k, k).setPosition(o[0], -(o[1] - k + 3), o[2]); if (k > .5) balls.setMatrixAt(balls.count++, m4); if (teed < 1) busy = true; }
      for (const f of flying) { f.a += dt; f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const k = R * .5; m4.makeScale(k, k, k).setPosition(f.x, -f.y, f.z); balls.setMatrixAt(balls.count++, m4); busy = true; } while (flying[0]?.a > 1.6) flying.shift(); if (balls.count) balls.instanceMatrix.needsUpdate = true;
      return busy;
    },
    /** On the drawing: the bones, the arcs that are being measured, and the whole path of the hands and the clubhead. */
    draft(pen, note) {
      const P = G, l = (a, c, w = 1.6, o = 1, d = 0, h = 0) => { const p = at(a), k = at(c); pen.line(...p, ...k, w, o, d, h); }, dotp = (p, r = 4) => { const o = at(p); pen.circle(o[0], o[1], o[2], r, 1.3, 1, 0, 12); };
      for (const [a, c] of [[P.HL, P.KL], [P.KL, P.AL], [P.AL, P.TL], [P.HR, P.KR], [P.KR, P.AR], [P.AR, P.TR], [P.SL, P.EL], [P.EL, P.gl], [P.SR, P.ER], [P.ER, P.gr], [P.pelvis, P.mid], [P.mid, P.C], [P.C, P.N], [P.N, P.skull], [P.SL, P.SR], [P.HL, P.HR]]) l(a, c, 2);
      for (const p of [P.HL, P.HR, P.KL, P.KR, P.AL, P.AR, P.SL, P.SR, P.EL, P.ER, P.gl, P.C, P.pelvis]) dotp(p); { const o = at(P.skull); pen.circle(o[0], o[1], o[2], S * .062, 1.6, 1); } l(P.butt, P.head, 2.2); dotp(P.head, 6);
      for (const [a, c, r] of BONES(P)) { // each limb's outline, tapered the way the solid one is
        const p = at(a), k = at(c), d = Math.hypot(k[0] - p[0], k[1] - p[1]) || 1, nx = -(k[1] - p[1]) / d * r * S, ny = (k[0] - p[0]) / d * r * S, e = [[0, .7], [.12, .92], [.34, 1], [.66, .86], [1, .6]];
        for (const o of [1, -1]) for (let j = 1; j < e.length; j++) { const [u, m] = e[j - 1], [v, n] = e[j], X = (t, w) => [p[0] + (k[0] - p[0]) * t + nx * w * o, p[1] + (k[1] - p[1]) * t + ny * w * o, p[2] + (k[2] - p[2]) * t]; pen.line(...X(u, m), ...X(v, n), 1.2, .8); }
      }
      const loop = (o, ex, ey, rx, ry) => { let was = null; for (let k = 0; k <= 30; k++) { const q = k / 30 * Math.PI * 2, p = o.map((v, j) => v + ex[j] * Math.cos(q) * rx + ey[j] * Math.sin(q) * ry); if (was) l(was, p, 1.2, .8); was = p; } }, side = [P.U[1] * P.sx[2] - P.U[2] * P.sx[1], P.U[2] * P.sx[0] - P.U[0] * P.sx[2], P.U[0] * P.sx[1] - P.U[1] * P.sx[0]], rib = P.C.map((v, j) => v - P.U[j] * .045);
      loop(rib, P.sx, P.U, .1, .112); loop(rib, side, P.U, .07, .112); loop(rib, P.sx, side, .1, .07); loop(P.pelvis, P.hx, [0, 1, 0], .09, .066); loop(P.pelvis, P.hx, [-P.hx[2], 0, P.hx[0]], .09, .068);
      fine ??= Array.from({ length: 241 }, (_, i) => golfer(i < 60 ? T1 * i / 60 : i < 160 ? T1 + (T2 + .1 - T1) * (i - 60) / 100 : T2 + .1 + (T3 - T2 - .1) * (i - 160) / 80)); for (let i = 1; i < fine.length; i++) { const u = fine[i - 1], v = fine[i], past = v.t <= me.t; l(u.head, v.head, past ? 1.8 : 1, past ? 1 : .4); l(u.G, v.G, past ? 1.3 : .8, past ? .85 : .3); }
      for (const v of trail) if (v.t <= me.t) dotp(v.head, 2.6);
      // turn, seen from above: rings on the spine
      const ring = (o, axis, r, ang) => { let was = null; for (let k = 0; k <= 26; k++) { const q = ang * k / 26, p = [o[0] + Math.cos(q) * r, o[1], o[2] - Math.sin(q) * r]; if (was) l(was, p, 1.5, .95); was = p; } l(o, [o[0] + r, o[1], o[2]], .9, .5, 5); l(o, [o[0] + Math.cos(ang) * r, o[1], o[2] - Math.sin(ang) * r], 1.2, .9); void axis; };
      ring(P.C, 0, .2, P.chest); ring(P.pelvis, 0, .15, P.hips); const m = measure(P), c = at([P.C[0] + .23, P.C[1] + .02, P.C[2]]), h = at([P.pelvis[0] + .18, P.pelvis[1], P.pelvis[2]]), hd = at(P.head);
      note('sh', c[0], c[1] - 8, `shoulders ${m.shoulders}°`); note('hp', h[0], h[1] - 8, `hips ${m.hips}°`); note('cl', hd[0] + 12, hd[1] - 8, `clubhead ${Math.round(SPEED[Math.round(me.t / T3 * 120)] * 100)}% of top speed`);
      const top = dy - 34; for (let k = 1; k <= 120; k++) pen.line(dx + dw * (k - 1) / 120, top - SPEED[k - 1] * 58, 2, dx + dw * k / 120, top - SPEED[k] * 58, 2, 1.5, .95); const x = X_(me.t); pen.line(x, dy, 2, x, top - 64, 2, 1, .8, 5); pen.line(dx, dy, 2, dx + dw, dy, 2, 1.2, .9); for (const t of [0, T1, T2, T3]) pen.circle(X_(t), dy, 2, 4, 1.2, 1, 0, 12); pen.circle(x, dy, 2, R * .52, 1.8, 1, 1);
      note('tm', x, top - 84, `${me.t.toFixed(2)} s`, 'c');
    },
  };
}
