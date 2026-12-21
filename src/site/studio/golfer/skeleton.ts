import {
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineLoop,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
  TubeGeometry,
  LineCurve3,
  Vector3,
} from 'three';
import { motion, sample, type Swing, type V } from '../../tahoe/swing/pose';
import take from '../../tahoe/swing/take.json';

function between(out: V, a: V, b: V, t = 0.5) {
  for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * t;
}

function advance(out: V, a: V, b: V, scale: number) {
  for (let i = 0; i < 3; i++) out[i] = a[i] + b[i] * scale;
}

// Interpolate the corrected CMU markers in place. Only the head frame
// and the grip are nonlinear, so reconstruct those from the raw markers
// after interpolation, as in motion(). One sampler can serve all four
// echoes because each exposure copies the pose into its own matrices.
function markers(p: Swing) {
  return [
    p.tip, p.shoulder, p.hips,
    ...p.legs.flatMap(({ hip, knee, ankle, heel, toe }) => [hip, knee, ankle, heel, toe]),
    ...p.arms.flatMap(({ shoulder, elbow }) => [shoulder, elbow]),
  ];
}
const captured = take.map(([frame]) => markers(motion(frame)));

// The capture clock changes slope on whole percentage points. Compile
// those breakpoints once so scrubbing doesn't allocate a findIndex callback.
const timing = Array.from({ length: 101 }, (_, i) => ({ time: i / 100, frame: sample(i / 100) }))
  .filter(({ frame }, i, rows) => !i || i === 100 || Math.abs(rows[i - 1].frame + rows[i + 1].frame - 2 * frame) > 1e-8);

function frameAt(time: number) {
  let i = 1;
  while (i < timing.length - 1 && timing[i].time < time) i++;
  const a = timing[i - 1], b = timing[i];
  const u = Math.min(1, Math.max(0, (time - a.time) / (b.time - a.time)));
  return a.frame + (b.frame - a.frame) * u;
}

export function poseSampler() {
  const pose = motion(take[0][0]);
  const points = markers(pose);
  const front: V = [0, 0, 0], back: V = [0, 0, 0], temple: V = [0, 0, 0];
  const right: V = [0, 0, 0], left: V = [0, 0, 0], shaft: V = [0, 0, 0];
  const a = new Vector3(), b = new Vector3();
  let index = 1, fraction = 0;
  function raw(out: V, marker: number) {
    const lo = take[index - 1], hi = take[index];
    for (let i = 0; i < 3; i++) {
      const k = 1 + marker * 3 + i;
      out[i] = lo[k] + (hi[k] - lo[k]) * fraction;
    }
  }
  return (time: number) => {
    const frame = pose.frame = frameAt(time);
    while (index > 1 && take[index - 1][0] >= frame) index--;
    while (index < take.length - 1 && take[index][0] < frame) index++;
    const start = take[index - 1][0];
    fraction = (frame - start) / (take[index][0] - start);
    for (let j = 0; j < points.length; j++) {
      between(points[j], captured[index - 1][j], captured[index][j], fraction);
    }
    raw(front, 0);
    raw(back, 1);
    raw(temple, 2);
    a.fromArray(front).sub(b.fromArray(temple)).normalize().toArray(pose.headSide);
    a.fromArray(front).sub(b.fromArray(back)).normalize().toArray(pose.headFront);
    a.fromArray(pose.headFront).cross(b.fromArray(pose.headSide)).normalize().toArray(pose.headUp);
    between(pose.head, front, back);
    advance(pose.head, pose.head, pose.headUp, -48);
    raw(right, 7);
    raw(left, 8);
    raw(shaft, 19);
    a.fromArray(pose.tip).sub(b.fromArray(shaft)).normalize().toArray(pose.direction);
    between(pose.grip, right, left);
    a.fromArray(pose.grip).sub(b.fromArray(shaft));
    advance(pose.grip, shaft, pose.direction, -a.length());
    advance(pose.arms[0].hand, pose.grip, pose.direction, 48);
    advance(pose.arms[1].hand, pose.grip, pose.direction, -48);
    return pose;
  };
}

const vertical = new Vector3(0, 1, 0);
const axis = new Vector3();
const matrix = new Matrix4();

function pigment(color: number) {
  return new MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
}

export function buildSkeleton() {
  const root = new Group();
  const overlay = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false };
  const amber = new MeshPhysicalMaterial({
    ...overlay,
    color: 0xe06d2b,
    emissive: 0xd9550e,
    emissiveIntensity: 0.39,
    roughness: 0.32,
    clearcoat: 0.78,
  });
  const ink = new MeshStandardMaterial({ ...overlay, color: 0x162b24, roughness: 0.58, metalness: 0.2 });
  const jointCore = amber.emissive.clone(), warmCore = new Color(0xfa8014);
  const glow = pigment(0xff9232);
  glow.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float facing;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      facing = max(0.,(normalMatrix * normal).z);
    `,
      );
    shader.fragmentShader =
      'varying float facing;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      diffuseColor.a *= pow(facing, 4.);
      #include <opaque_fragment>
    `,
      );
  };
  const ringInk = new LineBasicMaterial({ ...overlay, color: 0x162b24 });
  const planeInk = pigment(0x162b24),
    planeWash = pigment(0xee8d38),
    sector = pigment(0xdf6525);
  for (const mat of [planeInk, planeWash, sector]) {
    mat.side = DoubleSide;
    mat.forceSinglePass = true;
  }
  const joints = new InstancedMesh(new SphereGeometry(17, 24, 16), amber, 32);
  const halo = new InstancedMesh(new SphereGeometry(32, 20, 14), glow, 32);
  const bones = new InstancedMesh(new CylinderGeometry(4.9, 7.1, 1, 16), ink, 32);
  root.add(bones, halo, joints);
  for (const [i, m] of [bones, halo, joints].entries()) {
    m.frustumCulled = false;
    m.renderOrder = 6 + i;
  }
  const pivot = new Object3D();
  const neck: V = [0, 0, 0], pelvis: V = [0, 0, 0], face: V = [0, 0, 0];
  function node(p: V) {
    matrix.makeTranslation(p[0], p[1], p[2]);
    joints.setMatrixAt(joints.count++, matrix);
    halo.setMatrixAt(halo.count++, matrix);
  }
  function bone(a: V, b: V) {
    pivot.position.fromArray(a);
    axis.fromArray(b).sub(pivot.position);
    pivot.position.addScaledVector(axis, 0.5);
    pivot.scale.set(1, axis.length(), 1);
    pivot.quaternion.setFromUnitVectors(vertical, axis.normalize());
    pivot.updateMatrix();
    bones.setMatrixAt(bones.count++, pivot.matrix);
  }
  // Measure rotation about the common spine, independent of shoulder tilt.
  // Each ring retains its own tilt. The highlighted sectors show the signed
  // separation from the other ring's axis.
  function rotationPlane(name: string, radius: number) {
    const group = new Group();
    group.name = name;
    const wash = new Mesh(new RingGeometry(0.91 * radius, radius, 128), planeWash);
    const rim = new LineLoop(
      new BufferGeometry().setFromPoints(
        Array.from({ length: 128 }, (_, i) => {
          const a = (i * Math.PI) / 64;
          return new Vector3(radius * Math.cos(a), radius * Math.sin(a), 0);
        }),
      ),
      ringInk,
    );
    const sweep = new Mesh(new RingGeometry(radius - 10, radius - 3, 360), sector);
    const index = new Mesh(
      new TubeGeometry(new LineCurve3(new Vector3(radius - 28, 0, 0), new Vector3(radius + 13, 0, 0)), 1, 4, 8),
      sector,
    );
    group.add(wash, rim, sweep, index);
    group.renderOrder = 5;
    root.add(group);
    const x = new Vector3(),
      y = new Vector3(),
      z = new Vector3();
    const projected = new Vector3();
    function orient(a: V, b: V, spine: Vector3) {
      group.position.fromArray(a);
      x.fromArray(b).sub(group.position);
      group.position.addScaledVector(x, 0.5);
      x.normalize();
      y.crossVectors(spine, x).normalize();
      z.crossVectors(x, y);
      group.quaternion.setFromRotationMatrix(matrix.makeBasis(x, y, z));
      bone(a, b);
      return projected.crossVectors(y, spine).normalize();
    }
    function coil(angle: number) {
      sweep.rotation.z = Math.min(0, angle);
      sweep.geometry.setDrawRange(0, Math.round((Math.abs(angle) * 180) / Math.PI) * 6);
    }
    return { orient, coil };
  }
  const spineLine = new Mesh(new CylinderGeometry(2, 2, 755, 10).translate(0, 205, 0), planeInk);
  spineLine.renderOrder = 4;
  root.add(spineLine);
  const hips = rotationPlane('Pelvis', 224),
    shoulders = rotationPlane('Shoulders', 284);
  const spine = new Vector3(),
    normal = new Vector3();
  function update(p: Swing, reveal: number, night = 0, golden = 0) {
    root.visible = reveal > 0.001;
    if (!root.visible) return;
    amber.opacity = ink.opacity = reveal;
    amber.emissiveIntensity = 0.36 + 0.72 * night + 0.43 * golden;
    amber.emissive.copy(jointCore).lerp(warmCore, golden);
    ink.emissive.setRGB(0.28 * night, 0.5 * night, 0.54 * night);
    planeInk.color.setRGB(0.008 + 0.48 * night, 0.024 + 0.66 * night, 0.018 + 0.74 * night);
    ringInk.color.copy(planeInk.color);
    glow.opacity = (0.29 + 0.14 * night + 0.26 * golden) * reveal;
    planeWash.opacity = (0.075 + 0.065 * golden) * reveal;
    ringInk.opacity = (0.66 + 0.17 * golden) * reveal;
    planeInk.opacity = 0.42 * reveal;
    sector.opacity = 0.95 * reveal;
    joints.count = halo.count = bones.count = 0;
    between(neck, p.arms[0].shoulder, p.arms[1].shoulder);
    between(pelvis, p.legs[0].hip, p.legs[1].hip);
    spine.fromArray(neck).sub(axis.fromArray(pelvis)).normalize();
    const shoulder = shoulders.orient(p.arms[0].shoulder, p.arms[1].shoulder, spine);
    const hip = hips.orient(p.legs[0].hip, p.legs[1].hip, spine);
    const angle = Math.atan2(normal.crossVectors(hip, shoulder).dot(spine), hip.dot(shoulder));
    hips.coil(angle);
    shoulders.coil(-angle);
    node(p.head);
    node(neck);
    node(pelvis);
    bone(pelvis, neck);
    spineLine.position.fromArray(pelvis);
    spineLine.quaternion.setFromUnitVectors(vertical, spine);
    bone(neck, p.head);
    advance(face, p.head, p.headFront, 95);
    bone(p.head, face);
    for (let i = 0; i < p.legs.length; i++) {
      const { hip, knee, ankle, toe } = p.legs[i];
      node(hip);
      node(knee);
      node(ankle);
      node(toe);
      bone(hip, knee);
      bone(knee, ankle);
      bone(ankle, toe);
    }
    for (let i = 0; i < p.arms.length; i++) {
      const { shoulder, elbow, hand } = p.arms[i];
      node(shoulder);
      node(elbow);
      node(hand);
      bone(shoulder, elbow);
      bone(elbow, hand);
    }
    joints.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = bones.instanceMatrix.needsUpdate = true;
  }
  return { root, update };
}
