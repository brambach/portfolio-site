// dryline. Twenty posts at the trails' real high points, tallest first, so the ball goes downhill the whole way. Drag the
// days and every post shows what dryline really said that morning: white is snow, dripping is mud, bare is dry, and a
// post with no colour is one it wouldn't call.
import * as THREE from 'three';
import { slab } from './messages.js';
import { finish } from '../letters.js';
import { SEASON } from '../season.js';

// Settled snow: a soft top, and an uneven edge where it hangs over the post.
function drift(w, h, d, seed) {
  const r = n => { const v = Math.sin(seed * 91.7 + n * 37.3) * 4375.5; return v - Math.floor(v); }, s = new THREE.Shape(), a = -w / 2, hump = h * (.92 + r(1) * .2), n = 3, step = w / n;
  s.moveTo(a, 0); s.bezierCurveTo(a - w * .03, h * .62, a + w * .14, hump, a + w * (.36 + r(2) * .2), hump); s.bezierCurveTo(a + w * .84, hump, a + w * 1.04, h * .66, a + w, 0);
  for (let i = n - 1; i >= 0; i--) { const drop = h * (.16 + r(i + 3) * .52); s.bezierCurveTo(a + step * (i + 1), -drop, a + step * i, -drop, a + step * i, i ? h * .1 * r(i + 7) : 0); }
  const b = Math.min(w * .1, h * .18);
  return finish(new THREE.ExtrudeGeometry(s, { depth: d - b, curveSegments: 12, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * .6, bevelSegments: 4 }), undefined, 0);
}

// name, high point in feet; from trails.yaml in the dryline repo
/** @type {[string, number][]} */
export const TRAILS = [['Mount Rose Summit', 10785], ['Mount Tallac', 9739], ['Castle Peak', 9109], ['Mr. Toad’s Wild Ride', 8954], ['Brockway to Martis Peak', 8736], ['Ellis Peak', 8730], ['Echo Lakes to Lake Aloha', 8337], ['Mount Judah Loop', 8243], ['Marlette Lake', 8168], ['Flume Trail', 8143], ['Big Meadow to Round Lake', 8117], ['Van Sickle', 7792], ['Donner Lake Rim', 7689], ['Five Lakes', 7579], ['Corral Trail', 7054], ['Eagle Lake', 7023], ['Page Meadows', 7002], ['Cascade Falls', 6927], ['Rubicon Trail', 6602], ['Sawtooth Trail', 6469]];

export function posts(C) {
  const b = C.box('[data-machine=posts]'), { R, mat, mobile } = C, out = document.querySelector('#trail'), dial = document.querySelector('#day'), LAST = SEASON.length - 1;
  const pitch = b.w / 20, w = pitch * (mobile ? .7 : .62), d = R * 1.9, list = [], foot = b.y + b.h, tall = b.h - R * 2; C.keep.day ??= LAST;
  TRAILS.forEach(([name, ft], i) => {
    const h = Math.max(R, (ft - 6050) / (10785 - 6050) * tall), x = b.x + pitch * (i + .5), g = new THREE.Group();
    const post = new THREE.Mesh(slab(w, h, w * .2, d, Math.min(4, w * .12)), mat.slab); post.position.y = h / 2;
    const ch = Math.min(h * .5, w * (.42 + .42 * (ft - 6050) / 4735)), cap = new THREE.Mesh(drift(w * 1.24, ch, d * 1.12, i + 1), mat.snow), mud = new THREE.Mesh(drift(w * 1.16, ch * .9, d * 1.08, i + 31), mat.wet);
    for (const m of [post, cap, mud]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(x, -foot, 0); C.group.add(g);
    list.push({ g, post, cap, mud, h, ch, x, top: foot - h - ch * .68, name, ft, dip: 0, v: 0, s: 0, vs: 0, m: 0, vm: 0, is: '' });
  });
  const WORD = { s: 'snow', m: 'muddy', d: 'dry', u: 'unknown', c: 'closed' }, when = n => new Date(SEASON[n].slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const tell = () => { const r = SEASON[C.keep.day].slice(10), n = k => [...r].filter(c => c === k).length, p = ['d', 'm', 's', 'u'].filter(n).map(k => `${n(k)} ${WORD[k]}`); return `${when(C.keep.day)}: ${n('s') === 20 ? 'snow on all 20' : n('u') === 20 ? 'no data, so all 20 unknown' : p.join(', ')}.`; };
  let shown = null, hover = -1;
  const say = k => { const t = k < 0 ? tell() : `${TRAILS[k][0]}, ${TRAILS[k][1].toLocaleString('en-US')} feet. ${WORD[SEASON[C.keep.day][10 + k]].replace(/^./, c => c.toUpperCase())}.`; if (t !== shown) out.textContent = shown = t; };
  const set = (n, quiet) => {
    n = Math.max(0, Math.min(LAST, n)); C.keep.day = n; const r = SEASON[n].slice(10); let changed = 0; dial.value = n; dial.style.setProperty('--at', n / LAST); dial.setAttribute('aria-valuetext', tell());
    list.forEach((p, i) => { const k = r[i]; if (k === p.is) return; p.is = k; changed++; p.post.material = k === 'u' ? mat.chalk : mat.slab; if (!quiet) p.v += k === 's' ? 70 : -60; }); if (changed && !quiet) C.note(12 - Math.min(10, changed / 2), .6); say(-1); C.wake();
  };
  dial.max = LAST; dial.oninput = () => set(+dial.value); set(C.keep.day, true); for (const p of list) { p.s = p.is === 's' ? 1 : 0; p.m = p.is === 'm' ? 1 : 0; }
  return {
    b, list, pitch, w, set,
    update(i, t, dt, o) {
      const P = C.pointer, r = C.run; hover = P.on && !P.taken && P.y > b.y - 20 && P.y < foot + 6 && P.x > b.x && P.x < b.x + b.w ? Math.min(19, Math.floor((P.x - b.x) / pitch)) : -1;
      let under = -1, busy = false; if (!C.still && i > r.marks.posts && i < r.marks.postsEnd) under = Math.min(19, Math.max(0, Math.round((o.x - b.x) / pitch - .5)));
      say(hover);
      list.forEach((p, k) => {
        if (k === under && !p.was) { p.v += 120; C.note(14 - k * .7, .5); } p.was = k === under; const S = p.is === 's' ? 1 : 0, M = p.is === 'm' ? 1 : 0;
        if (C.still) { p.s = S; p.m = M; } else for (let q = 0; q < 2; q++) { p.v += ((k === hover ? -9 : 0) - p.dip) * 340 * dt / 2 - p.v * 15 * dt / 2; p.dip += p.v * dt / 2; p.vs += ((S - p.s) * 260 - p.vs * 17) * dt / 2; p.s += p.vs * dt / 2; p.vm += ((M - p.m) * 200 - p.vm * 20) * dt / 2; p.m += p.vm * dt / 2; }
        for (const [q, v] of [[p.cap, p.s], [p.mud, p.m]]) { const a = Math.max(.001, v); q.visible = v > .02; q.scale.set(.6 + .4 * a, a, .6 + .4 * a); q.position.y = p.h - p.ch * .3 * a; }
        p.g.position.y = -foot - p.dip; if (Math.abs(p.v) > .3 || Math.abs(p.vs) + Math.abs(p.vm) > .01 || Math.abs(p.dip - (k === hover ? -9 : 0)) > .05) busy = true;
      });
      return busy;
    },
    draft(pen, note) {
      const y = ft => foot - (ft - 6050) / (10785 - 6050) * tall; for (let ft = 6500; ft <= 10500; ft += 500) { pen.line(b.x - 6, y(ft), 2, b.x + b.w, y(ft), 2, ft % 1000 ? .8 : 1, ft % 1000 ? .22 : .5, ft % 1000 ? 5 : 0); if (ft % 1000 === 0 && !mobile && ft < 9500) note('f' + ft, b.x + b.w, y(ft) - 18, `${ft.toLocaleString('en-US')} ft`, 'r'); }
      list.forEach((p, k) => { const x = p.x - w / 2, h = p.h, t = foot + p.dip; pen.rect(x, t - h, w, h, d, 1.6, 1, p.is === 'u' ? 6 : 0); pen.line(x + w, t - h, d, x + w, t - h, 0, 1, .5); pen.line(x + w, t, d, x + w, t, 0, 1, .5); if (p.is === 's') for (let q = 0; q < 5; q++) pen.line(x + w * q / 5, t - h - 3, d, x + w * (q + 1) / 5, t - h - 3 - w * .28, d, 1.2, .9); if (p.is === 'm') for (let q = 0; q < 4; q++) pen.line(x + w * (q + .5) / 4, t - h + 5, d, x + w * (q + .5) / 4, t - h + 5 + w * (.2 + .3 * (q % 2)), d, 1.2, .9); note('l' + k, p.x, t - h - w * .55 - 14, WORD[p.is][0].toUpperCase(), 'c'); });
    },
  };
}
