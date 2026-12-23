// Psyche. 53,793 dots, one per mind, standing as two faces with a vase between them. The ball drops through the vase,
// and what was figure turns to ground.
import * as THREE from 'three';

const COUNT = 53793;
// Half the gap between the two faces, from forehead to throat, then around the back of the head. Units: 1 is the band's height.
const PROFILE = 'M .330 .045 C .285 .075 .262 .125 .256 .180 C .252 .220 .256 .245 .262 .268 C .270 .290 .268 .305 .256 .325 C .238 .355 .206 .392 .180 .425 C .168 .440 .172 .456 .192 .463 C .210 .468 .222 .472 .222 .484 C .222 .496 .205 .505 .199 .520 C .195 .533 .204 .543 .218 .549 C .208 .555 .200 .566 .203 .581 C .206 .597 .222 .602 .228 .615 C .234 .630 .220 .648 .218 .670 C .216 .702 .240 .722 .275 .728 C .318 .735 .352 .728 .378 .742 C .398 .755 .402 .800 .396 .850 C .390 .900 .372 .940 .350 .975 L .800 .975 C .760 .900 .752 .800 .772 .720 C .800 .620 .850 .520 .846 .390 C .842 .200 .730 .045 .560 .022 C .470 .010 .385 .018 .330 .045 Z';

export function minds(C) {
  const b = C.box('[data-machine=minds]'), { R, mobile } = C, W = b.w, H = b.h, cx = b.x + W / 2;
  // Where the faces are, painted once and read back dot by dot.
  const S = 2, c = document.createElement('canvas'); c.width = Math.ceil(W / S); c.height = Math.ceil(H / S);
  const q = c.getContext('2d', { willReadFrequently: true }), p = new Path2D(PROFILE), size = mobile ? Math.min(H * .86, W * .5 / .52) : H * .97, top = (H - size) * .5;
  for (const d of [1, -1]) { q.setTransform(d * size / S, 0, 0, size / S, W / 2 / S, top / S); q.fill(p); }
  const px = q.getImageData(0, 0, c.width, c.height).data;
  const pos = new Float32Array(COUNT * 3), kind = new Float32Array(COUNT), seed = new Float32Array(COUNT);
  const step = Math.sqrt(W * H / COUNT), hex = Math.sqrt(2 / Math.sqrt(3)) * step, rowH = hex * Math.sqrt(3) / 2;
  // A close-packed crowd, everyone a little out of line. Count out exactly 53,793 places.
  const rows = Math.round(H / rowH); let n = 0, rnd = 7; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < rows; r++) {
    const m = Math.floor((COUNT - n) / (rows - r));
    for (let k = 0; k < m; k++, n++) {
      const x = (k + .5 + (r % 2 ? .25 : -.25)) / m * W + (rand() - .5) * step * .5, y = (r + .5) / rows * H + (rand() - .5) * step * .5;
      const i = (Math.min(c.height - 1, Math.max(0, Math.floor(y / S))) * c.width + Math.min(c.width - 1, Math.max(0, Math.floor(x / S)))) * 4;
      pos[n * 3] = b.x + x; pos[n * 3 + 1] = -(b.y + y); kind[n] = px[i + 3] / 255; seed[n] = rand();
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, -(b.y + H / 2), 0), Math.hypot(W, H) / 2);
  const U = { ball: { value: new THREE.Vector3(0, 1e5, 0) }, R: { value: R }, poke: { value: new THREE.Vector4(0, 1e5, 0, 0) }, flip: { value: new THREE.Vector4(cx, -b.y, 0, 0) }, wave: { value: new THREE.Vector4(0, 0, -1, 0) }, time: { value: 0 }, size: { value: step }, dpr: { value: C.dpr }, band: { value: new THREE.Vector4(-b.y, H, C.W, 0) } };
  const vert = shadow => `
    attribute float kind, seed; uniform vec3 ball; uniform vec4 poke, flip, wave, band; uniform float R, time, size, dpr; varying float vBlue, vLift;
    void main() {
      vec3 p = position; float lift = .35 + .65 * seed;
      // idle: everyone shifts their weight now and then
      lift += .5 * smoothstep(.93, 1., sin(time * (.5 + seed) + seed * 90.));
      // make way for the ball, and close up again behind it
      vec2 d = p.xy - ball.xy; float behind = max(0., d.y), l = length(vec2(d.x, d.y > 0. ? d.y * .16 : d.y));
      float push = R * 1.5 * exp(-l * l / (R * R * 2.2)) * smoothstep(R * 26., 0., behind);
      float below = smoothstep(R * 1.3, -R * 1.3, d.y); // under the ball they're nudged down, behind it only sideways
      p.xy += normalize(vec2(sign(d.x + .001) * (abs(d.x) + R * .35), -below * R * 1.1)) * push;
      lift += push / R * 1.6;
      vec2 e = p.xy - poke.xy; float k = poke.z * exp(-dot(e, e) / (poke.w * poke.w)); p.xy += normalize(e + .001) * k * poke.w * .42; lift += k * 2.2;
      // a change of mind spreads outwards from where the ball fell in
      float far = distance(position.xy, flip.xy) + (seed - .5) * 90., f = smoothstep(flip.z, flip.z - 60., far);
      float edge = 1. - min(1., abs(far - flip.z) / 90.); lift += edge * 1.6 * step(1., flip.z);
      float w = distance(position.xy, wave.xy) - wave.z; float ring = exp(-w * w / 900.) * wave.w; lift += ring * 3.; f = mix(f, 1. - f, step(0., -w) * step(.001, wave.w) * smoothstep(0., .5, wave.w));
      vBlue = mix(kind, 1. - kind, f); vLift = lift;
      float y = (band.x - position.y) / band.y, fade = smoothstep(0., .085, y + (seed - .5) * .05) * smoothstep(1., .915, y + (seed - .5) * .05);
      float s = size * (.86 + .16 * lift) * mix(.94, 1.04, vBlue) * fade;
      ${shadow ? 'p.xy += vec2(.42, -.55) * size * (.35 + lift * .75); p.z = 1.; s *= 1.25;' : 'p.z = 3. + lift * size;'}
      vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = s * dpr;
    }`;
  const mat = shadow => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: vert(shadow), fragmentShader: shadow ? `
    varying float vBlue, vLift; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.11, .16, .47, .34 * smoothstep(1., .25, r)); }` : `
    varying float vBlue, vLift; void main() {
      vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard;
      vec3 n = vec3(p.x, -p.y, sqrt(1. - r)); float l = max(0., dot(n, normalize(vec3(-.5, .65, .75))));
      vec3 c = mix(mix(vec3(.80, .79, .80), vec3(1., .995, .97), l), mix(vec3(.05, .10, .40), vec3(.13, .28, .80), l), vBlue);
      c += pow(max(0., dot(n, normalize(vec3(-.42, .55, .95)))), 18.) * mix(.05, .5, vBlue);
      gl_FragColor = vec4(c, smoothstep(1., .72, r));
    }` });
  const a = new THREE.Points(g, mat(true)), d = new THREE.Points(g, mat(false)); a.renderOrder = 1; d.renderOrder = 2; C.group.add(a, d);
  let poke = 0, wt = 9;
  return {
    b, cx, ambient: true,
    density(d) { U.dpr.value = d; },
    touch(x, y) { U.wave.value.set(x, -y, 0, 1); wt = 0; },
    update(i, t, dt, o) {
      U.time.value = C.still ? 0 : t; U.ball.value.set(o.x, C.still ? 1e5 : -o.y, o.z);
      const f = C.still ? 0 : C.run.part('vase', 'vaseEnd', i); U.flip.value.set(cx, -(b.y + H * .12), f > 0 ? f * Math.hypot(W / 2, H) * 1.16 : 0, 0);
      const P = C.pointer, near = P.on && P.y > b.y && P.y < b.y + H; poke += ((near ? 1 : 0) - poke) * Math.min(1, dt * 8);
      const v = U.poke.value; if (near) { v.x += (P.x - v.x) * Math.min(1, dt * 14); v.y += (-P.y - v.y) * Math.min(1, dt * 14); } v.z = poke; v.w = mobile ? 34 : 58;
      wt += dt; U.wave.value.z = wt * 620; U.wave.value.w = Math.max(0, Math.min(1, 2.2 - wt * 1.1));
      return true;
    },
  };
}
