// Benchmark Motion. A golf swing seen the way a motion model sees it: every few milliseconds, all at once.
// The whole fan is there from the start, unpainted. The swing inks each club as it goes through, and one of them hits the ball.
import * as THREE from 'three';

const TOP = -2.72, END = 2.55, COCK = 1.72, HIT = .52;
const smooth = t => t * t * (3 - 2 * t);
function pose(u) { // arm angle and wrist angle; 0 is straight down
  if (u < HIT) { const t = u / HIT, w = Math.max(0, (t - .5) / .5); return [TOP * (1 - t ** 1.55), -COCK * (1 - smooth(w) ** 1.15)]; }
  const t = (u - HIT) / (1 - HIT); return [END * (1 - (1 - t) ** 1.7), COCK * smooth(Math.min(1, t / .8))];
}

export function swing(C) {
  const b = C.box('[data-machine=swing]'), { R, mat } = C, ground = b.y + b.h - R * 2.4, L = Math.min(b.h * .5, b.w * .5) * .97, arm = L * .4, club = L - arm + R * .2;
  const cx = b.x + b.w * .47, hub = ground - L, tee = cx + R * .3, z0 = C.z, N = C.mobile ? 34 : 46;
  const g = new THREE.Group(); C.group.add(g);
  const rod = new THREE.CylinderGeometry(1, 1, 1, 8), ball = new THREE.SphereGeometry(1, 14, 10);
  const make = (geo, m, n = N + 1) => { const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = true; im.receiveShadow = geo === ball; im.frustumCulled = false; g.add(im); return im; };
  const shafts = make(rod, mat.tint), grips = make(rod, mat.tint), heads = make(ball, mat.tint), arms = make(rod, mat.bone), hands = make(ball, mat.bone), chest = make(ball, mat.bone, 1);
  const inked = [shafts, grips, heads], BARE = new THREE.Color(0xf4f0e6), INK = new THREE.Color(0x1637b4), tint = new THREE.Color();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  const lean = y => z0 + Math.max(0, (ground - y) / (L * 2)) * L * .5; // the plane of the swing tips out of the page
  const stick = (im, i, a, c, r) => { D.subVectors(c, a); const l = D.length(); q.setFromUnitVectors(Y, D.normalize()); m.compose(a.clone().addScaledVector(D, l / 2), q, s.set(r, l, r)); im.setMatrixAt(i, m); };
  const draw = (i, u) => {
    const [t, w] = pose(u), k = t + w, hx = cx + Math.sin(t) * arm, hy = hub + Math.cos(t) * arm, ex = hx + Math.sin(k) * club, ey = hy + Math.cos(k) * club;
    A.set(hx, -hy, lean(hy)); B.set(ex, -ey, lean(ey));
    stick(shafts, i, A, B, R * .062); stick(grips, i, A, A.clone().lerp(B, .24), R * .115);
    D.subVectors(B, A).normalize(); q.setFromUnitVectors(Y, D); m.compose(B, q, s.set(R * .5, R * .27, R * .36)); heads.setMatrixAt(i, m);
    m.makeScale(R * .2, R * .2, R * .2).setPosition(A); hands.setMatrixAt(i, m);
    stick(arms, i, new THREE.Vector3(cx, -hub, lean(hub)), A, R * .05);
  };
  m.makeScale(R * .46, R * .46, R * .46).setPosition(cx, -hub, lean(hub)); chest.setMatrixAt(0, m);
  const all = [shafts, grips, heads, arms, hands];
  for (let i = 0; i < N; i++) draw(i, i / (N - 1));
  let last = -1;
  function show(u) {
    if (Math.abs(u - last) < 1e-4) return; last = u;
    for (let i = 0; i <= N; i++) { const k = i === N ? 1 : Math.min(1, Math.max(0, (u - i / (N - 1)) * N * .5)); tint.lerpColors(BARE, INK, k); for (const im of inked) im.setColorAt(i, tint); }
    draw(N, u);
    for (const im of all) im.instanceMatrix.needsUpdate = true;
    for (const im of inked) im.instanceColor.needsUpdate = true;
  }
  show(0);
  return {
    b, tee, ground,
    update(i) { const r = C.run, a = r.marks.swing, e = r.marks.swingEnd; show(C.still ? 1 : i <= a ? HIT * .35 * r.part('address', 'swing', i) : i < e ? HIT * (.35 + .65 * r.part('swing', 'swingEnd', i)) : HIT + (1 - HIT) * r.part('swingEnd', 'bounce', i)); return false; },
  };
}
