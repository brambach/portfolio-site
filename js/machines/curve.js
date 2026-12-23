// easeprint. The track is a cubic-bezier. Pull a handle and the track, the numbers and the timing all change together.
import * as THREE from 'three';
import { layRails } from '../rails.js';

export function curve(C) {
  const b = C.box('[data-machine=curve]'), { R, mat, mobile } = C, el = document.querySelector('[data-machine=curve]'), grips = [...el.querySelectorAll('.grip')], code = document.querySelector('#bezier');
  const ladder = R * 3.4, box = { x: b.x + b.w * (mobile ? .1 : .16), y: b.y + b.h * (mobile ? .1 : .2), w: 0, h: 0 }; box.w = b.x + b.w - ladder - R - box.x; box.h = b.y + b.h - R * 4 - box.y;
  const v = C.keep.curve ??= [.62, .02, .18, 1];
  const at = t => { const u = 1 - t, a = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [box.x + box.w * (a * v[0] + c * v[2] + d), box.y + box.h * (a * v[1] + c * v[3] + d)]; };
  const solve = x => { let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2, u = 1 - m; 3 * u * u * m * v[0] + 3 * u * m * m * v[2] + m * m * m < x ? lo = m : hi = m; } return (at(lo)[1] - box.y) / box.h; };
  const g = new THREE.Group(); C.group.add(g);
  const COUNT = 15, beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), mat.bone, COUNT + 1); beads.castShadow = beads.receiveShadow = true; beads.frustumCulled = false; g.add(beads);
  const lx = b.x + b.w - R * 1.1, rod = new THREE.CylinderGeometry(1, 1, 1, 10), z = C.z;
  const spine = new THREE.Mesh(rod, mat.rod); spine.scale.set(R * .11, box.h + R * 1.6, R * .11); spine.position.set(lx, -(box.y + box.h / 2), z); spine.castShadow = true; g.add(spine);
  for (const s of [0, 1]) { const p = new THREE.Mesh(rod, mat.rod); p.rotation.x = Math.PI / 2; p.scale.set(R * .13, z, R * .13); p.position.set(lx, -(box.y + box.h * s + (s ? 1 : -1) * R * .8), z / 2); p.castShadow = true; g.add(p); }
  const knobs = [0, 1].map(() => { const k = new THREE.Mesh(new THREE.SphereGeometry(R * .46, 24, 18), mat.knob); k.castShadow = true; g.add(k); const s = new THREE.Mesh(rod, mat.rod); s.castShadow = true; g.add(s); return { k, s }; });
  let track = null;
  const m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  function draw() {
    const r = C.run;
    if (r.marks.curveEnd) { // bend the part of the run that lives here
      const a = r.marks.curve, e = r.marks.curveEnd; for (let i = a; i <= e; i++) { const p = at((i - a) / (e - a)); r.x[i] = p[0]; r.y[i] = p[1]; }
      if (track) { track.traverse(o => { if (o.isMesh && o.geometry.type === 'TubeGeometry') o.geometry.dispose(); }); g.remove(track); }
      track = new THREE.Group(); g.add(track); layRails({ x: r.x, y: r.y, z: r.z, rails: [{ a, b: e, side: 1, pins: true }] }, mat.rod, track, R);
      if (r.s) r.settle(C.vh, C.maxScroll);
    }
    for (let i = 0; i < COUNT; i++) { const s = R * .3; m4.makeScale(s, s, s).setPosition(lx, -(box.y + box.h * solve(i / (COUNT - 1))), z); beads.setMatrixAt(i, m4); }
    const ends = [[0, 0], [1, 1]];
    knobs.forEach(({ k, s }, i) => {
      const kx = box.x + box.w * v[i * 2], ky = box.y + box.h * v[i * 2 + 1], ex = box.x + box.w * ends[i][0], ey = box.y + box.h * ends[i][1], kz = z + R * 1.5;
      k.position.set(kx, -ky, kz); D.set(kx - ex, -(ky - ey), kz - z); const l = D.length(); s.scale.set(R * .055, l, R * .055); s.position.set((kx + ex) / 2, -(ky + ey) / 2, (kz + z) / 2); s.quaternion.setFromUnitVectors(Y, D.normalize());
      grips[i].style.transform = `translate(${kx - b.x - 22}px,${ky - b.y - 22}px)`;
    });
    code.textContent = `cubic-bezier(${v.map(n => +n.toFixed(2)).join(', ')})`;
    C.wake();
  }
  const set = (i, x, y) => { v[i * 2] = Math.min(1, Math.max(0, x)); v[i * 2 + 1] = Math.min(1.12, Math.max(-.12, y)); draw(); };
  grips.forEach((el, i) => {
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); el.classList.add('held'); e.preventDefault(); el.focus({ preventScroll: true }); };
    el.onpointermove = e => { if (el.hasPointerCapture(e.pointerId)) set(i, (e.clientX + scrollX - box.x) / box.w, (e.clientY + scrollY - box.y) / box.h); };
    el.onpointerup = el.onpointercancel = () => el.classList.remove('held');
    el.onkeydown = e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key]; if (d) { e.preventDefault(); set(i, v[i * 2] + d[0], v[i * 2 + 1] + d[1]); } };
  });
  return {
    b, box, at, draw,
    ambient: true,
    update(i, t) { // the big bead runs on this curve, over and over, so you can feel what you've made
      const c = t % 3.2, q = c < 1.1 ? c / 1.1 : c < 1.6 ? 1 : c < 2.7 ? 1 - (c - 1.6) / 1.1 : 0, back = c >= 1.6, y = C.still ? 0 : back ? 1 - solve(1 - q) : solve(q);
      const s = R * .62; m4.makeScale(s, s, s).setPosition(lx, -(box.y + box.h * y), z); beads.setMatrixAt(COUNT, m4); beads.instanceMatrix.needsUpdate = true; return !C.still;
    },
  };
}
