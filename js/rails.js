// Two bent rods with crossbars, held off the page on short pins.
import * as THREE from 'three';

export function layRails(run, material, group, R) {
  const rr = R * .115, spread = R * .58, off = Math.sqrt((R + rr) ** 2 - spread ** 2);
  const bars = [], pins = [];
  for (const r of run.rails) {
    const L = [[], []]; let since = 40, pin = 90;
    for (let i = r.a; i <= r.b; i++) {
      const a = Math.max(r.a, i - 2), b = Math.min(r.b, i + 2), dx = run.x[b] - run.x[a], dy = -(run.y[b] - run.y[a]), d = Math.hypot(dx, dy) || 1;
      const nx = dy / d * r.side, ny = -dx / d * r.side, x = run.x[i] + nx * off, y = -run.y[i] + ny * off, z = run.z[i];
      if ((i - r.a) % 3 === 0 || i === r.b) { L[0].push(new THREE.Vector3(x, y, z - spread)); L[1].push(new THREE.Vector3(x, y, z + spread)); }
      const step = i > r.a ? Math.hypot(run.x[i] - run.x[i - 1], run.y[i] - run.y[i - 1]) : 0;
      since += step; pin += step;
      if (since > R * 3) { since = 0; bars.push([x + nx * rr, y + ny * rr, z, Math.atan2(ny, nx)]); if (pin > R * 9 && r.pins !== false) { pin = 0; pins.push([x + nx * rr, y + ny * rr, z]); } }
    }
    for (const pts of L) {
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 2, rr, 8), material);
      m.castShadow = m.receiveShadow = true; group.add(m);
      for (const e of [pts[0], pts.at(-1)]) { const s = new THREE.Mesh(CAP, material); s.scale.setScalar(rr * 1.7); s.position.copy(e); s.castShadow = true; group.add(s); }
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), s = new THREE.Vector3(), p = new THREE.Vector3();
  q.setFromAxisAngle(X, Math.PI / 2); // cylinders point along z
  const add = (list, f) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(ROD, material, list.length); im.castShadow = im.receiveShadow = true;
    list.forEach((v, i) => { f(v); m4.compose(p, q, s); im.setMatrixAt(i, m4); }); im.computeBoundingSphere(); group.add(im);
  };
  add(bars, v => { p.set(v[0], v[1], v[2]); s.set(rr * .8, spread * 2, rr * .8); });
  add(pins, v => { p.set(v[0], v[1], v[2] / 2); s.set(rr, v[2], rr); });
}
const CAP = new THREE.SphereGeometry(1, 12, 10), ROD = new THREE.CylinderGeometry(1, 1, 1, 10);
