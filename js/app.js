import * as THREE from 'three';
import { createStage, createMaterials } from './stage.js';
import { solidify, stepWord, glazeMap } from './letters.js';
import { createBall } from './ball.js';
import { layRails } from './rails.js';
import { plan } from './route.js';
import { swing } from './machines/swing.js';
import { messages } from './machines/messages.js';
import { minds } from './machines/minds.js';
import { abacus } from './machines/abacus.js';
import { loop } from './machines/loop.js';
import { curve, springCSS } from './machines/curve.js';
import { posts } from './machines/posts.js';
import { cat } from './machines/cat.js';
import { createSound } from './sound.js';
import { createDock } from './dock.js';
import { createDrawing } from './drawing.js';
import { createPen, lineMaterial, view as screen } from './pen.js';

const root = document.documentElement; root.classList.remove('dead');
const $ = s => document.querySelector(s), canvas = $('#gl');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
/** @type {any} */ const keep = {}; // what a visitor changed, kept when the page is laid out again
/** @type {any} */ let stage; /** @type {any} */ let mat; /** @type {any} */ let C = null;
let wakeUp = () => {};
const pointer = { x: 0, y: 0, cx: 0, cy: 0, on: false };
const sound = createSound(), dock = createDock({ wake: () => wakeUp(), sound }), drawing = createDrawing({ wake: () => wakeUp(), sound });

function layout() {
  const old = C; if (old) { stage.scene.remove(old.group); old.group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
  const W = root.clientWidth, vh = innerHeight, mobile = W <= 820, dpr = Math.min(devicePixelRatio || 1, keep.dpr ?? 2);
  stage.resize(W, vh, dpr);
  const R = mobile ? Math.max(9.5, W * .0305) : Math.min(27, Math.max(17, W * .0165)), group = new THREE.Group(); stage.scene.add(group);
  const box = s => { const r = $(s).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  const maxScroll = root.scrollHeight - vh;
  C = /** @type {any} */ ({ W, vh, mobile, dpr, R, z: R * 1.25, group, mat, box, still, keep, pointer, maxScroll, words: {}, wake: () => wakeUp(), note: (n, v) => sound.note(n, v), crack: v => sound.crack(v) });
  for (const el of document.querySelectorAll('.solid')) { const fs = parseFloat(getComputedStyle(el).fontSize); C.words[el.closest('[data-name]').dataset.name] = solidify(el, mat.blue, group, { depth: Math.max(fs * .19, R * 1.9), lastDotless: !!el.closest('#hi') }); }
  const m = box('.more'); C.gutter = mobile ? W - R - 5 : m.x + m.w / 2;
  C.machines = { swing: swing(C), messages: messages(C), minds: minds(C), abacus: abacus(C), loop: loop(C), curve: curve(C), posts: posts(C), cat: cat(C) };
  plan(C, C.words, C.machines);
  C.run.settle(vh, maxScroll); C.machines.curve.draw();
  layRails(C.run, mat.rod, group, R);
  if (old) for (const [k, w] of Object.entries(C.words)) w.letters.forEach((l, i) => { l.up = l.on = old.words[k]?.letters[i]?.on ?? 0; });
  ball.scale.setScalar(R);
  C.at = {}; C.p = Math.min(maxScroll, scrollY); drawing.laid(C);
  { const i = C.run.find(C.p), o = C.run.at(i, {}); for (const m of Object.values(C.machines)) m.update(i, time, .001, o); } // so nothing waits at the corner of the page
}

let ball, nib, time = 0;
function boot() {
  stage = createStage(canvas, { mobile: root.clientWidth <= 820 }); drawing.attach(stage);
  nib = createPen(lineMaterial('#1b3fb5'), 4000); nib.mesh.renderOrder = 5; stage.scene.add(nib.mesh);
  mat = createMaterials(glazeMap());
  ball = createBall(mat.ball, root.clientWidth <= 820); stage.scene.add(ball);
  root.classList.remove('flat'); root.classList.add('gl');
  layout();
}

// --- One frame ------------------------------------------------------------------------------------------------------
let last = 0, prevI = 0;
// The opening: the ball drops in, and where it lands is what knocks the name up off the page.
const LAND = .62, BOUNCES = [[.40, 2.9], [.27, 1.25], [.17, .45]];
let intro = 99, waiting = false, held = null;
function drop(t, R, high) {
  if (t < LAND) return high * (1 - (t / LAND) ** 2);
  t -= LAND; for (const [len, h] of BOUNCES) { if (t < len) return 4 * h * R * (t / len) * (1 - t / len); t -= len; }
  return 0;
}
let gap = 0, wasX = 0, wasY = 0;
function frame(dt) {
  const began = performance.now(); time += dt;
  const y = scrollY, c = C, { run, at } = c;
  // The ball chases the scroll, so a flick of the wheel becomes a roll.
  const want = Math.max(0, Math.min(c.maxScroll, y));
  if (still) c.p = want; else { c.p += (want - c.p) * (1 - Math.exp(-dt * 8.5)); if (Math.abs(want - c.p) < .05) c.p = want; }
  const i = run.find(c.p); run.at(i, at);
  let busy = c.p !== want; if (drawing.step(dt)) busy = true;
  if (still) run.at(run.n - 1, at);
  // At the very top it can't quite sit still.
  let bx = at.x, by = at.y, roll = at.roll;
  if (!still) { const calm = Math.max(0, 1 - c.p / 40); if (calm) { const w = Math.sin(time * 1.5) * Math.sin(time * .37 + 1) * c.R * .7 * calm; bx += w; roll -= w / c.R; busy = true; } }

  if (intro < 3) {
    const was = intro; intro = waiting ? 0 : c.p > 30 ? 99 : intro + dt; busy = true;
    if (intro >= LAND) root.classList.remove('loading');
    if (was < LAND && intro >= LAND) for (const l of c.words['Bryce Rambach'].letters) { const d = Math.hypot(l.x + l.w / 2 - at.x, l.base - at.y); l.on = 1; l.wait = intro === 99 ? 0 : Math.max(0, d - l.w) / 1900; l.vup = 6; }
    by -= drop(intro, c.R, at.y + c.R * 2);
  }

  const view = [y - 80, y + c.vh + 60];
  for (const w of Object.values(c.words)) {
    if (w.bottom < view[0] - 200 || w.top > view[1] + 200) continue;
    const show = still || (w.top + w.fs * .5 < y + c.vh * .96 && !(intro < LAND && w === c.words['Bryce Rambach']));
    w.letters.forEach((l, k) => { if (show && !l.on) { l.on = 1; l.wait = still ? 0 : k * .035; } if (!(c.play && w === c.words.easeprint)) l.ty = 0; l.tz = l.held ? .5 : 0; });
    if (!still) for (const t of run.touch) if (C.words[t.word] === w && i >= t.a && i <= t.b) for (const l of w.letters) {
      if (bx > l.x - 2 && bx < l.x + l.w + 2 && Math.abs(at.y - (l.base - l.w * .4)) < w.fs) { l.ty = c.R * .22; if (c.under !== l) { c.under = l; l.vy += Math.min(90, 30 + Math.abs(want - c.p) * .2); l.vturn += (bx < l.x + l.w / 2 ? 1 : -1) * .16; c.note(l.ch.charCodeAt(0) + k0(l), .45); } }
    }
    if (stepWord(w, dt, still)) busy = true;
  }
  if (c.under) by += c.under.y * .8 * (Math.abs(bx - c.under.x - c.under.w / 2) < c.under.w ? 1 : 0);
  // Landings
  if (!still) for (const h of run.hits) if ((prevI < h.i) !== (i < h.i) && Math.abs(i - prevI) < 400) { const w = c.words[h.what]; if (w) for (const l of w.letters) { const d = Math.abs(l.x + l.w / 2 - at.x); if (d < l.w * 1.5 && Math.abs(l.base - at.y) < w.fs * 1.4) { l.vy += 170 / (1 + d / l.w); l.vturn += (at.x < l.x + l.w / 2 ? 1 : -1) * .5 / (1 + d / l.w); } } if (h.what === 'dot') { c.note(12, 1); const l = c.words['Say hi'].letters.at(-1); l.vy += 150; l.vturn += .5; } }
  prevI = i;

  const grow = still ? 1 : run.part('hi', 'end', i), dot = c.words['Say hi'].letters.at(-1).dot, r = c.R + (dot.r * 1.04 - c.R) * grow * grow; // by the time it lands it is exactly a dot
  ball.scale.setScalar(r * (1 + nudge.y)); nudge.v += (-nudge.y * 420 - nudge.v * 14) * dt; nudge.y += nudge.v * dt; if (Math.abs(nudge.v) + Math.abs(nudge.y) > .002) busy = true;
  if (grip) {
    grip.style.transform = `translate3d(${Math.max(0, Math.min(c.W - 56, bx - 28))}px,${by - 28}px,0)`;
    const inside = Object.values(c.machines).some(({ b }) => b && bx > b.x - 20 && bx < b.x + b.w + 20 && by > b.y - 20 && by < b.y + b.h + 20) ? 'none' : ''; // over an instrument, your hand gets the instrument
    if (grip.style.pointerEvents !== inside) grip.style.pointerEvents = inside;
  }
  ball.position.set(bx, -by, at.z); ball.rotation.set(0, 0, 0); ball.rotateX(.5); ball.rotateY(.35); ball.rotateOnWorldAxis(Z, roll);
  for (const m of Object.values(c.machines)) if (!m.b || (m.b.y < view[1] + 300 && m.b.y + m.b.h > view[0] - 300)) { if (m.update(i, time, dt, at)) busy = true; }
  stage.lean.x += ((pointer.on ? pointer.cx / c.W - .5 : 0) - stage.lean.x) * Math.min(1, dt * 4); stage.lean.y += ((pointer.on ? .5 - pointer.cy / c.vh : 0) - stage.lean.y) * Math.min(1, dt * 4);
  if (Math.abs((pointer.on ? pointer.cx / c.W - .5 : 0) - stage.lean.x) > .002) busy = true;
  const snap = Math.round(y * stage.size.dpr) / stage.size.dpr; // whole device pixels, or the letters go soft
  stage.look(snap); canvas.style.transform = `translate3d(0,${snap - stage.size.over}px,0)`;
  stage.slip = y - snap; screen.value.set(c.W, stage.size.h + stage.size.over * 2, stage.size.dpr);
  c.ball = { x: bx, y: by - y }; const ease = 1 - Math.exp(-dt * 14); at.vx = (at.vx ?? 0) + (Math.max(-6000, Math.min(6000, (bx - wasX) / dt)) - (at.vx ?? 0)) * ease; at.vy = (at.vy ?? 0) + (Math.max(-6000, Math.min(6000, (by - wasY) / dt)) - (at.vy ?? 0)) * ease; wasX = bx; wasY = by;
  nib.begin(); for (const m of Object.values(c.machines)) m.thread?.(nib, i); nib.end();
  if (drawing.seen) { drawing.draw(i, at, { x: bx, y: by, r }, { gap, work: performance.now() - began, sheet: dock.sheet() }); if (Math.hypot(at.vx, at.vy) > 1) busy = true; }
  stage.render();
  return busy;
}
const nudge = { y: 0, v: 0 }, grip = $('#ball');
const Z = new THREE.Vector3(0, 0, 1), k0 = l => Math.round(l.x / 50);

// --- Only draw when something has changed -----------------------------------------------------------------------------
let raf = 0, idle = 0;
function tick(now) {
  raf = 0; gap = now - last; const dt = Math.min(.05, Math.max(.001, gap / 1000)); last = now;
  const busy = frame(dt); idle = busy ? 0 : idle + 1;
  if (busy) pace(now);
  if (idle < 8 || drawing.on) raf = requestAnimationFrame(tick);
}
// If the screen can't keep up, draw fewer pixels rather than fewer frames.
let seen = [], prevNow = 0, cuts = 0;
function pace(now) {
  const d = now - prevNow; prevNow = now; if (d > 250 || cuts > 3) return; seen.push(d); if (seen.length < 50) return;
  const mid = seen.sort((a, b) => a - b)[25]; seen = [];
  if (mid > 21 && stage.size.dpr > 1) { cuts++; keep.dpr = C.dpr = Math.max(1, stage.size.dpr * .82); stage.resize(C.W, C.vh, C.dpr); C.machines.minds.density(C.dpr); }
}
wakeUp = () => { idle = 0; if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };

// A frame has really been shown, so whatever moves next starts from what is on screen.
const nap = ms => new Promise(r => setTimeout(r, ms)), shown = () => Promise.race([new Promise(r => requestAnimationFrame(() => setTimeout(r))), nap(200)]);
await Promise.race([Promise.allSettled([document.fonts.load('100px Gloock'), document.fonts.load('500 20px Figtree')]), nap(6000)]);
// Building the page holds everything up for a moment, so set the glaze rising first. It keeps going on its own.
opening.level(88, 1.2); await shown(); await shown();
try { boot(); } catch (e) { console.warn('3D is off:', e); C = null; root.classList.remove('gl'); opening.fail(); root.classList.remove('dead'); }
if (C) {
  addEventListener('scroll', wakeUp, { passive: true });
  addEventListener('visibilitychange', wakeUp);
  addEventListener('pointermove', e => { Object.assign(pointer, { x: e.pageX, y: e.pageY, cx: e.clientX, cy: e.clientY, on: e.pointerType !== 'touch', taken: !!e.target.closest?.('.mind,.dock,.census') }); press(e); wakeUp(); }, { passive: true });
  root.addEventListener('pointerleave', () => { pointer.on = false; wakeUp(); });
  let w0 = root.clientWidth, h0 = innerHeight, wait;
  new ResizeObserver(() => { const w = root.clientWidth, h = innerHeight; if (w === w0 && (Math.abs(h - h0) < 140 && matchMedia('(pointer:coarse)').matches) && Math.abs(root.scrollHeight - h0 - C.maxScroll) < 4) return; clearTimeout(wait); wait = setTimeout(() => { w0 = w; h0 = h; layout(); wakeUp(); }, 120); }).observe(document.body);
  addEventListener('resize', () => document.body.dispatchEvent(new Event('x')));
  // Behind the loading screen: draw the first frames and compile everything, so nothing hitches once it opens.
  const show = !still && scrollY < 30 && location.hash.length < 2;
  if (show) { intro = 0; waiting = true; }
  wakeUp(); await nap(60); await Promise.race([stage.renderer.compileAsync(stage.scene, stage.camera).catch(() => {}), nap(2500)]);
  await shown(); await opening.brim(); opening.open();
  if (show) { waiting = false; wakeUp(); setTimeout(() => { if (scrollY < 30) drawing.wink(); }, 3600); } else root.classList.remove('loading');
}

// --- Touching things -------------------------------------------------------------------------------------------------
function letterAt(x, y) {
  if (!C) return null;
  for (const w of Object.values(C.words)) if (y > w.top - 10 && y < w.bottom + 10) for (const n of w.lines) if (y > n.base - n.fs * .76 && y < n.base + n.fs * .06) for (const l of n.letters) if (x > l.x0 && x < l.x0 + l.w0 && y > n.base - n.fs * (/[a-z]/.test(l.ch) && !/[bdhtkli]/.test(l.ch) ? .54 : .76)) return l;
  return null;
}
function press(e) {
  if (e.pointerType === 'touch') return;
  const l = letterAt(e.pageX, e.pageY); if (l === held) return;
  if (held) held.held = false; held = l; if (l) { l.held = true; sound.note(l.ch.charCodeAt(0) + k0(l), .35); }
}
if (C) {
  document.querySelector('main').addEventListener('pointerdown', e => {
    if (still || e.target.closest('a,button')) return;
    const l = letterAt(e.pageX, e.pageY);
    if (l) { l.vz += 11; l.vy += 60; l.vturn += (e.pageX < l.x0 + l.w0 / 2 ? 1 : -1) * 1.3; sound.on() && sound.note(l.ch.charCodeAt(0) + k0(l), .9); wakeUp(); }
  });
  addEventListener('blur', () => { if (held) held.held = false; held = null; pointer.on = false; });
  grip.hidden = false;
  grip.onclick = () => { nudge.v += 6; dock.next(); };
  $('#boots').onclick = () => { C.machines.cat.pet(); sound.purr(); wakeUp(); };
}
const SPRING = springCSS(), copy = (btn, text) => btn.addEventListener('click', async () => { sound.note(7, .8); sound.note(11, .7, .07); btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); let ok = true; try { await navigator.clipboard.writeText(text()); } catch { ok = false; } btn.textContent = ok ? 'Copied' : 'Select it instead'; clearTimeout(btn.t); btn.t = setTimeout(() => { btn.textContent = 'Copy'; }, 1600); });
copy($('#copymail'), () => 'bryce.rambach@gmail.com'); copy($('#copy'), () => $('#bezier').textContent); copy($('#copyspring'), () => SPRING.css); $('#spring').textContent = SPRING.css.split(', ').slice(0, 4).join(', ') + ', …)';
export const site = { drawing, replay() { intro = 0; for (const l of C.words['Bryce Rambach'].letters) l.up = l.vup = l.on = 0; }, get C() { return C; }, get stage() { return stage; }, frame, wake: () => wakeUp(), stop() { cancelAnimationFrame(raf); raf = 1; } };
window.site = site; window.ready = true;
