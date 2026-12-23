// Dervo. A record of what every run really did. The third agent says it's done, but nothing backs that up, so its beads
// slide back. Push them over yourself and they slide back again. The fourth is stuck until somebody turns up.
import * as THREE from 'three';

export function abacus(C) {
  const b = C.box('[data-machine=abacus]'), { R, mat, mobile } = C, g = new THREE.Group(); C.group.add(g);
  const lis = [...document.querySelectorAll('.status li')], room = mobile ? 4 : Math.max(...lis.map(l => l.offsetWidth)) + 22;
  const x0 = b.x + R * .6, x1 = b.x + b.w - room, ys = [0, 1, 2, 3].map(i => b.y + b.h * (.13 + i * .245)), z = C.z, rr = R * .13, br = R * (mobile ? 1.05 : 1.12), thick = br * .56;
  lis.forEach((l, i) => { l.style.top = `${ys[i] - b.y - (mobile ? R * 1.7 + l.offsetHeight : l.offsetHeight / 2)}px`; });
  const rod = new THREE.CylinderGeometry(1, 1, 1, 12), pt = [];
  for (let i = 0; i <= 18; i++) { const a = -Math.PI / 2 + Math.PI * i / 18; pt.push(new THREE.Vector2(Math.max(.16, Math.cos(a) ** .8), Math.sin(a) * .56)); }
  const bead = new THREE.LatheGeometry(pt, 30); bead.rotateZ(Math.PI / 2);
  const bar = (x, y, zz, l, r, axis) => { const m = new THREE.Mesh(rod, mat.rod); m.scale.set(r, l, r); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(x, -y, zz); m.castShadow = m.receiveShadow = true; g.add(m); };
  ys.forEach((y, i) => { bar((x0 + x1) / 2, y, z, x1 - x0, rr, 'x'); for (const x of [x0 + 6, x1 - 6]) bar(x, y, z / 2, z, rr * 1.3, 'z'); });
  const n = mobile ? 5 : 6, rows = [[n, 1], [n, 1], [n, 0], [3, 1]], items = [];
  rows.forEach(([k, blue], r) => { for (let i = 0; i < k; i++) items.push({ r, i, k, blue, x: 0 }); });
  const stuck = { r: 3, i: -1, k: 1, blue: 2, x: 0 }; items.push(stuck); // starts white, turns blue once it's been checked
  const BARE = new THREE.Color(0xf4f0e6), INK = new THREE.Color(0x1637b4), tint = new THREE.Color();
  const sets = [1, 0, 2].map(blue => { const list = items.filter(o => o.blue === blue), im = new THREE.InstancedMesh(bead, [mat.bone, mat.bead, mat.tint][blue], list.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); return { list, im }; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(br, br, br), p = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  const stop = x1 - 14 - thick - 3 * thick * 2, mid = x0 + (x1 - x0) * .42;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
  let last = -1; const wires = document.querySelector('.wires'), slack = 3; let grab = null;
  for (const a of items) { a.px = null; a.pv = 0; }
  const home = a => a.x, row = r => items.filter(a => a.r === r).sort((p, q) => p.px - q.px);
  wires.onpointerdown = e => { const y = e.pageY, x = e.pageX, r = ys.reduce((m, v, k) => Math.abs(v - y) < Math.abs(ys[m] - y) ? k : m, 0); if (Math.abs(ys[r] - y) > 34) return; let a = null, d = 40; for (const q of items) if (q.r === r && Math.abs((q.px ?? q.x) - x) < d) { d = Math.abs((q.px ?? q.x) - x); a = q; } if (!a) return; for (const q of items) if (q.r === r) { q.px ??= q.x; q.pv = 0; } grab = { a, dx: (a.px) - x, x }; wires.setPointerCapture(e.pointerId); wires.classList.add('held'); C.note(6, .4); C.wake(); };
  wires.onpointermove = e => { if (grab) { grab.x = e.pageX; C.wake(); } };
  wires.onpointerup = wires.onpointercancel = () => { if (!grab) return; if (grab.a.r === 2) { lis[2].classList.remove('no'); void lis[2].offsetWidth; lis[2].classList.add('no'); } grab = null; wires.classList.remove('held'); C.wake(); };
  /** Beads you've touched: they push each other along, and when you let go they run back to where the record has them. */
  function beads(dt) {
    let busy = false;
    for (let r = 0; r < 4; r++) {
      const l = row(r); if (l[0]?.px == null) continue; const held = grab && grab.a.r === r ? grab.a : null, lo = x0 + 14 + thick, hi = x1 - 14 - thick, w = thick * 2;
      if (held) { held.px = Math.max(lo + l.indexOf(held) * w, Math.min(hi - (l.length - 1 - l.indexOf(held)) * w, grab.x + grab.dx)); held.pv = 0; busy = true; if (r === 3 && held === stuck && held.px >= stop - 1) stuck.free = true; }
      else for (const a of l) { const to = a === stuck && stuck.free ? stop : home(a); a.pv += Math.sign(to - a.px) * 2600 * dt; const n = a.px + a.pv * dt; if ((to - a.px) * (to - n) <= 0) { if (Math.abs(a.pv) > 160) C.note(8 + a.i, .5); a.px = to; a.pv *= -.18; if (Math.abs(a.pv) < 60) a.pv = 0; } else a.px = n; if (a.pv || Math.abs(to - a.px) > .3) busy = true; }
      const k = held ? l.indexOf(held) : -1; for (let i = k < 0 ? 1 : k + 1; i < l.length; i++) if (l[i].px < l[i - 1].px + w) { l[i].px = l[i - 1].px + w; if (held) l[i].pv = 0; else l[i].pv = Math.max(l[i].pv, 0); } for (let i = (k < 0 ? l.length - 1 : k) - 1; i >= 0; i--) if (l[i].px > l[i + 1].px - w) { l[i].px = l[i + 1].px - w; if (held) l[i].pv = 0; }
      if (!busy && l.every(a => Math.abs(a.px - home(a)) < .3)) for (const a of l) a.px = null;
    }
    return busy; void slack;
  }
  return {
    b, x0, x1, y: ys[3] - R - rr, z, meet: mid - thick - R * .8, push: stop - thick - R * .8,
    update(i, t, dt, o) {
      const u = C.still ? 1 : C.run.part('dervo', 'stuck', i), key = u + i * 1e-6; const loose = grab || items.some(a => a.px != null); if (Math.abs(key - last) < 1e-7 && !loose) return false; last = key;
      for (const a of items) {
        if (a === stuck) a.x = C.still || i >= C.run.marks.stuckEnd ? stop : i >= C.run.marks.stuck ? Math.max(mid, Math.min(stop, o.x + R * .8 + thick)) : mid;
        else if (a.r === 3) a.x = x1 - 14 - thick - a.i * thick * 2;
        else { const from = x0 + 14 + thick + a.i * thick * 2, to = x1 - 14 - thick - (a.k - 1 - a.i) * thick * 2, w = Math.min(1, Math.max(0, (u - a.r * .12 - (a.k - 1 - a.i) * .075) / .3)); a.x = from + (to - from) * ease(a.r === 2 ? Math.min(w, 1 - Math.min(1, Math.max(0, (u - .8 - a.i * .012) / .14)) ** 2) : w); }
      }
      const busy = beads(dt); for (const a of items) a.rot = (a.px ?? a.x) / br;
      const p1 = C.still || stuck.free ? 1 : stuck.px != null ? Math.max(0, Math.min(1, (stuck.px - mid) / (stop - mid))) : C.run.part('stuck', 'stuckEnd', i); sets[2].im.setColorAt(0, tint.lerpColors(BARE, INK, Math.max(0, p1 * 2 - 1))); sets[2].im.instanceColor.needsUpdate = true;
      for (const { list, im } of sets) { list.forEach((a, k) => { q.setFromAxisAngle(X, a.rot * .4); m4.compose(p.set(a.px ?? a.x, -ys[a.r], z), q, s); im.setMatrixAt(k, m4); }); im.instanceMatrix.needsUpdate = true; }
      lis.forEach((l, k) => l.classList.toggle('on', C.still || (k < 2 ? u > .6 + k * .12 : k === 2 ? u > .82 : u > .35)));
      lis[3].classList.toggle('done', C.still || stuck.free || i > C.run.marks.stuckEnd - 4);
      return !!busy;
    },
    draft(pen, note) {
      const w = thick; ys.forEach((y, r) => { pen.line(x0, y, z, x1, y, z, 1.4, .9); for (const a of items) if (a.r === r) { const x = a.px ?? a.x, sure = a.blue === 1 || (a === stuck && (stuck.free || C.run.at_i > C.run.marks.stuckEnd)); let o = null; for (let k = 0; k <= 22; k++) { const q = k / 22 * Math.PI * 2, p = [x + Math.cos(q) * w * .96, y + Math.sin(q) * br]; if (o) pen.line(...o, z, ...p, z, 1.4, 1, sure ? 0 : 5); o = p; } if (sure) pen.line(x, y - br * .5, z, x, y + br * .5, z, 1.4, 1); } });
      const n = [`${rows[0][0]} claimed, ${rows[0][0]} proved`, `${rows[1][0]} claimed, ${rows[1][0]} proved`, `${rows[2][0]} claimed, 0 proved`, '4 claimed, 1 waiting']; ys.forEach((y, r) => note('r' + r, x0, y + br + 6, n[r]));
    },
  };
}
