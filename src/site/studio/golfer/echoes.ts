import { BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, Vector3 } from 'three';
import { soft } from '../../avenue/feel';
import type { Swing, V } from '../../tahoe/swing/pose';
import { poseSampler } from './skeleton';
import { fresnel } from './shaders';

// Each exposure is one draw. The four copies share this surface, including
// the fitted sleeve, collar, visor, hands and driver profiles. Only the
// capture transforms and the velocity weights change after construction.
const offsets = [0.025, 0.05, 0.075, 0.1];
const lengths = new Float32Array(18);
type Section = [along: number, width: number, depth: number, offset?: number];

function silhouette() {
  const positions: number[] = [],
    segments: number[] = [],
    indices: number[] = [];
  const n = 18;
  function form(id: number, length: number, sections: Section[]) {
    lengths[id] = length;
    const start = segments.length;
    sections.forEach(([y, w, d, z = 0], row) => {
      for (let j = 0; j < n; j++) {
        const angle = (j * Math.PI * 2) / n;
        positions.push(w * Math.cos(angle), y * length, z + d * Math.sin(angle));
        segments.push(id);
        if (row) {
          const a = start + row * n + j,
            b = start + row * n + ((j + 1) % n);
          indices.push(a - n, a, b - n, b - n, a, b);
        }
      }
    });
  }
  form(0, 490, [
    [0.04, 146, 112],
    [0.21, 165, 123],
    [0.38, 159, 125],
    [0.6, 181, 131],
    [0.79, 213, 141],
    [0.9, 210, 115],
    [1, 128, 80],
    [1.04, 1, 1],
  ]);
  form(1, 180, [
    [-0.69, 20, 35],
    [-0.36, 162, 112],
    [0, 175, 130],
    [0.42, 160, 121],
  ]);
  form(2, 195, [
    [-0.54, 21, 28, 52],
    [-0.37, 63, 80, 14],
    [-0.09, 83, 108],
    [0.11, 95, 114],
    [0.32, 85, 106],
    [0.54, 56, 71],
    [0.63, 1, 1],
  ]);
  form(2, 195, [
    [0.035, 1, 1, 119],
    [0.065, 95, 75, 117],
    [0.11, 82, 65, 119],
    [0.14, 1, 1, 119],
  ]);
  form(3, 140, [
    [-0.1, 63, 68],
    [1, 54, 55],
  ]);
  for (const base of [4, 10]) {
    form(base, 310, [
      [-0.2, 1, 1],
      [-0.13, 68, 65],
      [0.06, 91, 88],
      [0.33, 78, 80],
      [0.59, 71, 69],
      [0.6, 58, 60],
      [0.81, 51, 52],
      [1.08, 39, 37],
    ]);
    form(base + 1, 350, [
      [-0.1, 17, 18],
      [-0.03, 41, 43],
      [0.2, 51, 53],
      [0.5, 39, 42],
      [0.78, 31, 34],
      [1, 30, 29],
    ]);
    form(base + 2, 100, [
      [-0.54, 1, 1],
      [-0.39, 35, 32],
      [0, 43, 44],
      [0.4, 34, 36],
      [0.55, 1, 1],
    ]);
    form(base + 3, 450, [
      [-0.09, 67, 88],
      [0.16, 92, 122],
      [0.57, 83, 96],
      [0.93, 66, 74],
      [1.07, 56, 57],
    ]);
    form(base + 4, 430, [
      [-0.1, 44, 45],
      [0, 64, 75],
      [0.39, 67, 76],
      [0.76, 53, 57],
      [0.96, 56, 60],
      [1, 1, 1],
    ]);
    form(base + 5, 225, [
      [-0.16, 1, 1],
      [-0.04, 49, 47],
      [0.36, 51, 44],
      [0.78, 59, 29],
      [1.07, 43, 23],
      [1.17, 1, 1],
    ]);
  }
  form(16, 910, [
    [-0.05, 5, 5],
    [0.84, 9, 9],
    [0.85, 12, 12],
    [1.16, 16, 16],
  ]);
  form(17, 100, [
    [-0.35, 1, 1],
    [-0.22, 49, 58],
    [0.02, 56, 66],
    [0.25, 41, 53],
    [0.34, 1, 1],
  ]);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('segment', new Float32BufferAttribute(segments, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const x = new Vector3(),
  y = new Vector3(),
  z = new Vector3(),
  center = new Vector3(),
  temp = new Vector3();
const horizontal: V = [1, 0, 0];
const plane: V = [0, 0.55, 0.835];
function line(a: V, b: V, side: V = horizontal) {
  center.fromArray(a);
  y.fromArray(b).sub(center);
  x.fromArray(side);
}
function frame(out: Matrix4, id: number, p: Swing) {
  if (id === 0 || id === 1) {
    center.fromArray(p.hips);
    if (id === 0) {
      y.fromArray(p.shoulder).sub(center);
      x.fromArray(p.arms[1].shoulder).sub(temp.fromArray(p.arms[0].shoulder));
    } else {
      y.set(0, lengths[id], 0);
      x.fromArray(p.legs[1].hip).sub(temp.fromArray(p.legs[0].hip));
    }
  } else if (id === 2) {
    center.fromArray(p.head);
    y.fromArray(p.headUp).multiplyScalar(lengths[id]);
    x.fromArray(p.headSide);
  } else if (id === 3) line(p.shoulder, p.head, p.headSide);
  else if (id >= 16) {
    line(p.tip, p.grip);
    x.crossVectors(y, temp.fromArray(plane)).normalize();
    if (id === 17) {
      y.setLength(lengths[id]);
      center
        .addScaledVector(x, -74)
        .addScaledVector(y, -0.46)
        .addScaledVector(z.crossVectors(x, y).normalize(), 24);
    }
  } else {
    const i = id < 10 ? 0 : 1;
    const arm = p.arms[i],
      leg = p.legs[i];
    switch ((id - 4) % 6) {
      case 0:
        line(arm.shoulder, arm.elbow);
        break;
      case 1:
        line(arm.elbow, arm.hand);
        break;
      case 2:
        center.fromArray(arm.hand);
        y.fromArray(p.direction).multiplyScalar(100);
        x.set(1, 0, 0);
        break;
      case 3:
        line(leg.hip, leg.knee);
        break;
      case 4:
        line(leg.knee, leg.ankle);
        break;
      case 5:
        line(leg.heel, leg.toe);
        break;
    }
  }
  const scale = y.length() / lengths[id];
  y.normalize();
  if (Math.abs(x.dot(y)) > 0.998 * x.length()) x.set(0, 0, 1);
  z.crossVectors(x, y).normalize();
  x.crossVectors(y, z);
  out.makeBasis(x, y.multiplyScalar(scale), z).setPosition(center);
}

function matrices() {
  return Array.from(lengths, () => new Matrix4());
}

function magnitude(x: number, y: number, z: number) {
  return Math.sqrt(x * x + y * y + z * z);
}

export function buildEchoes() {
  const capture = poseSampler();
  const root = new Group();
  root.name = 'Chronophotography';
  const geometry = silhouette(),
    current = matrices();
  const exposures = offsets.map((offset) => {
    const material = fresnel(true);
    const frames = matrices(),
      movement = new Float32Array(frames.length);
    material.uniforms.frames = { value: frames };
    material.uniforms.movement = { value: movement };
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    root.add(mesh);
    return { mesh, offset, frames, movement };
  });
  function update(t: number, p: Swing, reveal: number, night: number, frozen: boolean, choreographed = false) {
    root.visible = t > 0.48 && t < 0.82 && !(choreographed && frozen);
    if (!root.visible) return;
    const envelope = choreographed
      ? soft((t - 0.48) / 0.1) * soft((0.82 - t) / 0.14)
      : Math.min(1, (t - 0.48) / 0.065, (0.82 - t) / 0.09);
    for (let id = 0; id < current.length; id++) frame(current[id], id, p);
    for (let i = 0; i < exposures.length; i++) {
      const { mesh, offset, frames, movement } = exposures[i];
      const past = capture(t - offset);
      const uniforms = mesh.material.uniforms;
      uniforms.night.value = night;
      uniforms.cinematic.value = choreographed ? 1 : 0;
      uniforms.strength.value = choreographed
        ? 1.10 * Math.exp(-offset * 8) * envelope
        : (0.65 + 0.21 * night) * Math.exp(-offset * 10) * envelope * (1 - 0.82 * reveal) * (frozen ? 0.56 : 1);
      for (let id = 0; id < frames.length; id++) {
        frame(frames[id], id, past);
        const a = current[id].elements,
          b = frames[id].elements;
        const length = lengths[id] * 0.75;
        const d = magnitude(
          a[12] - b[12] + (a[4] - b[4]) * length,
          a[13] - b[13] + (a[5] - b[5]) * length,
          a[14] - b[14] + (a[6] - b[6]) * length,
        );
        // The torso rotates in place. Measure a point on the shoulder
        // as well as the centerline to capture its angular travel.
        const turn = choreographed && id <= 1
          ? 175 * magnitude(a[0] - b[0], a[1] - b[1], a[2] - b[2])
          : 0;
        movement[id] = 1 - Math.exp(-(d + turn) / (offset * (choreographed ? 2450 : 3600)));
      }
    }
  }
  return { root, update };
}
