// Dervo. A record of what every run really did. Three rows sort themselves out; the fourth is stuck until you turn up.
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
  let last = -1;
  return {
    b, x0, x1, y: ys[3] - R - rr, z, meet: mid - thick - R * .8, push: stop - thick - R * .8,
    update(i, t, dt, o) {
      const u = C.still ? 1 : C.run.part('dervo', 'stuck', i), key = u + i * 1e-6; if (Math.abs(key - last) < 1e-7) return false; last = key;
      for (const a of items) {
        if (a === stuck) a.x = C.still || i >= C.run.marks.stuckEnd ? stop : i >= C.run.marks.stuck ? Math.max(mid, Math.min(stop, o.x + R * .8 + thick)) : mid;
        else if (a.r === 3) a.x = x1 - 14 - thick - a.i * thick * 2;
        else { const from = x0 + 14 + thick + a.i * thick * 2, to = x1 - 14 - thick - (a.k - 1 - a.i) * thick * 2, w = Math.min(1, Math.max(0, (u - a.r * .12 - (a.k - 1 - a.i) * .075) / .3)); a.x = from + (to - from) * ease(w); }
        a.rot = a.x / br;
      }
      const p1 = C.still ? 1 : C.run.part('stuck', 'stuckEnd', i); sets[2].im.setColorAt(0, tint.lerpColors(BARE, INK, Math.max(0, p1 * 2 - 1))); sets[2].im.instanceColor.needsUpdate = true;
      for (const { list, im } of sets) { list.forEach((a, k) => { q.setFromAxisAngle(X, a.rot * .4); m4.compose(p.set(a.x, -ys[a.r], z), q, s); im.setMatrixAt(k, m4); }); im.instanceMatrix.needsUpdate = true; }
      lis.forEach((l, k) => l.classList.toggle('on', C.still || (k < 3 ? u > .6 + k * .12 : u > .35)));
      lis[3].classList.toggle('done', C.still || i > C.run.marks.stuckEnd - 4);
      return false;
    },
  };
}
