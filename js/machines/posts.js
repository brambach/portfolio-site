// dryline. Twenty posts at the trails' real high points, tallest first, so the ball goes downhill the whole way.
import * as THREE from 'three';
import { slab } from './messages.js';
import { finish } from '../letters.js';

// Settled snow: a soft top, and an uneven edge where it hangs over the post.
function drift(w, h, d, seed) {
  const r = n => { const v = Math.sin(seed * 91.7 + n * 37.3) * 4375.5; return v - Math.floor(v); }, s = new THREE.Shape(), a = -w / 2, hump = h * (.92 + r(1) * .2), n = 3, step = w / n;
  s.moveTo(a, 0); s.bezierCurveTo(a - w * .03, h * .62, a + w * .14, hump, a + w * (.36 + r(2) * .2), hump); s.bezierCurveTo(a + w * .84, hump, a + w * 1.04, h * .66, a + w, 0);
  for (let i = n - 1; i >= 0; i--) { const drop = h * (.16 + r(i + 3) * .52); s.bezierCurveTo(a + step * (i + 1), -drop, a + step * i, -drop, a + step * i, i ? h * .1 * r(i + 7) : 0); }
  const b = Math.min(w * .1, h * .18);
  return finish(new THREE.ExtrudeGeometry(s, { depth: d - b, curveSegments: 12, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * .6, bevelSegments: 4 }), undefined, 0);
}

// name, high point in feet; from trails.yaml in the dryline repo
export const TRAILS = [['Mount Rose Summit', 10785], ['Mount Tallac', 9739], ['Castle Peak', 9109], ['Mr. Toad’s Wild Ride', 8954], ['Brockway to Martis Peak', 8736], ['Ellis Peak', 8730], ['Echo Lakes to Lake Aloha', 8337], ['Mount Judah Loop', 8243], ['Marlette Lake', 8168], ['Flume Trail', 8143], ['Big Meadow to Round Lake', 8117], ['Van Sickle', 7792], ['Donner Lake Rim', 7689], ['Five Lakes', 7579], ['Corral Trail', 7054], ['Eagle Lake', 7023], ['Page Meadows', 7002], ['Cascade Falls', 6927], ['Rubicon Trail', 6602], ['Sawtooth Trail', 6469]];

export function posts(C) {
  const b = C.box('[data-machine=posts]'), { R, mat, mobile } = C, out = document.querySelector('#trail'), rest = C.keep.trail ??= out.textContent;
  const pitch = b.w / 20, w = pitch * (mobile ? .7 : .62), d = R * 1.9, list = [], foot = b.y + b.h, tall = b.h - R * 2;
  TRAILS.forEach(([name, ft], i) => {
    const h = Math.max(R, (ft - 6050) / (10785 - 6050) * tall), x = b.x + pitch * (i + .5), g = new THREE.Group();
    const post = new THREE.Mesh(slab(w, h, w * .2, d, Math.min(4, w * .12)), mat.slab); post.position.y = h / 2;
    const ch = Math.min(h * .5, w * (.42 + .42 * (ft - 6050) / 4735)), cap = new THREE.Mesh(drift(w * 1.24, ch, d * 1.12, i + 1), mat.snow); cap.position.y = h - ch * .3;
    for (const m of [post, cap]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(x, -foot, 0); C.group.add(g);
    list.push({ g, x, top: foot - h - ch * .68, name, ft, dip: 0, v: 0, lift: 0 });
  });
  let shown = -1, hover = -1;
  const say = k => { if (k === shown) return; shown = k; out.textContent = k < 0 ? rest : `${TRAILS[k][0]}, ${TRAILS[k][1].toLocaleString('en-US')} feet. Snow.`; };
  return {
    b, list, pitch, w,
    update(i, t, dt, o) {
      const P = C.pointer, r = C.run; hover = P.on && P.y > b.y - 20 && P.y < foot + 20 && P.x > b.x && P.x < b.x + b.w ? Math.min(19, Math.floor((P.x - b.x) / pitch)) : -1;
      let under = -1, busy = false; if (!C.still && i > r.marks.posts && i < r.marks.postsEnd) under = Math.min(19, Math.max(0, Math.round((o.x - b.x) / pitch - .5)));
      say(hover >= 0 ? hover : under);
      list.forEach((p, k) => {
        if (k === under && !p.was) { p.v += 120; C.note(14 - k * .7, .5); } p.was = k === under;
        for (let q = 0; q < 2; q++) { p.v += ((k === hover ? -9 : 0) - p.dip) * 340 * dt / 2 - p.v * 15 * dt / 2; p.dip += p.v * dt / 2; }
        p.g.position.y = -foot - p.dip; if (Math.abs(p.v) > .3 || Math.abs(p.dip - (k === hover ? -9 : 0)) > .05) busy = true;
      });
      return busy;
    },
  };
}
