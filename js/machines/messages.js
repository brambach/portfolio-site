// AI teammate. The conversation is a staircase, and each message stands up when the ball gets to it.
import * as THREE from 'three';
import { finish } from '../letters.js';

export function slab(w, h, r, d, bevel = 5) {
  const s = new THREE.Shape(); r = Math.min(r, w / 2, h / 2); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return finish(new THREE.ExtrudeGeometry(s, { depth: d - bevel, curveSegments: 14, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5 }), undefined, 0);
}

export function messages(C) {
  const b = C.box('[data-machine=messages]'), { R, mat, mobile } = C, lis = [...document.querySelectorAll('.thread li')], fs = mobile ? 17 : Math.max(17, Math.min(23, C.W * .0155)), lh = fs * 1.32, pad = fs * 1.05, maxW = b.w * (mobile ? .82 : .74);
  const cv = document.createElement('canvas').getContext('2d'), font = `500 ${fs}px Figtree, sans-serif`; cv.font = font;
  const depth = R * 1.9, out = [], near = 1 - depth / 1800, mid = C.W / 2, in_ = v => mid + (v - mid) * near;
  let y = b.y + R * (mobile ? 4 : 5);
  const gap = (b.h - R * 5) / 3;
  for (const [i, li] of lis.entries()) {
    const words = li.textContent.split(' '), wrap = max => { const l = ['']; for (const w of words) { const t = l.at(-1) ? l.at(-1) + ' ' + w : w; if (cv.measureText(t).width > max) l.push(w); else l[l.length - 1] = t; } return l; };
    let max = maxW - pad * 2.4, lines = wrap(max); for (const n = lines.length; n > 1 && wrap(max - 6).length === n;) lines = wrap(max -= 6); // even lines, no orphans
    const me = li.dataset.from === 'me', w = Math.max(...lines.map(l => cv.measureText(l).width)) + pad * 2.4, h = lines.length * lh + pad * 1.5, x = me ? b.x + b.w - w : b.x, X = in_(x);
    const g = new THREE.Group(), body = new THREE.Mesh(slab(w, h, fs * 1.35, depth), me ? mat.chalk : mat.slab); body.castShadow = body.receiveShadow = true;
    const c = document.createElement('canvas'), k = 2 * Math.min(1.5, C.dpr); c.width = w * k; c.height = h * k; const q = c.getContext('2d'); q.scale(k, k); q.font = font; q.fillStyle = me ? '#1d1c22' : '#ffffff'; q.textBaseline = 'middle'; lines.forEach((l, j) => q.fillText(l, pad * 1.2, pad * .75 + lh * (j + .5) + 1));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); face.position.z = depth + .6; g.add(body, face);
    g.position.set(in_(x + w / 2), -(y + h / 2), 0); C.group.add(g);
    out.push({ g, cx: x + w / 2, x: X, y, w: w * near, h, up: 0, v: 0, dip: 0, vd: 0, tilt: 0, vt: 0, on: 0, i });
    y += h + Math.max(R * 2.5, gap - h);
  }
  return {
    b, list: out,
    update(i, t, dt) {
      let busy = false;
      for (const m of out) {
        const on = C.still || i > C.run.marks['m' + m.i] - 26 ? 1 : 0, hit = i > C.run.marks['m' + m.i];
        if (hit && !m.was && !C.still) { m.vd += 130; m.vt += ((C.run.x[C.run.marks['m' + m.i]] - m.x) / m.w - .5) * -1.5; C.note(m.i * 2, .8); } m.was = hit;
        if (C.still) { m.up = 1; } else for (let k = 0, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; k < n; k++) {
          m.v += ((on - m.up) * 230 - m.v * 17) * h; m.up += m.v * h; m.vd += (-m.dip * 330 - m.vd * 15) * h; m.dip += m.vd * h; m.vt += (-m.tilt * 240 - m.vt * 11) * h; m.tilt += m.vt * h;
        }
        m.g.scale.z = Math.max(.02, .3 + .7 * m.up); m.g.position.y = -(m.y + m.h / 2) - m.dip; m.g.rotation.z = m.tilt; const s = 1 - depth * m.g.scale.z / 1800; m.g.position.x = mid + (m.cx - mid) * s; m.g.scale.x = m.g.scale.y = s;
        if (Math.abs(on - m.up) + Math.abs(m.v) * .1 + Math.abs(m.dip) * .1 + Math.abs(m.vd) * .01 + Math.abs(m.tilt) * 5 > .01) busy = true;
      }
      return busy;
    },
  };
}
