// comehome. Boots, black and white, sitting on the word. She watches the ball, then she does what cats do.
import * as THREE from 'three';

let parts = null, coming = null;
/** She's the biggest thing on the page, so she's fetched after the first screen is up. */
export const callBoots = () => coming ??= import('../boots.js').then(unpack);
function unpack({ PARTS, DATA }) {
  const s = atob(DATA), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  parts = {};
  for (const [k, [a, b, c, d, n, t]] of Object.entries(PARTS)) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(new Int16Array(u.buffer, a, n * 3)).map(v => v / 20000);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(u.buffer, b, n * 3), 3, true));
    const col = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) col[i] = (u[c + i] / 255) ** 2;
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer, d, t * 3), 1)); g.userData.shared = true; parts[k] = g;
  }
  return parts;
}

export function cat(C) {
  const word = C.words.comehome, H = word.lines[0], { mat, mobile } = C, S = word.fs * (mobile ? 2.05 : 1.82);
  const seatX = H.letters[0].x + S * (mobile ? .5 : .52), seatY = H.base - word.fs * .508, stop = seatX + S * .435;
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), arm = new THREE.Group(); root.add(body); body.add(head, arm);
  const mesh = g => { const m = new THREE.Mesh(g, mat.fur); m.castShadow = m.receiveShadow = true; return m; };
  root.visible = false; const dress = G => { body.add(mesh(G.body)); head.add(mesh(G.head)); arm.add(mesh(G.arm)); root.visible = true; C.wake(); };
  parts ? dress(parts) : callBoots().then(dress);
  head.position.set(.165, .80, 0); arm.position.set(.155, .40, .095);
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Group(); e.position.set(.1155, .016, .0715 * s);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.0405, 28, 20), mat.eye), pupil = new THREE.Mesh(new THREE.SphereGeometry(.0295, 24, 16), mat.pupil);
    e.add(ball, pupil); head.add(e); return { e, pupil };
  });
  // Tail: a tapering tube, redrawn as it swings
  const RINGS = 26, SIDES = 10, tp = new Float32Array((RINGS + 1) * (SIDES + 1) * 3), tn = tp.slice(), idx = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(tn, 3)); tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tp.length).fill(.024), 3)); tg.setIndex(idx);
  const tail = mesh(tg); tail.frustumCulled = false; body.add(tail);
  const P = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()), line = new THREE.CatmullRomCurve3(P), c = new THREE.Vector3(), t0 = new THREE.Vector3(), n0 = new THREE.Vector3(), b0 = new THREE.Vector3(), up = new THREE.Vector3(.3, .2, 1);
  function swish(t, k) {
    const s = Math.sin(t * 1.25) * k, s2 = Math.sin(t * 1.25 - .9) * k, s3 = Math.sin(t * 1.25 - 1.7) * k;
    P[0].set(-.30, .075, .06); P[1].set(-.40, .055, .17); P[2].set(-.425 + s * .015, -.12, .22); P[3].set(-.38 + s2 * .06, -.33, .22); P[4].set(-.27 + s3 * .12, -.44 + Math.abs(s3) * .03, .23);
    line.updateArcLengths();
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS; line.getPoint(u, c); line.getTangent(u, t0); n0.crossVectors(up, t0).normalize(); b0.crossVectors(t0, n0);
      const r = (.047 - .012 * u) * (u > .94 ? Math.sqrt(Math.max(0, 1 - ((u - .94) / .06) ** 2)) : 1);
      for (let j = 0; j <= SIDES; j++) { const a = j / SIDES * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), o = (i * (SIDES + 1) + j) * 3; for (const [q, v] of /** @type {[number, 'x' | 'y' | 'z'][]} */ ([[0, 'x'], [1, 'y'], [2, 'z']])) { const m = n0[v] * x + b0[v] * y; tn[o + q] = m; tp[o + q] = c[v] + m * r; } }
    }
    tg.attributes.position.needsUpdate = tg.attributes.normal.needsUpdate = true;
  }
  root.position.set(seatX, -seatY, S * .19); root.scale.setScalar(S); C.group.add(root);
  const YAW = -.50; body.rotation.y = YAW;
  const s = { yaw: -.5, pitch: 0, roll: 0, paw: 0, pet: 0, blink: 0, next: 2 };
  // Sightings: tap where you saw her and the prints join up, the way every report joins one trail.
  const field = document.querySelector('.field'), fb = C.box('.field'), told = document.querySelector('#sightings'), seen = C.keep.seen ??= []; let walk = seen.length ? 1e4 : 0;
  const trail = () => { const pts = [[seatX + S * .3, seatY + S * .28], ...seen.map(p => [fb.x + p[0] * fb.w, fb.y + p[1] * fb.h])].reverse(), o = []; for (let k = 1; k < pts.length; k++) { const [ax, ay] = pts[k - 1], [bx, by] = pts[k], d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(d / 21)), bow = Math.min(34, d * .14) * (k % 2 ? 1 : -1); for (let q = 0; q < n; q++) { const u = q / n, x = ax + (bx - ax) * u - (by - ay) / d * Math.sin(u * Math.PI) * bow, y = ay + (by - ay) * u + (bx - ax) / d * Math.sin(u * Math.PI) * bow, h = Math.atan2(by - ay, bx - ax) + Math.cos(u * Math.PI) * bow / d * 3 * -1; o.push([x, y, h, q % 2 ? 1 : -1]); } } return o; };
  let prints = seen.length ? trail() : [];
  const says = () => { const n = seen.length; told.textContent = n === 0 ? 'Tap where you think you saw her.' : n === 1 ? 'One sighting. That’s a place.' : n === 2 ? 'Two sightings. That’s a direction.' : `${n} sightings. That’s a trail home.`; }; says();
  field.onclick = e => { if (seen.length >= 6) seen.length = 0; const q = field.getBoundingClientRect(); seen.push([(e.clientX - q.left) / q.width || .5, (e.clientY - q.top) / q.height || .5]); prints = trail(); walk = 0; s.pet = 0; look = 3; C.note(4 + seen.length * 2, .8); says(); C.wake(); };
  let look = 0; const paw = (nib, /** @type {any} */ [x, y, h, side], a) => { const c = Math.cos(h), n = Math.sin(h), at = (u, v) => [x + c * u - n * (v + side * 5), y + n * u + c * (v + side * 5)], dot = (u, v, w) => { const p = at(u - .6, v), q = at(u + .6, v); nib.line(...p, 3, ...q, 3, w, a, -1); }; dot(-1.5, 0, 7.5); dot(5, -4.3, 3.2); dot(7.2, -1.5, 3.4); dot(7.2, 1.5, 3.4); dot(5, 4.3, 3.2); };
  const btn = document.querySelector('#boots'), hb = document.querySelector('#comehome').getBoundingClientRect(); Object.assign(btn.style, { left: `${seatX - S * .36 - hb.left - scrollX}px`, top: `${seatY - S * 1.0 - hb.top - scrollY}px`, width: `${S * .72}px`, height: `${S}px` }); btn.hidden = false;
  const box = { x: seatX - S * .45, y: seatY - S, w: S * .9, h: S * 1.4 };
  return {
    b: { x: box.x, y: Math.min(box.y, fb.y), w: box.w, h: Math.max(box.y + box.h, fb.y + fb.h) - Math.min(box.y, fb.y) }, stop, S,
    thread(nib) { const n = Math.min(prints.length, walk); for (let k = 0; k < n; k++) paw(nib, prints[k], Math.min(1, walk - k) * .92); }, seatX, seatY, ambient: true,
    pet() { s.pet = 1.6; },
    drawn(add, ink) { // her mesh, with the far side hidden the way a draughtsman would leave it out
      const go = G => { for (const [k, to] of /** @type {[string, THREE.Group][]} */ ([['body', body], ['head', head], ['arm', arm]])) { const h = new THREE.Mesh(G[k], new THREE.MeshBasicMaterial({ color: 0x214bb3, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, toneMapped: false })), l = new THREE.LineSegments(new THREE.WireframeGeometry(G[k]), new THREE.LineBasicMaterial({ color: 0xe6ebf6, transparent: true, opacity: .34, toneMapped: false })); h.renderOrder = 15; l.renderOrder = 16; add(h); add(l); to.add(h, l); } C.wake(); }; void ink; (parts ? Promise.resolve(parts) : callBoots()).then(go);
      const t = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', tg.attributes.position), new THREE.LineBasicMaterial({ color: 0xe6ebf6, transparent: true, opacity: .5, toneMapped: false })), q = []; for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j; q.push(a, a + 1, a, a + SIDES + 1); } t.geometry.setIndex(q); t.frustumCulled = false; t.renderOrder = 16; add(t); body.add(t);
    },
    draft(pen, note, i, o) {
      const hx = seatX + S * .12, hy = seatY - S * .84, d = Math.hypot(o.x - hx, o.y - hy); if (d < S * 2.2 && i > C.run.marks.cat - 420) { pen.line(hx, hy, S * .25, o.x, o.y, o.z, 1.2, .9, 7); note('see', (hx + o.x) / 2, (hy + o.y) / 2 - 20, `${Math.round(d)} px away`, 'c'); }
      if (parts) note('tri', seatX - S * .2, seatY - S * 1.12, `Boots, ${Math.round(['body', 'head', 'arm'].reduce((n, k) => n + parts[k].index.count / 3, 0)).toLocaleString('en-US')} triangles`); this.thread(pen);
    },
    update(i, t, dt, o) {
      const r = C.run, a = Math.min(1, dt * 7), hit = r.marks.cat, end = r.marks.catEnd;
      // what she's looking at: the ball if it's close, then your pointer, then you
      const ball = !C.still && i > hit - 420 && i < end + 260, P = C.pointer, near = P.on && Math.abs(P.y - seatY + S * .5) < S * 2.2;
      const hx = seatX + S * .15, hy = seatY - S * .8; let dx = 0, dy = 0, dz = 1.1;
      if (walk < prints.length) walk = Math.min(prints.length, walk + dt * 34); look = Math.max(0, look - dt);
      if (look > 0 && seen.length) { const p = prints[Math.min(prints.length - 1, Math.floor(walk))] ?? [hx + S, hy]; dx = (p[0] - hx) / S; dy = -(p[1] - hy) / S; dz = .7; } else if (ball) { dx = (o.x - hx) / S; dy = -(o.y - hy) / S; dz = .55; } else if (near) { dx = (P.x - hx) / S; dy = -(P.y - hy) / S; dz = .9; } else { dx = Math.sin(t * .31) * .25; }
      const yaw = Math.max(-1.9, Math.min(.35, Math.atan2(dx, dz) - Math.PI / 2)) - YAW, pitch = Math.max(-.62, Math.min(.42, Math.atan2(dy, Math.hypot(dx, dz)) * .85));
      s.yaw += (Math.max(-1.25, Math.min(.85, yaw)) - s.yaw) * a; s.pitch += (pitch - s.pitch) * a;
      s.pet = Math.max(0, s.pet - dt); const happy = Math.min(1, s.pet * 2);
      s.roll += (happy * .26 + Math.sin(t * .23) * .03 - s.roll) * a;
      head.rotation.set(0, 0, 0); head.rotateY(s.yaw); head.rotateZ(s.pitch); head.rotateX(s.roll);
      // the paw: up, a pause to think about it, then the swat
      const u = C.still ? 0 : r.part('cat', 'catEnd', i), after = C.still ? 0 : Math.min(1, Math.max(0, (i - end) / 60)), lift = u < .55 ? sm(u / .55) : u < .84 ? 1 + Math.sin((u - .55) * 40) * .03 : 1, swat = u > .84 ? sm((u - .84) / .16) : 0;
      arm.rotation.z = (lift * 1.9 - swat * 1.28) * (1 - after); arm.rotation.y = -swat * .15 * (1 - after); arm.position.x = .155 + .03 * lift * (1 - after); body.rotation.z = -(lift * .035 + swat * .07) * (1 - after);
      const breathe = C.still ? 0 : Math.sin(t * 1.9) * .006; body.scale.set(1 - breathe * .6, 1 + breathe - happy * .02, 1 - breathe * .6);
      s.next -= C.still ? 0 : dt; if (s.next < 0) { s.blink = .16; s.next = 2.2 + Math.random() * 3.5; } s.blink = Math.max(0, s.blink - dt);
      const open = Math.max(.08, 1 - Math.max(happy * .95, s.blink ? Math.sin(s.blink / .16 * Math.PI) : 0));
      for (const [k, { e, pupil }] of eyes.entries()) { e.scale.set(1, open, 1); pupil.position.set(.0148, .001, (k ? 1 : -1) * .003); pupil.scale.set(1, 1.08, ball ? 1.02 : .78); }
      swish(C.still ? 0 : t * (ball ? 2.1 : 1), ball ? 1.25 : 1);
      return !C.still || happy > .01;
    },
  };
}
const sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
