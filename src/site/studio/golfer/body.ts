import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { cross, mix, sub, unit, up, type Swing, type V } from '../../tahoe/swing/pose';

import { fresnel, wrapLight } from './shaders';

const right: V = [1, 0, 0];
const origin: V = [0, 0, 0];
const tau = 2 * Math.PI;
const matrix = new Matrix4();
const basisX = new Vector3(),
  basisY = new Vector3(),
  basisZ = new Vector3();

function orient(group: Group, center: V, y: V, across: V) {
  basisY.fromArray(y);
  basisZ.crossVectors(basisX.fromArray(across), basisY).normalize();
  basisX.crossVectors(basisY, basisZ);
  group.position.fromArray(center);
  group.quaternion.setFromRotationMatrix(matrix.makeBasis(basisX, basisY, basisZ));
}

function part(parent: Group, geometry: BufferGeometry, material: Material, at: V = origin) {
  const m = new Mesh(geometry, material);
  m.position.set(...at);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function oval(parent: Group, mat: Material, at: V, size: V) {
  const m = part(parent, new SphereGeometry(1, 32, 20), mat, at);
  m.scale.set(...size);
  return m;
}

function strip(parent: Group, mat: Material, at: V, size: V) {
  return part(parent, new BoxGeometry(...size), mat, at);
}

// A closed cross section follows each joint. Interpolate center, width, depth
// and twist separately so the elbow and knee can bend inside one continuous skin.
type Ring = [center: V, width: number, depth: number, across?: V, tangent?: V];
function loft(parent: Group, mat: Material, count: number, folds = 0, steps = 4) {
  const n = 36;
  const rows = (count - 1) * steps;
  const geometry = new BufferGeometry();
  const position = new Float32BufferAttribute((rows + 1) * n * 3, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const indices = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i,
        b = j * n + ((i + 1) % n);
      indices.push(a, a + n, b, b, a + n, b + n);
    }
  }
  for (let i = 1; i < n - 1; i++) {
    const end = rows * n;
    indices.push(0, i, i + 1, end, end + i + 1, end + i);
  }
  geometry.setIndex(indices);
  const mesh = part(parent, geometry, mat);
  mesh.frustumCulled = false;
  const circle = Array.from({ length: n }, (_, i) => [Math.cos((tau * i) / n), Math.sin((tau * i) / n)]);
  const centers = Array.from({ length: rows + 1 }, () => new Vector3());
  const axis = new Vector3(),
    x = new Vector3(),
    z = new Vector3();
  const radii = new Float32Array((rows + 1) * 2);
  function spline(p: number, q: number, r: number, s: number, t: number) {
    return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  }
  const creases = new Float32Array((rows + 1) * n);
  if (folds) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < n; i++) {
        const [cos, sin] = circle[i];
        creases[j * n + i] =
          folds *
          (0.55 * Math.sin(5 * cos + 3 * sin + j * 0.84) +
            0.32 * Math.sin(8 * sin - 6 * cos - j * 1.17) +
            0.32 * Math.cos((i * tau * 7) / n + j * 0.11));
      }
    }
  }
  const rings = Array.from({ length: count }, (): Ring => [origin, 0, 0, undefined, undefined]);
  let cursor = 0;
  function ring(center: V, w: number, d: number, across?: V, tangent?: V) {
    const row = rings[cursor++];
    row[0] = center;
    row[1] = w;
    row[2] = d;
    row[3] = across;
    row[4] = tangent;
  }
  // Reuse the face vectors and accumulate area-weighted normals directly
  // into the GPU attribute. Each sleeve bends on every capture frame.
  const normal = new Float32BufferAttribute(position.count * 3, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('normal', normal);
  const index = geometry.index!.array;
  function normals() {
    const values = normal.array;
    values.fill(0);
    for (let j = 0; j < index.length; j += 3) {
      axis.fromBufferAttribute(position, index[j + 1]);
      x.fromBufferAttribute(position, index[j + 2]).sub(axis);
      z.fromBufferAttribute(position, index[j]).sub(axis);
      x.cross(z);
      for (let k = j; k < j + 3; k++) {
        const n = index[k] * 3;
        values[n] += x.x;
        values[n + 1] += x.y;
        values[n + 2] += x.z;
      }
    }
    geometry.normalizeNormals();
    normal.needsUpdate = true;
  }
  function finish(side: V = right) {
    cursor = 0;
    for (let j = 0; j <= rows; j++) {
      const k = Math.min(count - 2, Math.floor(j / steps)),
        t = j / steps - k;
      const a = rings[Math.max(0, k - 1)],
        b = rings[k],
        c = rings[k + 1],
        d = rings[Math.min(count - 1, k + 2)];
      radii[2 * j] = spline(a[1], b[1], c[1], d[1], t);
      radii[2 * j + 1] = spline(a[2], b[2], c[2], d[2], t);
      for (let u = 0; u < 3; u++) {
        centers[j].setComponent(u, spline(a[0][u], b[0][u], c[0][u], d[0][u], t));
      }
    }
    for (let j = 0; j <= rows; j++) {
      const center = centers[j],
        k = Math.min(count - 2, Math.floor(j / steps)),
        t = j / steps - k;
      const b = rings[k],
        c = rings[k + 1];
      // Spread each change in direction over the bend, so the inside of the
      // elbow and knee doesn't turn back on itself as the limbs fold.
      const span = Math.min(steps + 1, Math.ceil(rows / 4));
      if (b[4] && c[4])
        axis
          .fromArray(b[4])
          .lerp(z.fromArray(c[4]), t)
          .normalize();
      else axis.subVectors(centers[Math.min(rows, j + span)], centers[Math.max(0, j - span)]).normalize();
      x.fromArray(b[3] ?? side).lerp(z.fromArray(c[3] ?? side), t);
      z.crossVectors(x, axis).normalize();
      x.crossVectors(axis, z);
      const width = radii[j * 2],
        depth = radii[j * 2 + 1];
      for (let i = 0; i < n; i++) {
        const cos = circle[i][0], sin = circle[i][1];
        const drape = creases[j * n + i];
        const u = cos * (width + drape),
          w = sin * (depth + drape);
        position.setXYZ(
          j * n + i,
          center.x + u * x.x + w * z.x,
          center.y + u * x.y + w * z.y,
          center.z + u * x.z + w * z.z,
        );
      }
    }
    position.needsUpdate = true;
    normals();
  }
  return { ring, finish };
}

type Profile = [y: number, width: number, depth: number, offset?: number][];
function shape(group: Group, mat: Material, profile: Profile) {
  const surface = loft(group, mat, profile.length);
  for (const [y, w, d, offset = 0] of profile) surface.ring([0, y, offset], w, d);
  surface.finish();
}

function material(color: number, roughness = 0.75, metalness = 0) {
  return new MeshStandardMaterial({ color, roughness, metalness });
}

function makeHead(skin: Material, copper: Material, ink: Material, knit: Material) {
  const head = new Group();
  const hair = material(0x2b211c),
    lip = material(0x80412e);
  shape(head, skin, [
    [-108, 17, 24, 57],
    [-102, 34, 41, 43],
    [-85, 53, 61, 29],
    [-61, 68, 80, 14],
    [-30, 76, 95, 4],
    [-15, 78, 98, 1],
    [1, 76, 95],
    [14, 78, 99],
    [40, 80, 95],
    [85, 60, 72],
    [105, 21, 28],
  ]);
  oval(head, hair, [0, 7, -43], [84, 96, 74]);
  const nose = new Group();
  nose.position.set(0, -17, 93);
  head.add(nose);
  shape(nose, skin, [
    [-24, 5, 6, 6],
    [-17, 15, 13, 9],
    [-11, 12, 17, 9],
    [2, 9, 12, 4],
    [29, 7, 8, -1],
  ]);
  oval(head, lip, [0, -58, 94], [22, 2.4, 2]);
  oval(head, skin, [0, -62, 93], [17, 3, 3]);
  for (const s of [-1, 1]) {
    oval(head, skin, [s * 78, -21, -6], [13, 27, 16]).rotation.x = 0.19;
    oval(head, lip, [s * 88, -20, -6], [3, 14, 8]);
    oval(head, hair, [s * 73, 7, -7], [10, 28, 24]);
    oval(head, hair, [s * 32, 10, 89], [22, 4, 5]).rotation.y = s * 0.44;
    oval(head, lip, [s * 32, -4, 86], [18, 6, 5]).rotation.y = s * 0.47;
    oval(head, hair, [s * 32, -5, 89], [16, 2.5, 4]).rotation.y = s * 0.47;
  }
  const hat = new Group();
  hat.rotation.x = -0.07;
  head.add(hat);
  shape(hat, copper, [
    [14, 88, 111, -6],
    [19, 92, 115, -6],
    [54, 89, 111, -6],
    [86, 76, 95, -9],
    [109, 53, 65, -10],
    [120, 21, 28, -11],
    [122, 3, 4, -11],
  ]);
  oval(hat, copper, [0, 123, -11], [9, 6, 9]);
  // Curve the visor down at both temples and roll the leading edge.
  for (const [mat, height] of [
    [ink, 13],
    [copper, 17],
  ] as const) {
    const bill = part(hat, new SphereGeometry(1, 64, 24), mat);
    const p = bill.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setXYZ(i, x * 95, height + p.getY(i) * 4 - 24 * x * x - 7 * z, 115 + z * 78);
    }
    bill.geometry.computeVertexNormals();
  }
  for (const s of [-1, 1]) strip(hat, knit, [s * 6, 55, 105], [4, 21, 3]).rotation.z = s * 0.55;
  return head;
}

function shoe(white: Material, pine: Material, trim: Material) {
  const foot = new Group();
  // Build along the length of the last, from heel to toe.
  const last = new Group();
  last.rotation.x = Math.PI / 2;
  foot.add(last);
  shape(last, pine, [
    [-143, 5, 3, -14],
    [-135, 33, 9, -14],
    [-110, 48, 12, -13],
    [-49, 46, 11, -12],
    [55, 60, 11, -12],
    [110, 53, 11, -15],
    [141, 33, 9, -21],
    [150, 4, 3, -26],
  ]);
  shape(last, white, [
    [-140, 9, 26, -57],
    [-129, 40, 44, -57],
    [-94, 51, 46, -58],
    [-48, 48, 48, -62],
    [4, 53, 39, -54],
    [53, 58, 29, -46],
    [103, 52, 22, -40],
    [136, 33, 15, -38],
    [148, 4, 4, -35],
  ]);
  oval(foot, material(0x66726b), [0, 90, -76], [46, 16, 54]);
  const heel = material(0xb5b8aa, 0.58);
  oval(foot, heel, [0, 64, -128], [36, 20, 10]);
  strip(foot, trim, [0, 63, -138], [11, 31, 3]).rotation.x = 0.12;
  // Narrow rubber cleats show under the trailing foot as the heel lifts.
  for (const z of [-94, -48, 39, 83]) {
    for (const s of [-1, 1]) part(foot, new CylinderGeometry(10, 7, 6, 8), pine, [28 * s, 1, z]);
  }
  for (let i = 0; i < 5; i++) {
    const lace = oval(foot, white, [0, 99 - i * 5.7, -19 + i * 14], [32, 4, 3.5]);
    lace.rotation.y = (i % 2 ? 1 : -1) * 0.15;
  }
  for (const s of [-1, 1]) {
    strip(foot, heel, [s * 51, 48, -2], [5, 19, 72]).rotation.x = 0.57;
    strip(foot, trim, [s * 54, 48, -2], [3, 5, 64]).rotation.x = 0.57;
  }
  // Support points on the outsole and cleats. Find the low point again
  // when the trailing shoe rolls onto its toe.
  const sole = (last.children[0] as Mesh).geometry.getAttribute('position');
  const contact = (liftY: number, alongY: number) => {
    let height = 2 * liftY - 83 * alongY;
    for (let i = 0; i < sole.count; i++) height = Math.max(height, sole.getZ(i) * liftY - sole.getY(i) * alongY);
    return height;
  };
  return { foot, contact };
}

function hand(glove: Material, detail: Material, sign: number) {
  const palm = new Group();
  oval(palm, glove, [0, 0, -11], [38, 55, 35]);
  for (let j = 0; j < 4; j++) {
    oval(palm, glove, [sign * 5, 32 - j * 21, 14], [30 - j, 12, 17]).rotation.z = sign * 0.14;
  }
  oval(palm, glove, [-sign * 25, -12, 10], [16, 36, 16]).rotation.z = sign * 0.4;
  if (sign > 0) {
    oval(palm, glove, [0, 10, -45], [29, 22, 7]);
    oval(palm, detail, [0, 10, -52], [11, 10, 2]);
  }
  return palm;
}

// Local Y points up the shaft. Keep the face square to the swing plane at
// contact and rotate it with the shaft on either side of the release.
export function clubFrame(p: Swing) {
  const y = unit(sub(p.grip, p.tip));
  const face = unit(cross(y, [0, 0.55, 0.835]));
  return { y, face, toe: cross(face, y) };
}

function driver(ink: Material, accent: Material, metal: Material) {
  const club = new Group();
  const graphite = material(0x455258, 0.25, 0.54);
  const shaft = part(club, new CylinderGeometry(9, 5, 1, 28), graphite);
  part(club, new CylinderGeometry(6.7, 5.9, 186, 28), metal, [0, 110, 0]);
  part(club, new CylinderGeometry(7, 7, 8, 28), accent, [0, 207, 0]);
  const grip = new Group();
  club.add(grip);
  part(grip, new CylinderGeometry(16, 11, 271, 32), ink);
  for (const y of [-130, 118, 127])
    part(grip, new CylinderGeometry(y > 0 ? 16.7 : 12, y > 0 ? 16.7 : 12, 4, 32), accent, [0, y, 0]);
  // The angled hosel joins the shaft at the heel of the club face.
  const hosel = new Group();
  club.add(hosel);
  const from: V = [0, 8, 0],
    to: V = [-39, -43, 8];
  orient(hosel, mix(from, to), unit(sub(from, to)), right);
  part(hosel, new CylinderGeometry(8, 14, 65, 32), graphite);
  part(club, new CylinderGeometry(7, 10, 29, 28), ink, [0, 12, 0]);
  part(club, new CylinderGeometry(7.5, 7.5, 4, 28), accent, [0, 27, 0]);
  const shell = new MeshPhysicalMaterial({
    color: 0x293438,
    metalness: 0.57,
    roughness: 0.21,
    clearcoat: 0.88,
    clearcoatRoughness: 0.19,
  });
  shell.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      // The reflection of a long studio softbox rolls across the crown.
      vec3 reflection = reflect(-geometryViewDir, normal);
      float panel = (1.0-smoothstep(.0,.09,abs(reflection.y-.44))) * smoothstep(-.45,.55,reflection.z);
      outgoingLight += vec3(.57,.52,.44) * panel;
      #include <opaque_fragment>
    `,
    );
  };
  const head = new Group();
  head.position.set(-74.35, -46, 24);
  club.add(head);
  shape(head, shell, [
    [-32, 25, 35],
    [-27, 47, 54],
    [-14, 54, 64],
    [9, 54, 65],
    [24, 45, 55],
    [32, 19, 30],
    [33, 4, 6],
  ]);
  oval(head, metal, [47, 0, 0], [6, 27, 57]).rotation.z = 0.16;
  oval(head, metal, [0, -28, 0], [41, 6, 48]);
  strip(head, accent, [0, -34, 0], [55, 2, 7]);
  strip(head, metal, [19, 31, 0], [15, 2, 3]);
  for (let j = -2; j <= 2; j++) strip(head, ink, [53 - j, 6 * j, 0], [1, 1, 68]);
  const shaftAxis: V = [0, 0, 0], face: V = [0, 0, 0];
  const plane = new Vector3(0, 0.55, 0.835);
  return {
    club,
    light(night: number) {
      graphite.emissive.setRGB(0.06 * night, 0.087 * night, 0.11 * night);
      shell.emissive.setRGB(0.008 * night, 0.017 * night, 0.022 * night);
    },
    update(p: Swing) {
      basisY.fromArray(p.grip).sub(basisX.fromArray(p.tip));
      const length = basisY.length();
      basisY.normalize().toArray(shaftAxis);
      basisX.crossVectors(basisY, plane).normalize().toArray(face);
      orient(club, p.tip, shaftAxis, face);
      shaft.scale.y = length - 105;
      shaft.position.y = shaft.scale.y / 2;
      grip.position.y = length;
    },
  };
}

export function buildBody() {
  const root = new Group(),
    athlete = new Group();
  const skin = material(0xb37354, 0.67),
    knit = new MeshPhysicalMaterial({
      color: 0xf5f2e7,
      roughness: 0.84,
      sheen: 0.34,
      sheenColor: 0xffebca,
      sheenRoughness: 0.8,
    }),
    cuff = material(0xd1cebd, 0.86);
  const scatter = { value: 0 };
  wrapLight(skin, scatter, true);
  wrapLight(knit, scatter, false);
  const pine = material(0x243e3d, 0.83),
    ink = material(0x18201e),
    copper = material(0xac481e, 0.8);
  const metal = material(0xb7c0c6, 0.3, 0.65),
    white = material(0xfffdf6, 0.54);
  const head = makeHead(skin, copper, ink, knit);
  const club = driver(ink.clone(), copper.clone(), metal.clone());
  root.add(athlete, club.club);
  athlete.add(head);
  const torso = loft(athlete, knit, 12, 2.35, 6);
  const neck = loft(athlete, skin, 5);
  const pelvis = new Group();
  athlete.add(pelvis);
  shape(pelvis, pine, [
    [-124, 38, 51],
    [-87, 132, 94, -10],
    [-49, 166, 124, -10],
    [6, 173, 135, -8],
    [72, 154, 113],
  ]);
  shape(pelvis, ink, [
    [35, 165, 126],
    [39, 168, 127],
    [70, 163, 122],
    [74, 157, 116],
  ]);
  strip(pelvis, metal, [0, 53, 125], [58, 33, 7]);
  strip(pelvis, ink, [0, 53, 129], [44, 21, 3]);
  for (const s of [-1, 1]) strip(pelvis, pine, [s * 95, 53, 104], [17, 48, 7]).rotation.y = s * 0.47;

  const collar = new Group();
  athlete.add(collar);
  shape(collar, cuff, [
    [-18, 98, 96],
    [3, 92, 91],
    [32, 82, 81],
    [35, 74, 76],
  ]);
  for (const s of [-1, 1]) {
    const flap = new Group();
    collar.add(flap);
    flap.position.set(s * 49, 2, 85);
    flap.rotation.set(-0.78, s * 0.47, -s * 0.22);
    shape(flap, knit, [
      [-78, 3, 2],
      [-36, 21, 6],
      [4, 36, 8],
      [25, 22, 5],
    ]);
  }
  const placket = loft(athlete, cuff, 4);
  const buttons = [0, 1, 2].map(() => oval(athlete, white, origin, [4.7, 4.7, 4.7]));
  const limbs = [-1, 1].map((sign) => {
    const pants = loft(athlete, pine, 16, 2.6);
    const sock = loft(athlete, white, 3);
    const sleeve = loft(athlete, knit, 7, 1.8);
    const band = loft(athlete, cuff, 3);
    const arm = loft(athlete, skin, 12);
    const { foot, contact } = shoe(white, ink, copper);
    const palm = hand(sign === 1 ? white : skin, pine, sign);
    const wrist = loft(athlete, sign === 1 ? white : ink, 3);
    athlete.add(foot, palm);
    return { pants, sock, sleeve, band, arm, foot, palm, wrist, contact };
  });

  // A shared depth pass keeps internal sleeve, collar and trouser seams
  // from accumulating opacity through the glass.
  const depth = new MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true });
  const shell: Mesh[] = [];
  const materials = new Set<MeshStandardMaterial>();
  athlete.traverse((obj) => {
    if (obj instanceof Mesh) {
      materials.add(obj.material);
      shell.push(obj);
    }
  });
  const finishes = Array.from(materials);
  const glass = fresnel();
  const layers = shell.map((mesh) => {
    const mask = new Mesh(mesh.geometry, depth);
    const coating = new Mesh(mesh.geometry, glass);
    mask.renderOrder = -1;
    coating.renderOrder = 1;
    mask.frustumCulled = coating.frustumCulled = mesh.frustumCulled;
    mask.visible = coating.visible = false;
    mesh.add(mask, coating);
    return { mesh, mask, coating };
  });
  let exposed = false,
    fullGlass = false;
  const sections = [
    [-0.024, 150, 110, 0, 0],
    [0.012, 159, 118, 0, 0],
    [0.075, 167, 123, 0.06, 0.09],
    [0.17, 156, 120, 0.24, 0.22],
    [0.31, 163, 123, 0.49, 0.42],
    [0.49, 181, 130, 0.74, 0.65],
    [0.65, 202, 142, 0.92, 0.82],
    [0.78, 215, 142, 1, 1],
    [0.88, 216, 127, 1, 1],
    [0.96, 189, 106, 1, 1],
    [1, 146, 88, 1, 1],
  ];
  // These vectors live only until their loft has consumed them. Reuse the
  // same workspace for the torso and each limb on the next capture frame.
  const scratch = Array.from({ length: 128 }, (): V => [0, 0, 0]);
  let cursor = 0;
  function add(a: V, b: V, scale = 1) {
    const out = scratch[cursor++];
    for (let i = 0; i < 3; i++) out[i] = a[i] + b[i] * scale;
    return out;
  }
  function sub(a: V, b: V) {
    return add(a, b, -1);
  }
  function mix(a: V, b: V, t = 0.5) {
    const out = scratch[cursor++];
    for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * t;
    return out;
  }
  function cross(a: V, b: V) {
    const out = scratch[cursor++];
    out[0] = a[1] * b[2] - a[2] * b[1];
    out[1] = a[2] * b[0] - a[0] * b[2];
    out[2] = a[0] * b[1] - a[1] * b[0];
    return out;
  }
  function unit(v: V) {
    const length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
    for (let i = 0; i < 3; i++) v[i] /= length;
    return v;
  }
  function update(p: Swing) {
    cursor = 0;
    const { shoulder, hips, arms, legs } = p;
    const belt = unit(sub(legs[1].hip, legs[0].hip));
    const afterBelt = cursor;
    const across = unit(sub(arms[1].shoulder, arms[0].shoulder));
    const spine = unit(sub(shoulder, hips));
    const waist = add(hips, up, 70);

    orient(pelvis, hips, up, belt);
    const shoulderUp = unit(cross(cross(across, spine), across));
    orient(collar, shoulder, shoulderUp, across);
    orient(head, p.head, p.headUp, p.headSide);
    const front = unit(cross(across, shoulderUp));
    const nape = add(shoulder, front, -11);
    neck.ring(mix(waist, shoulder, 0.78), 78, 75);
    neck.ring(nape, 68, 66);
    neck.ring(mix(nape, p.head, 0.38), 59, 59);
    neck.ring(mix(nape, p.head, 0.72), 58, 56);
    neck.ring(p.head, 54, 53);
    neck.finish(across);

    // Start at the horizontal waistband. Gradually tilt the rib cage until
    // the top seam runs parallel to the two captured acromion markers.
    for (let i = 0; i < sections.length; i++) {
      const row = sections[i];
      torso.ring(mix(waist, shoulder, row[0]), row[1], row[2], mix(belt, across, row[3]), mix(up, shoulderUp, row[4]));
    }
    torso.ring(add(shoulder, shoulderUp, 18), 69, 70, across, shoulderUp);
    torso.finish();

    placket.ring(add(mix(waist, shoulder, 0.69), front, 144), 12, 3);
    placket.ring(add(mix(waist, shoulder, 0.78), front, 145), 13, 3);
    placket.ring(add(mix(waist, shoulder, 0.88), front, 130), 13, 3);
    placket.ring(add(mix(waist, shoulder, 0.96), front, 109), 12, 3);
    placket.finish(across);
    buttons[0].position.fromArray(add(mix(waist, shoulder, 0.72), front, 148));
    buttons[1].position.fromArray(add(mix(waist, shoulder, 0.8), front, 145));
    buttons[2].position.fromArray(add(mix(waist, shoulder, 0.88), front, 134));

    for (let i = 0; i < limbs.length; i++) {
      cursor = afterBelt;
      const { pants, sock, foot, arm, sleeve, band, palm, wrist, contact } = limbs[i];
      const { hip, knee, ankle, heel, toe } = legs[i];
      const side = unit(cross(up, sub(toe, heel)));
      // In the capture the heel marker sits above the toe marker at rest.
      const along = unit(add(sub(toe, heel), up, Math.min(21, heel[1] - toe[1])));
      const lift = unit(cross(along, side));
      const base = add(add(toe, along, -102), lift, -32);
      // Keep the toe planted when the trailing heel comes up.
      base[1] = contact(lift[1], along[1]);
      orient(foot, base, lift, side);
      sock.ring(add(add(base, lift, 66), along, -65), 38, 40);
      sock.ring(ankle, 40, 41);
      sock.ring(mix(ankle, knee, 0.25), 41, 42);
      sock.finish(side);
      pants.ring(mix(ankle, knee, 0.022), 47, 53);
      pants.ring(mix(ankle, knee, 0.046), 56, 60);
      pants.ring(mix(ankle, knee, 0.097), 55, 60);
      pants.ring(mix(ankle, knee, 0.17), 51, 57);
      pants.ring(mix(ankle, knee, 0.34), 54, 60);
      pants.ring(mix(ankle, knee, 0.58), 66, 76);
      pants.ring(mix(ankle, knee, 0.77), 65, 71);
      pants.ring(mix(ankle, knee, 0.89), 60, 67);
      pants.ring(mix(knee, mix(mix(ankle, knee, 0.87), mix(knee, hip, 0.12)), 0.42), 64, 75);
      pants.ring(mix(knee, hip, 0.093), 68, 76);
      pants.ring(mix(knee, hip, 0.18), 73, 79);
      pants.ring(mix(knee, hip, 0.42), 84, 95);
      pants.ring(mix(knee, hip, 0.65), 90, 112, mix(side, belt, 0.55));
      pants.ring(mix(knee, hip, 0.85), 94, 119, belt);
      pants.ring(mix(hip, hips, 0.08), 82, 103, belt);
      pants.ring(mix(add(hip, up, 49), hips, 0.16), 60, 85, belt);
      pants.finish(side);
      const { shoulder: a, elbow: b, hand: c } = arms[i];
      const axis = unit(sub(b, a));
      const normal = unit(cross(axis, sub(c, b)));
      sleeve.ring(mix(add(a, axis, -59), shoulder, 0.25), 31, 35);
      sleeve.ring(mix(add(a, axis, -38), shoulder, 0.12), 72, 69);
      sleeve.ring(mix(a, shoulder, 0.055), 92, 91);
      sleeve.ring(mix(a, b, 0.16), 86, 88);
      sleeve.ring(mix(a, b, 0.36), 78, 77);
      sleeve.ring(mix(a, b, 0.52), 71, 73);
      sleeve.ring(mix(a, b, 0.59), 68, 69);
      sleeve.finish(normal);
      band.ring(mix(a, b, 0.55), 72, 74);
      band.ring(mix(a, b, 0.596), 70, 71);
      band.ring(mix(a, b, 0.6), 67, 68);
      band.finish(normal);
      arm.ring(mix(a, b, 0.42), 60, 60);
      arm.ring(mix(a, b, 0.64), 58, 59);
      arm.ring(mix(a, b, 0.8), 50, 52);
      arm.ring(mix(mix(a, b, 0.91), mix(b, c, 0.028), 0.17), 44, 46);
      arm.ring(mix(mix(a, b, 0.958), mix(b, c, 0.04)), 43, 45);
      arm.ring(mix(mix(b, c, 0.1), mix(a, b, 0.98), 0.12), 46, 48);
      arm.ring(mix(b, c, 0.22), 50, 53);
      arm.ring(mix(b, c, 0.37), 45, 46);
      arm.ring(mix(b, c, 0.6), 34, 38);
      arm.ring(mix(b, c, 0.78), 29, 32);
      arm.ring(mix(b, c, 0.9), 28, 28);
      arm.ring(mix(b, c, i ? 0.96 : 1), 27, 27);
      arm.finish(normal);
      wrist.ring(mix(b, c, 0.747), 33, 36);
      wrist.ring(mix(b, c, 0.77), 35, 38);
      wrist.ring(mix(b, c, i ? 1 : 0.81), i ? 31 : 34, i ? 33 : 35);
      wrist.finish(normal);
      orient(palm, c, unit(sub(p.grip, p.tip)), unit(cross(p.direction, sub(c, b))));
    }
    club.update(p);
  }
  function inspect(reveal: number, night = 0, golden = 0, choreographed = false) {
    const active = reveal > 0.001,
      full = reveal >= 0.999;
    club.light(night);
    glass.uniforms.strength.value = reveal;
    glass.uniforms.night.value = night;
    glass.uniforms.golden.value = golden;
    glass.uniforms.cinematic.value = choreographed ? 1 : 0;
    scatter.value = choreographed ? 0.55 + 0.38 * golden : 0;
    for (let i = 0; i < finishes.length; i++) {
      const finish = finishes[i];
      finish.opacity = 1 - reveal;
      finish.visible = !full;
      if (active !== exposed) {
        finish.transparent = active;
        finish.depthWrite = !active;
        finish.needsUpdate = true;
      }
    }
    if (active !== exposed || fullGlass !== full) {
      for (let i = 0; i < layers.length; i++) {
        const { mesh, mask, coating } = layers[i];
        mask.visible = coating.visible = active;
        // At full reveal only the glass needs to draw and cast a shadow.
        mesh.castShadow = !full;
        coating.castShadow = full;
      }
    }
    fullGlass = full;
    exposed = active;
  }
  return { root, update, inspect };
}
