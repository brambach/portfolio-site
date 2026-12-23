// Where the ball goes. Each stretch starts where the last one ended.
import { Run } from './run.js';

export function plan(C, words, M) {
  const { R, W, vh, mobile, z } = C, run = new Run(R, z), L = name => words[name].lines, sag = run.sag;
  C.run = run;
  const wallL = mobile ? R + z / 1800 * W / 2 + 1.5 : R * 1.1 + z / 1800 * W / 2 + 4, wallR = W - wallL, front = mobile ? z : z + R * 2.6;
  const topAt = (line, x) => Run.onto(line, R, x);

  // Off the end of a line, down a margin, and round a bend onto the next line, going the other way.
  const down = (side, y, tz = z, inset = 0) => { const x = side > 0 ? wallR - inset : wallL + inset; if (y - run.py > 40) { if (mobile && Math.abs(x - run.px) > R * 5) run.hop(x, run.py + R * 2.4, R * 1.6, tz); const k = Math.min(y, run.py + ((x - run.px) ** 2) * sag * .8); run.fall(x, Math.min(k, y - 20), tz); run.line(x, y, null, tz); } else run.fall(x, y, tz); };
  const enter = (line, dir, word, gap = R * 6) => {
    const end = dir < 0 ? line.x1 + R * .7 : line.x0 - R * .5, ty = topAt(line, dir < 0 ? line.x1 - R * .8 : line.x0 + R * .8), side = dir < 0 ? 1 : -1;
    if (mobile || (dir < 0 ? wallR - end : end - wallL) < R * 1.1) { // no room for a bend: bounce off the edge of the page
      down(side, ty - R * 4.5, mobile ? front : z); run.way = dir; run.hop(dir < 0 ? line.x1 - R * 1.6 : line.x0 + R * 1.6, topAt(line, dir < 0 ? line.x1 - R * 1.6 : line.x0 + R * 1.6), R * .4, z).hit(word);
      run.over(line, dir, { [dir < 0 ? 'to' : 'from']: run.px, word });
    } else {
      down(side, ty - gap, z, R * .5); const x = run.px, y = run.py, ey = ty - R * .25;
      run.curve([x, y + (ey - y) * .62, x + (end - x) * .28, ey, end, ey], { side: dir });
      run.over(line, dir, { word });
    }
  };

  // --- Bryce Rambach
  const N = L('Bryce Rambach');
  run.put(N[0].letters[0].x + N[0].letters[0].w * .4, 0); run.y[0] = topAt(N[0], run.px); run.sync(run.py / vh);
  run.over(N[0], 1, { from: run.px, word: 'Bryce Rambach' });
  if (N[2]) { enter(N[1], -1, 'Bryce Rambach'); enter(N[2], 1, 'Bryce Rambach'); }
  else run.over(N[1], 1, { from: run.px - R, land: true, word: 'Bryce Rambach' });
  run.sync(.09);

  // --- Benchmark Motion: into the swing, and off the far edge of the page
  const B = L('Benchmark Motion'), S = M.swing;
  enter(B[0], -1, 'Benchmark Motion'); enter(B[1], 1, 'Benchmark Motion');
  { const gx = S.tee - R * (mobile ? 9 : 8), gy = S.ground; run.mark('address');
    if (mobile) { down(1, gy - S.b.h * .92); }
    const x = run.px, y = run.py;
    if (mobile) run.curve([x, y + 60, x, y + S.b.h * .1, S.b.x + S.b.w - 4, y + S.b.h * .16], null).fall(wallL + R * 2, gy - R * 5).curve([wallL + R * 2, gy - R, gx - R * 2, gy, gx, gy], { side: 1 });
    else { run.fall(x + R * 1.5, y + R * 3); const [a, c] = [run.px, run.py]; run.curve([a + R * .8, c + (gy - c) * .55, gx - R * 5, gy, gx, gy], { side: 1 }); }
    run.line(S.tee - R * .4, gy, { side: 1 }, S.z).sync(.86).dwell(vh * .24, 'swing'); C.hitAt = run.n - 1;
    const h = S.b.h * .3; run.hop(wallR, gy - h * .55, h * .5, z + R); run.mark('bounce').sync(mobile ? .34 : .38); }

  // --- AI teammate: drop through the space between the words, then down the conversation
  const A = L('AI teammate'), T = M.messages.list, tw = mobile ? A[1] : A[0], i0 = tw.letters.findIndex(l => l.ch === 't');
  run.way = -1;
  if (mobile) { enter(A[0], 1, 'AI teammate'); enter(A[1], -1, 'AI teammate'); }
  else { const x = tw.x1 - R * 1.4; run.fall(x, topAt(tw, x)).hit('AI teammate'); const g0 = tw.letters[i0 - 1], gx = (g0.x + g0.w + tw.letters[i0].x) / 2; run.over(tw, -1, { to: x, from: tw.letters[i0].x + R * .2, word: 'AI teammate' }); run.fall(gx, tw.base - tw.fs * .3, z + (mobile ? 0 : 0)); run.sync(.4); }
  run.mark('landed');
  // Off the open end of each message and onto the next one, never through it.
  const lip = R * .35, off = [Math.max(T[0].x + T[0].w + lip, T[1].x + R * 2), Math.min(T[1].x - lip, T[2].x + T[2].w - R * 2), T[2].x - lip];
  T.forEach((m, k) => {
    const top = m.y - R, dir = k === 0 ? 1 : -1, x = k === 0 ? Math.min(m.x + m.w * .4, Math.max(m.x + R * 2, run.px)) : off[k - 1] + (k === 1 ? R * .8 : -R * .8);
    run.fall(x, top); run.mark('m' + k).hit(null); run.way = dir;
    run.hop(x + (off[k] - x) * .4, top, R * 1.1).line(off[k], top);
  });
  run.sync(.5);

  // --- Psyche: over the word, down between the faces
  const P = L('Psyche')[0], V = M.minds;
  enter(P, 1, 'Psyche'); run.pace = 1; run.sync(.4);
  if (mobile) down(1, V.b.y + R * 2, z + R * .4);
  run.fall(V.cx, V.b.y + V.b.h * .1, z + R * .4).mark('vase'); run.pace = 2.6; run.curve([V.cx, V.b.y + V.b.h * .3, V.cx, V.b.y + V.b.h * .7, V.cx, V.b.y + V.b.h * .94], null); run.mark('vaseEnd').sync(.62); run.pace = 1;

  // --- Dervo: back over the word, along under it, and out to the row that's stuck
  const D = L('Dervo')[0], Q = M.abacus;
  { const ty = topAt(D, D.x1 - R), ex = D.x1 + R * .7, y1 = ty - R * 8;
    if (run.px > ex + R * 3) { run.fall(run.px + R, y1, z); run.curve([run.px, y1 + R * 6.4, ex + R * 4, ty - R * .2, ex, ty - R * .2], { side: -1 }); run.over(D, -1, { word: 'Dervo' }); }
    else enter(D, -1, 'Dervo');
    run.mark('dervo');
    if (mobile) { down(-1, Q.y - R * 5); run.hop(Q.x0 + R * 8, Q.y, R * 1.2, z); }
    else { down(-1, D.base - R * .2, z, 0); const y = D.base + R * 2.9, l = wallL + R * .5; run.fall(l, D.base + R * .8); run.curve([l, y - R * .4, l + R * .8, y, l + R * 3.4, y], { side: 1 }).line(Q.x0 - R * 6, y + R * .8, { side: 1 }).curve([Q.x0 - R * 2.4, y + R * 1.2, Q.x0 - R * 3.4, Q.y - R * .6, Q.x0 + R, Q.y - R * .1], { side: 1 }); run.fall(Q.x0 + R * 1.6, Q.y); }
    run.way = 1; run.line(Q.meet, Q.y).mark('stuck').sync(mobile ? .62 : .6).dwell(vh * .1).line(Q.push, Q.y).mark('stuckEnd'); run.hop(Q.x1 + R * .5, Q.y + R * .5, R * 2.6, z + R * 1.6); }

  // --- Trace: three times round, then never again
  const TR = L('Trace')[0], O = M.loop;
  enter(TR, -1, 'Trace');
  { const { cx, cy, r } = O, lift = R * 1.7, yb = cy + r, d = mobile ? 1 : -1; // on a phone it goes round the other way, so the ball never has to cross the text
    if (mobile) { down(-1, cy - r * .9); run.curve([wallL, cy + r * .5, cx - r * .9, yb, cx, yb], { side: 1 }); }
    else { const x = Math.min(run.px - R * 1.5, O.b.x + O.b.w + R * 2); run.fall(x, cy - r * .5); run.curve([x - R * .6, cy + r * .62, cx + r * .72, yb, cx, yb], { side: -1 }); }
    run.sync(.87).mark('loop'); run.pace = .8;
    run._trace(t => { const a = t * 3 * Math.PI * 2; return [cx + d * Math.sin(a) * r, cy + Math.cos(a) * r, z + lift * 3 * t]; }, Math.PI * 6 * r, { side: d, pins: false });
    run.mark('loopEnd').sync(mobile ? .4 : .43); run.pace = 1;
    if (mobile) run.curve([cx + r * .5, yb, W - wallL - R * 4, yb + R * .4, W - wallL - R * 2.2, yb + R * 1.4], { side: 1 }, z + R);
    else run.curve([cx - r * .5, yb, O.b.x + R * 3, yb + R * .5, wallL + R * 2.4, yb + R * 1.6], { side: -1 }, z + R); }

  // --- easeprint: the track is the curve
  const E = L('easeprint')[0], K = M.curve;
  enter(E, mobile ? -1 : 1, 'easeprint');
  { const [sx, sy] = K.at(0); if (mobile) { down(-1, sy - R * 5); run.hop(sx, sy, R * 1.2, z); } else run.fall(sx, sy, z);
    run.sync(.4).mark('curve'); run.way = 1; const n = 160; for (let i = 1; i <= n; i++) { const p = K.at(i / n); run.put(p[0], p[1]); } run.mark('curveEnd').sync(.52); }

  // --- dryline: downhill over twenty trails
  const Y = L('dryline')[0], X = M.posts;
  if (mobile) { enter(Y, -1, 'dryline'); } else enter(Y, -1, 'dryline');
  { const f = X.list[0], x = f.x;
    if (mobile) { down(-1, f.top - R * 4, front); run.hop(x, f.top - R, R, z); }
    else { const a = run.px - R * 2; run.fall(a, Math.min(f.top - R * 4.4, run.py + R * 3)); const yy = run.py; run.curve([a - (a - x) * .4, yy + R * .4, x + R * 9, f.top - R * 3.6, x + R * 3.2, f.top - R * 3.2], { side: -1 }); run.hop(x, f.top - R, R * .5); }
    run.mark('posts').sync(mobile ? .5 : .42); run.way = 1;
    for (let k = 1; k < 20; k++) { const p = X.list[k]; run.hop(p.x, p.top - R, X.pitch * .26 + (k > 14 ? 0 : 4)); } run.mark('postsEnd').sync(.62); run.hop(wallR, X.b.y + X.b.h, R * 2); }

  // --- comehome: Boots has opinions about the ball
  const H = L('comehome')[0], G = M.cat;
  enter(H, -1, null);
  { // stop at her paws
    let q = run.n - 1; while (q > 0 && run.x[q] < G.stop) q--; const cut = q + 1; for (const a of ['x', 'y', 'z', 'w', 'spin', 'g']) run[a].length = cut;
    run.touch.push({ a: cut - Math.round((H.x1 - G.stop) / 3), b: cut - 1, word: 'comehome' });
    run.sync(mobile ? .58 : .74).dwell(vh * .26, 'cat'); run.way = 1; }

  // --- Say hi: and the ball turns out to be the dot
  const I = L('Say hi')[0], dot = I.letters.at(-1).dot, h = I.letters.at(-2);
  { const gx = C.gutter; run.hop(gx, run.py + R * 6, R * 5, front); run.line(gx, topAt(I, h.x + h.w * .2) - vh * .3, null, front);
    const tx = h.x + h.w * .24, ty = topAt(I, tx); run.fall(tx, ty, z).hit('Say hi');
    run.mark('hi'); run.hop(dot.x, dot.y, Math.max(R * 2.2, (ty - dot.y) + R * 1.6), z); run.mark('end').hit('dot'); }
  return run;
}
