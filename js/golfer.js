// A golfer you can stop at any instant. Heights are in body heights: x towards the target, y up, z out of the page.
// It isn't anyone's swing. It's a figure with real proportions, moved by joint angles, so every number can be read off it.
export const TIMES = { address: 0, top: .92, impact: 1.18, finish: 1.86 };
const { top: T1, impact: T2, finish: T3 } = TIMES, D = Math.PI / 180;
const sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const DOWN_ARM = unit([0, -.93, .37]), DOWN_CLUB = unit([0, -.775, .632]), ARM = .345, CLUB = .535;
export const BALL = [.035, .012, .552];

/** Two bones and a joint that bends towards the pole. */
function joint(a, c, l1, l2, pole) {
  const d = sub(c, a), L = Math.min(len(d), (l1 + l2) * .9995), u = unit(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = unit(sub(pole, u.map(v => v * dot(pole, u))));
  return add(add(a, u, x), p, h);
}
/** Value through the four moments: [address, top, impact, finish], each stretch with its own feel. */
const through = (t, v, lead = 0) => t < T1 - lead ? mix(v[0], v[1], sm((t - .06) / (T1 - lead - .06))) : t < T2 ? mix(v[1], v[2], Math.max(0, (t - T1 + lead) / (T2 - T1 + lead)) ** 1.55) : mix(v[2], v[3], 1 - (1 - (t - T2) / (T3 - T2)) ** 2.6);

export function golfer(t) {
  t = Math.max(0, Math.min(T3, t)); const p = Math.max(0, (t - T1) / (T2 - T1)), f = Math.max(0, (t - T2) / (T3 - T2)), back = sm((t - .06) / (T1 - .06));
  const hips = through(t, [0, -46, 38, 92], .07) * D, chest = through(t, [0, -92, 22, 116], .02) * D;
  const lean = (t < T2 ? 36 : mix(36, 3, sm(f * 1.15))) * D, side = through(t, [0, .05, -.15, -.03]);
  const pelvis = [through(t, [0, -.018, .052, .105], .05), through(t, [.487, .478, .492, .518]), through(t, [-.072, -.066, -.05, .005])];
  const U = unit([side, Math.cos(lean), Math.sin(lean)]), E1 = unit(sub([1, 0, 0], U.map(v => v * U[0]))), E3 = cross(E1, U);
  const ax = (a, k) => add(E1.map(v => v * Math.cos(a) * k), E3, -Math.sin(a) * k);
  const mid = add(pelvis, U, .145), C = add(pelvis, U, .272), face = add(E1.map(v => v * Math.sin(chest)), E3, Math.cos(chest));
  const SL = add(C, ax(chest, .112)), SR = add(C, ax(chest, -.112));
  const hx = [Math.cos(hips), 0, -Math.sin(hips)], HL = add(pelvis, hx, .052), HR = add(pelvis, hx, -.052);
  // hands: round the chest on a plane, as far out as a straight leading arm will reach, then the trailing one
  const TOP = -2.16, END = 2.62, a = t < T1 ? TOP * back : t < T2 ? TOP * (1 - p ** 1.8) + .1 * p ** 3 : mix(.1, END, 1 - (1 - f) ** 3.05);
  const COCK = 1.86, w = t < T1 ? -COCK * sm((t - .2) / (T1 - .22)) : t < T2 ? -COCK * (1 - Math.max(0, (p - .22) / .78) ** 2.3) - .1 * p ** 3 : mix(-.1, COCK * 1.06, 1 - (1 - Math.min(1, f / .85)) ** 3.4);
  const aim = q => unit(add([Math.sin(q), 0, 0], DOWN_ARM, Math.cos(q))), d = aim(a), reach = (S, l) => { const s = sub(S, C), k = dot(d, s); return k + Math.sqrt(Math.max(0, k * k - dot(s, s) + l * l)); };
  const G = add(C, d, mix(reach(SL, ARM), reach(SR, ARM), sm((f - .04) / .4)) * (1 - .3 * sm((f - .4) / .6))), c = unit(add([Math.sin(a + w), 0, 0], DOWN_CLUB, Math.cos(a + w)));
  const head = add(G, c, CLUB), butt = add(G, c, -.045), gl = add(G, c, -.018), gr = add(G, c, .03);
  const EL = joint(SL, gl, .178, .172, add([.35, -1, -.1], face, -.2)), ER = joint(SR, gr, .178, .172, add([-.45, -1, 0], face, -.5));
  // feet: the trailing heel comes up as the weight goes through
  const up = sm((f - .02) / .75), hot = sm((p - .55) / .45) * .25, AL = [.142, .045, -.012], AR = [mix(-.142, -.112, up), mix(.045, .118, Math.max(up, hot * .5)), mix(-.012, .012, up)], TL = [.178, .016, .098], TR = lerp([-.166, .016, .1], [-.104, .016, .075], up);
  const KL = joint(HL, AL, .238, .222, [.22 - .1 * back, 0, 1]), KR = joint(HR, AR, .238, .222, lerp([-.16, 0, 1], [.85, 0, .55], Math.max(up, hot)));
  const N = add(C, U, .05), H0 = [-.012, .858, .172], H1 = add(add(C, U, .132), [.012, 0, .012]), skull = lerp(H0, H1, sm((f - .12) / .7));
  return { t, a, w, hips, chest, pelvis, mid, C, N, U, face, skull, SL, SR, EL, ER, G, gl, gr, HL, HR, KL, KR, AL, AR, TL, TR, head, butt, c, hx, sx: ax(chest, 1), look: lerp([0, -.75, .66], [.93, -.1, .25], sm((f - .2) / .6)) };
}
/** Angles read back off the joints, in degrees, the way you'd measure a photograph. */
export function measure(g) {
  const turn = v => Math.atan2(-v[2], v[0]) / D; const s = sub(g.SL, g.SR), h = sub(g.HL, g.HR), fore = unit(sub(g.gl, g.EL));
  return { shoulders: Math.round(Math.abs(turn(s))), hips: Math.round(Math.abs(turn(h))), wrist: Math.round(Math.acos(Math.max(-1, Math.min(1, dot(fore, g.c)))) / D), elbow: Math.round(180 - Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(g.ER, g.SR)), unit(sub(g.gr, g.ER)))))) / D) };
}
/** Clubhead speed at every step of the swing, 0 to 1 of its fastest. */
export function speeds(n) { const h = T3 / n, o = []; for (let i = 0; i <= n; i++) o.push(len(sub(golfer(Math.min(T3, i * h + h / 2)).head, golfer(Math.max(0, i * h - h / 2)).head))); const m = Math.max(...o); return o.map(v => v / m); }
