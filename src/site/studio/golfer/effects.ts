import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  ShadowMaterial,
  LineLoop,
  SphereGeometry,
  Vector3,
} from 'three';
import { add, impact, motion, sample, type Swing } from '../../tahoe/swing/pose';
import take from '../../tahoe/swing/take.json';
import { clubFrame } from './body';
import { waveMaterial } from './shaders';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const point = (p: Swing) => {
  const { toe, y } = clubFrame(p);
  return new Vector3(...add(add(p.tip, y, -46), toe, 24));
};
export const strike = point(motion(sample(impact)));

export function ballPosition(t: number, out = new Vector3()) {
  const u = Math.max(0, t - impact);
  return out.set(20500 * u, 7200 * u - 13400 * u * u, -1530 * u).add(strike);
}

const samples = 400;
// Interpolate through the recorded clubhead positions. The take skips
// frames near the top, so straight joins there would have visible corners.
function samplePath() {
  const frames = take.map((row) => row[0]);
  frames.push(sample(impact));
  frames.sort((a, b) => a - b);
  const curve = new CatmullRomCurve3(frames.map((frame) => point(motion(frame))));
  let k = 0;
  return Array.from({ length: samples + 1 }, (_, i) => {
    const frame = sample(i / samples);
    while (frames[k + 1] < frame) k++;
    const f = (frame - frames[k]) / (frames[k + 1] - frames[k]);
    return { p: curve.getPoint((k + f) / (frames.length - 1)), axis: new Vector3(...motion(frame).direction) };
  });
}
const path = samplePath();

const amber = new Color(0xe57a2e);
const gold = new Color(0xffd37d);
const pineShadow = new Color(0x1e2a24);
const goldenShadow = new Color(0x57371f);

// One strip with a slim gold ridge. Its full width never exceeds 20 mm
// in capture space, even during the fastest part of the downswing.
function ribbon(root: Group) {
  const count = 96;
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute((count + 1) * 9, 3);
  const colors = new Float32BufferAttribute((count + 1) * 12, 4);
  const indices = [];
  const tint = new Color();
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    for (let j = 0; j < 3; j++) {
      const center = j === 1;
      tint.copy(amber).lerp(gold, u * (center ? 1 : 0.16));
      colors.setXYZW(i * 3 + j, tint.r, tint.g, tint.b, u ** 0.9 * (center ? 1 : 0.88));
      if (i && j < 2) {
        const a = i * 3 + j;
        indices.push(a - 3, a - 2, a, a - 2, a + 1, a);
      }
    }
  }
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  geometry.setIndex(indices);
  const material = new MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    toneMapped: false,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
  });
  const trail = new Mesh(geometry, material);
  trail.name = 'Velocity ribbon';
  trail.frustumCulled = false;
  trail.renderOrder = 3;
  root.add(trail);
  const center = new Vector3(),
    offset = new Vector3();
  return (t: number, night: number, golden: number) => {
    // Measure travel over a small symmetric interval to suppress marker jitter.
    const k = Math.round(t * samples);
    const distance = path[Math.min(samples, k + 3)].p.distanceTo(path[Math.max(0, k - 3)].p);
    const speed = clamp(distance / 310);
    material.opacity = (0.91 + 0.09 * Math.max(night, golden)) * Math.sqrt(speed) * clamp((t - 0.038) * 11) * clamp((1 - t) * 9);
    trail.visible = material.opacity > 0.001;
    if (!trail.visible) return;
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const frame = Math.max(0, t - (0.068 + 0.085 * speed) * (1 - u)) * samples;
      const index = Math.min(samples - 1, Math.floor(frame));
      const a = path[index],
        b = path[index + 1],
        f = frame - index;
      center.lerpVectors(a.p, b.p, f);
      offset.lerpVectors(a.axis, b.axis, f).multiplyScalar((5 + 5 * speed) * u ** 0.75);
      positions.setXYZ(3 * i, center.x - offset.x, center.y - offset.y, center.z - offset.z);
      positions.setXYZ(3 * i + 1, center.x, center.y, center.z);
      positions.setXYZ(3 * i + 2, center.x + offset.x, center.y + offset.y, center.z + offset.z);
    }
    positions.needsUpdate = true;
  };
}

function floor(root: Group) {
  const catcher = new ShadowMaterial({ opacity: 0.24, color: 0x1e2a24, depthWrite: false });
  // Feather long sunset shadows at the transparent canvas boundary.
  catcher.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 clipPosition;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      clipPosition=gl_Position.xyw;
    `,
      );
    shader.fragmentShader =
      'varying vec3 clipPosition;\n' +
      shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `
      vec2 screenPosition=clipPosition.xy/clipPosition.z;
      gl_FragColor.a *= 1.-smoothstep(.84,1.,max(abs(screenPosition.x),abs(screenPosition.y)));
      #include <tonemapping_fragment>
    `,
      );
  };
  const surface = new Mesh(new PlaneGeometry(12600, 12600), catcher);
  surface.rotation.x = -Math.PI / 2;
  surface.name = 'Desk shadow';
  surface.receiveShadow = true;
  surface.renderOrder = -3;
  root.add(surface);

  const ring = Array.from({ length: 192 }, (_, i) => {
    const a = (i * Math.PI) / 96;
    return new Vector3(Math.cos(a) * 955, 1, Math.sin(a) * 955);
  });
  const line = new LineBasicMaterial({
    color: 0x604e31,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    toneMapped: false,
  });
  root.add(new LineLoop(new BufferGeometry().setFromPoints(ring), line));

  const shadows = [0, 1].map(() => {
    const shape = new CircleGeometry(1, 48);
    const colors = new Float32Array(shape.getAttribute('position').count * 4);
    colors[3] = 0.47;
    shape.setAttribute('color', new Float32BufferAttribute(colors, 4));
    const shadow = new Mesh(
      shape,
      new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    );
    shadow.renderOrder = -2;
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(136, 237, 1);
    root.add(shadow);
    return shadow;
  });
  return (p: Swing, night: number, golden: number) => {
    catcher.color.copy(pineShadow).lerp(goldenShadow, golden);
    catcher.opacity = 0.24 + 0.075 * golden;
    line.color.setRGB(0.117 + 0.49 * night, 0.075 + 0.41 * night, 0.03 + 0.23 * night);
    for (let i = 0; i < p.legs.length; i++) {
      const { heel, toe } = p.legs[i];
      const w = clamp((heel[1] - 60) / 210);
      const shadow = shadows[i];
      shadow.position.set((heel[0] + toe[0]) / 2, 2, (heel[2] + toe[2]) / 2 + w * 52);
      shadow.rotation.z = Math.atan2(toe[0] - heel[0], toe[2] - heel[2]);
      shadow.scale.y = 237 - 121 * w;
    }
  };
}

// Trace the same samples as the moving ribbon in a single pixel. Fade by
// distance along the path so both ends taper regardless of club speed.
function swingPlane(root: Group) {
  const arc = path.slice(Math.round(0.36 * samples), Math.round(0.93 * samples) + 1);
  const geometry = new BufferGeometry().setFromPoints(arc.map(({ p }) => p));
  const colors = new Float32BufferAttribute(arc.length * 4, 4);
  const distance = new Float32Array(arc.length);
  for (let i = 1; i < arc.length; i++) distance[i] = distance[i - 1] + arc[i].p.distanceTo(arc[i - 1].p);
  const total = distance[arc.length - 1];
  for (let i = 0; i < arc.length; i++) {
    const fade = clamp(Math.min(distance[i], total - distance[i]) / (0.145 * total));
    colors.setXYZW(i, 1, 1, 1, fade * fade * (3 - 2 * fade));
  }
  geometry.setAttribute('color', colors);
  const material = new LineBasicMaterial({
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    toneMapped: false,
  });
  const filament = new Line(geometry, material);
  filament.name = 'Swing plane';
  root.add(filament);
  // Taper the high backswing and finish out of the tighter impact frame.
  const wide = colors.array.slice();
  const closeup = colors.clone();
  let tight = false;
  for (let i = 0; i < arc.length; i++) {
    const fade = clamp((2040 - arc[i].p.y) / 510);
    closeup.setW(i, colors.getW(i) * fade * fade * (3 - 2 * fade));
  }
  return (reveal: number, night: number, choreographed: boolean) => {
    if (tight !== choreographed) {
      tight = choreographed;
      colors.array.set(tight ? closeup.array : wide);
      colors.needsUpdate = true;
    }
    filament.visible = reveal > 0.001;
    material.color.copy(amber).lerp(gold, night * 0.78);
    material.opacity = reveal * (0.75 - 0.11 * night);
  };
}

export function buildEffects() {
  const root = new Group();
  const contacts = floor(root);
  const trail = ribbon(root);
  const plane = swingPlane(root);
  const white = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.49, emissive: 0x1b1917 });
  const wood = new MeshStandardMaterial({ color: 0x975227, roughness: 0.82 });
  const teeHeight = strike.y - 20;
  const tee = new Mesh(new CylinderGeometry(5, 2, teeHeight, 16), wood);
  tee.position.set(strike.x, teeHeight / 2, strike.z);
  const ball = new Mesh(new SphereGeometry(21.35, 32, 24), white);
  ball.name = 'Ball';
  ball.castShadow = true;
  root.add(tee, ball);
  const flight = new BufferGeometry(),
    samplePoint = new Vector3();
  const points = new Float32BufferAttribute(33 * 3, 3);
  const colors = new Float32BufferAttribute(33 * 4, 4);
  const tracerTint = new Color(0xc27c21);
  for (let i = 0; i <= 32; i++) colors.setXYZW(i, tracerTint.r, tracerTint.g, tracerTint.b, Math.sqrt(i / 32));
  flight.setAttribute('position', points);
  flight.setAttribute('color', colors);
  const tracer = new Line(
    flight,
    new LineBasicMaterial({ toneMapped: false, transparent: true, vertexColors: true, depthWrite: false }),
  );
  tracer.name = 'Ball tracer';
  tracer.frustumCulled = false;
  root.add(tracer);
  const sparks = new Float32BufferAttribute(16 * 6, 3);
  const burst = new LineSegments(
    new BufferGeometry().setAttribute('position', sparks),
    new LineBasicMaterial({ color: 0xe06d2b, toneMapped: false, transparent: true, depthWrite: false }),
  );
  burst.frustumCulled = false;
  root.add(burst);
  const wave = new Mesh(new PlaneGeometry(2000, 2000), waveMaterial());
  wave.name = 'Impact wave';
  wave.position.set(strike.x, 3, strike.z);
  wave.rotation.x = -Math.PI / 2;
  wave.renderOrder = -1;
  root.add(wave);
  function update(t: number, p: Swing, reveal: number, night = 0, golden = 0, choreographed = false, frozen = false, handoff = false) {
    contacts(p, night, golden);
    trail(t, night, golden);
    plane(reveal, night, choreographed);
    white.emissiveIntensity = 1 + night * 6;
    ballPosition(t, ball.position);
    ball.visible = !handoff;
    const elapsed = t - impact;
    tracer.visible = !handoff && elapsed > 0 && elapsed < 0.24;
    if (tracer.visible) {
      for (let i = 0; i <= 32; i++) {
        const q = ballPosition(t - Math.min(0.09, elapsed) * (1 - i / 32), samplePoint);
        points.setXYZ(i, q.x, q.y, q.z);
      }
      points.needsUpdate = true;
    }
    wave.visible = choreographed && !frozen && elapsed >= 0 && elapsed < 0.16;
    if (wave.visible) wave.material.uniforms.phase.value = elapsed / 0.16;
    burst.visible = !choreographed && elapsed >= 0 && elapsed < 0.067;
    if (burst.visible) {
      const u = elapsed / 0.067;
      burst.material.opacity = (1 - u) ** 2;
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          speed = 80 + ((i * 47) % 155);
        for (let j = 0; j < 2; j++) {
          const dt = u + 0.12 * j;
          sparks.setXYZ(
            2 * i + j,
            strike.x + dt * (90 + speed * Math.sin(a)),
            strike.y + dt * speed - 84 * dt * dt,
            strike.z + dt * speed * Math.cos(a),
          );
        }
      }
      sparks.needsUpdate = true;
    }
  }
  return { root, ball, update };
}
