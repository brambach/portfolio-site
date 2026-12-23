// A golf ball. Dimpled for real, so you can see it roll.
import * as THREE from 'three';

export function createBall(material, mobile) {
  const g = new THREE.IcosahedronGeometry(1, mobile ? 18 : 26), p = g.attributes.position, v = new THREE.Vector3();
  const D = [], N = 132, golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) { const y = 1 - (i + .5) * 2 / N, r = Math.sqrt(1 - y * y); D.push(new THREE.Vector3(Math.cos(i * golden) * r, y, Math.sin(i * golden) * r)); }
  const rad = .142, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let best = -1; for (const d of D) { const c = v.dot(d); if (c > best) best = c; }
    const a = Math.acos(Math.min(1, best)) / rad, dip = a < 1 ? (1 - a * a) ** .8 : 0;
    const line = Math.abs(v.y) < .055 ? 1 : 0; // the alignment stripe
    v.multiplyScalar(1 - .045 * dip);
    p.setXYZ(i, v.x, v.y, v.z);
    const s = 1 - .2 * dip; col[i * 3] = line ? 3 : s; col[i * 3 + 1] = line ? 8 * s : s; col[i * 3 + 2] = line ? 30 * s : s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  weldNormals(g);
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function weldNormals(g) {
  const p = g.attributes.position, sum = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = i => `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)}`;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c);
    for (let j = 0; j < 3; j++) { const k = key(i + j), s = sum.get(k); s ? s.add(b) : sum.set(k, b.clone()); }
  }
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { a.copy(sum.get(key(i))).normalize(); n.setXYZ(i, a.x, a.y, a.z); }
}
