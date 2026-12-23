// AI teammate. The conversation is a staircase, and each message stands up when the ball gets to it.
import * as THREE from 'three';
import { finish } from '../letters.js';

export function slab(w, h, r, d, bevel = 5) {
  const s = new THREE.Shape(); r = Math.min(r, w / 2, h / 2); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return finish(new THREE.ExtrudeGeometry(s, { depth: d - bevel, curveSegments: 14, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5 }), undefined, 0);
}

// What you can say back, and what it does about it. The bakery is made up; the rules aren't. A yes covers the one thing
// it was asked about, once, and you've 30 seconds to take it back.
const ASK = 'The Hayes wedding cake invoice is ready, $1,200. Send it?', REPLY = {
  edit: ['yeah but make it due Friday', n => `Due Friday. It goes out in ${n} seconds.`, 'Sent, due Friday.', 'One yes: this invoice, this edit, one time.'],
  send: ['yeah send it', n => `OK. It goes out in ${n} seconds.`, 'Sent.', 'One yes: this invoice, one time.'],
  hold: ['hold off for now', () => 'OK, holding it. Nothing went out.', '', 'No yes, so nothing moves.'],
}, UNDONE = 'Canceled before sending. Nothing went out.';

export function messages(C) {
  const b = C.box('[data-machine=messages]'), { R, mat, mobile } = C, fs = mobile ? 17 : Math.max(17, Math.min(23, C.W * .0155)), lh = fs * 1.32, pad = fs * 1.05, maxW = b.w * (mobile ? .82 : .74);
  const cv = document.createElement('canvas').getContext('2d'), font = `500 ${fs}px Figtree, sans-serif`; cv.font = font;
  const depth = R * 1.9, out = [], near = 1 - depth / 1800, mid = C.W / 2, in_ = v => mid + (v - mid) * near, gap = (b.h - R * 5 - (mobile ? 96 : 70)) / 3, me = C.keep.reply ??= { say: 'edit', left: 30, state: 'wait' };
  const last = () => me.state === 'undone' ? UNDONE : me.state === 'sent' ? REPLY[me.say][2] : REPLY[me.say][1](Math.ceil(me.left));
  function paint(m, text) {
    const words = text.split(' '), wrap = max => { const l = ['']; for (const w of words) { const t = l.at(-1) ? l.at(-1) + ' ' + w : w; if (cv.measureText(t).width > max) l.push(w); else l[l.length - 1] = t; } return l; };
    let max = maxW - pad * 2.4, lines = wrap(max); for (const n = lines.length; n > 1 && wrap(max - 6).length === n;) lines = wrap(max -= 6); // even lines, no orphans
    const mine = m.i === 1, w = Math.max(...lines.map(l => cv.measureText(l).width)) + pad * 2.4, h = lines.length * lh + pad * 1.5, x = mine ? b.x + b.w - w : b.x;
    if (!m.g) { m.g = new THREE.Group(); C.group.add(m.g); } const same = m.body && Math.abs(m.fw - w) < 14 && m.h === h;
    if (!same) { if (m.body) { m.body.geometry.dispose(); m.g.remove(m.body); } m.body = new THREE.Mesh(slab(w, h, fs * 1.35, depth), mine ? mat.chalk : mat.slab); m.body.castShadow = m.body.receiveShadow = true; m.g.add(m.body); m.fw = w; m.h = h; m.x = in_(x); m.w = w * near; m.cx = x + w / 2; }
    const W = m.fw, c = m.c ??= document.createElement('canvas'), k = 2 * Math.min(1.5, C.dpr), q = c.getContext('2d'), size = c.width !== Math.round(W * k) || c.height !== Math.round(h * k); if (size) { c.width = Math.round(W * k); c.height = Math.round(h * k); } q.setTransform(k, 0, 0, k, 0, 0); q.clearRect(0, 0, W, h); q.font = font; q.fillStyle = mine ? '#1d1c22' : '#ffffff'; q.textBaseline = 'middle'; lines.forEach((l, j) => q.fillText(l, pad * 1.2, pad * .75 + lh * (j + .5) + 1));
    if (size || !m.face) { if (m.face) { m.face.material.map.dispose(); m.face.geometry.dispose(); m.g.remove(m.face); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.face = new THREE.Mesh(new THREE.PlaneGeometry(W, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.face.position.z = depth + .6; m.g.add(m.face); } else m.face.material.map.needsUpdate = true;
    m.text = text; m.g.position.set(in_(m.cx), -(m.y + h / 2), 0);
  }
  let y = b.y + R * (mobile ? 4 : 5);
  for (let i = 0; i < 3; i++) { const m = { i, y, up: 0, v: 0, dip: 0, vd: 0, tilt: 0, vt: 0 }; paint(m, i === 0 ? ASK : i === 1 ? REPLY[me.say][0] : last()); out.push(m); y += m.h + Math.max(R * 2.5, gap - m.h); }
  const bar = document.querySelector('.replies'), btns = [...bar.querySelectorAll('[data-say]')], undo = bar.querySelector('#undo'), law = document.querySelector('#law'), end = out[2].y + out[2].h + (mobile ? 26 : 30); bar.style.top = `${end - b.y}px`;
  const show = () => { btns.forEach(n => n.setAttribute('aria-pressed', String(n.dataset.say === me.say))); undo.hidden = !(me.say !== 'hold' && me.state === 'wait'); law.textContent = REPLY[me.say][3]; };
  const drop = m => { m.up = 0; m.v = 0; m.vd = 0; };
  for (const n of btns) n.onclick = () => { me.say = n.dataset.say; me.left = 30; me.state = 'wait'; me.mine = true; paint(out[1], REPLY[me.say][0]); paint(out[2], last()); drop(out[1]); drop(out[2]); out[2].wait = .34; C.note(3, .8); show(); C.wake(); };
  undo.onclick = () => { me.state = 'undone'; paint(out[2], last()); drop(out[2]); C.note(1, .9); show(); C.wake(); }; show();
  return {
    b, list: out,
    update(i, t, dt) {
      let busy = false; const M = C.run.marks;
      if (me.say !== 'hold' && me.state === 'wait' && !C.still && (i > M.m2 || me.mine)) { const was = Math.ceil(me.left); me.left = Math.max(0, me.left - dt); if (Math.ceil(me.left) !== was) { if (me.left <= 0) { me.state = 'sent'; drop(out[2]); show(); } paint(out[2], last()); } busy = true; }
      for (const m of out) {
        if (m.wait > 0) { m.wait -= dt; busy = true; }
        const on = C.still || ((i > M['m' + m.i] - 26 || me.mine) && !(m.wait > 0)) ? 1 : 0, hit = i > M['m' + m.i];
        if (hit && !m.was && !C.still) { m.vd += 130; m.vt += ((C.run.x[M['m' + m.i]] - m.x) / m.w - .5) * -1.5; C.note(m.i * 2, .8); } m.was = hit;
        if (C.still) { m.up = 1; } else for (let k = 0, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; k < n; k++) {
          m.v += ((on - m.up) * 230 - m.v * 17) * h; m.up += m.v * h; m.vd += (-m.dip * 330 - m.vd * 15) * h; m.dip += m.vd * h; m.vt += (-m.tilt * 240 - m.vt * 11) * h; m.tilt += m.vt * h;
        }
        m.g.scale.z = Math.max(.02, .3 + .7 * m.up); m.g.position.y = -(m.y + m.h / 2) - m.dip; m.g.rotation.z = m.tilt; const s = 1 - depth * m.g.scale.z / 1800; m.g.position.x = mid + (m.cx - mid) * s; m.g.scale.x = m.g.scale.y = s;
        if (Math.abs(on - m.up) + Math.abs(m.v) * .1 + Math.abs(m.dip) * .1 + Math.abs(m.vd) * .01 + Math.abs(m.tilt) * 5 > .01) busy = true;
      }
      return busy;
    },
    draft(pen, note) {
      for (const m of out) { const x = m.cx - m.fw / 2, y = m.y + m.dip; pen.rect(x, y, m.fw, m.h, depth, 1.6, 1); pen.rect(x, y, m.fw, m.h, 0, 1, .35); const l = [['asks about 1 invoice'], me.say === 'hold' ? ['no'] : me.say === 'send' ? ['yes'] : ['yes, with 1 change'], [me.state === 'undone' ? 'nothing sent' : me.say === 'hold' ? 'stays a draft' : 'that invoice, nothing else']][m.i][0]; note('t' + m.i, x + 14, y + m.h / 2 - 9, l); }
      const [a, c, d] = out, ax = a.cx + a.fw / 2, cy = c.y + c.h / 2; pen.line(c.cx - c.fw / 2, cy, depth, ax - 30, cy, depth, 1.6, 1); pen.line(ax - 30, cy, depth, ax - 30, a.y + a.h, depth, 1.6, 1); pen.circle(ax - 30, a.y + a.h, depth, 4, 1.4, 1, 0, 12);
      note('k', ax - 40, a.y + a.h + 8, me.say === 'hold' ? 'no approval' : me.state === 'wait' ? '1 approval, unused' : '1 approval, spent', 'r'); if (me.say !== 'hold') { const w = d.fw, k = me.state === 'sent' ? 0 : me.left / 30, yy = d.y + d.h + 12, x = d.cx - w / 2; pen.line(x, yy, 2, x + w, yy, 2, 1, .4); pen.line(x, yy, 2, x + w * k, yy, 2, 3, 1); note('s', x + w + 10, yy - 8, me.state === 'undone' ? 'canceled' : `${me.left.toFixed(1)} s to cancel`); }
    },
  };
}
