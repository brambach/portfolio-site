// Trace. Round and round until somebody writes it down. Take the rule back out and it starts again.
import * as THREE from 'three';

export function loop(C) {
  const b = C.box('[data-machine=loop]'), { R, mobile, mat } = C, r = Math.min(b.h * .31, b.w * (mobile ? .37 : .3)), cx = b.x + b.w * .5, cy = b.y + r + R * 3;
  const said = [...document.querySelectorAll('.said li')], hub = document.querySelector('.hub'), rule = document.querySelector('.rule'), tally = document.querySelector('#tally'), me = C.keep.trace ??= { out: false, n: 3 };
  hub.style.left = `${cx - b.x}px`; hub.style.top = `${cy - b.y}px`;
  const m = R * .7, marble = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat.bone), rr = r + R - m, z = C.z + R * 1.7 * 1.5; marble.castShadow = marble.receiveShadow = true; marble.visible = false; C.group.add(marble); let a = 0, w = 0, size = 0;
  const count = () => { const t = me.out ? `Said ${me.n} times` : 'Not said since. Tap it to take it out.'; if (tally._t !== t) tally.textContent = tally._t = t; rule.setAttribute('aria-pressed', String(!me.out)); hub.classList.toggle('torn', me.out); };
  rule.onclick = () => { me.out = !me.out; if (me.out) { a = 0; w = 0; me.n = 3; } C.note(me.out ? 2 : 9, .9); count(); C.wake(); }; count();
  return {
    b, cx, cy, r,
    update(i, t, dt) {
      const u = C.still ? 3 : C.run.part('loop', 'loopEnd', i) * 3, done = u >= 2.62; let busy = false; said.forEach((l, k) => l.classList.toggle('on', u > k + .45)); hub.classList.toggle('done', done); if (rule.disabled === done) rule.disabled = !done;
      const go = me.out && done && !C.still; size += ((go ? 1 : 0) - size) * Math.min(1, dt * 9); marble.visible = size > .02;
      if (marble.visible) { w += ((go ? 5.6 + Math.sin(a) * -1.5 : 0) - w) * Math.min(1, dt * 3); const was = Math.floor(a / (Math.PI * 2)); a += w * dt; if (Math.floor(a / (Math.PI * 2)) !== was && go) { me.n++; said[(me.n - 1) % 3].animate?.([{ opacity: 1, transform: 'translateX(-3px)' }, { opacity: .5, transform: 'none' }], { duration: 480 }); C.note(5, .6); count(); }
        const d = mobile ? 1 : -1; marble.position.set(cx + d * Math.sin(a) * rr, -(cy + Math.cos(a) * rr), z); marble.scale.setScalar(m * size); busy = true; }
      return busy;
    },
    draft(pen, note, i) {
      const u = C.run.part('loop', 'loopEnd', i) * 3; for (let k = 0; k < 12; k++) { const q = k / 12 * Math.PI * 2; pen.line(cx + Math.cos(q) * (r - 7), cy + Math.sin(q) * (r - 7), 2, cx + Math.cos(q) * (r - 14), cy + Math.sin(q) * (r - 14), 2, 1, .7); } pen.line(cx, cy + r * .78, 2, cx, cy + r, 2, 1, .6, 5);
      note('n', cx, cy + r + R * 1.9, me.out ? `lap ${me.n}` : `lap ${Math.min(3, u).toFixed(1)} of 3, ${Math.round(Math.PI * 2 * r).toLocaleString('en-US')} px each`, 'c'); if (marble.visible) pen.circle(marble.position.x, -marble.position.y, z, m, 1.6, 1);
    },
  };
}
