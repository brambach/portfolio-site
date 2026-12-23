// The room: camera, light, glaze. One world unit is one CSS pixel, and the page itself is the wall at z = 0.
import * as THREE from 'three';

export const DIST = 1800; // how far back the camera stands

export function createStage(canvas, { mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 200, 4000);

  // A bright studio, seen only as reflections in the glaze.
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.82;

  const sun = new THREE.DirectionalLight(0xfff4e6, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mobile ? 1536 : 2048);
  sun.shadow.radius = mobile ? 2.6 : 3.4;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 3.6;
  scene.add(sun, sun.target);

  // The page: invisible except for the shadows that fall on it.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paperShadow(mobile));
  wall.receiveShadow = true; wall.renderOrder = -1;
  scene.add(wall);

  const size = { w: 1, h: 1, over: 0, dpr: 1 };
  const lean = new THREE.Vector2(); // the light leans a little towards the pointer

  function resize(w, h, dpr) {
    // Draw past the top and bottom of the window. When the browser scrolls ahead of us the picture has somewhere to go.
    const over = Math.round(h * (mobile ? 0.16 : 0.12));
    Object.assign(size, { w, h, over, dpr });
    const H = h + over * 2;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, H, true);
    camera.aspect = w / H;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / DIST));
    camera.updateProjectionMatrix();
    wall.scale.set(w * 1.2, H * 1.2, 1);
    const s = sun.shadow.camera;
    // Portrait screens waste most of a square map, so fit the frustum to the window instead.
    s.left = -(w / 2 + 160); s.right = w / 2 + 160; s.top = H / 2 + 260; s.bottom = -(H / 2 + 160);
    s.near = 200; s.far = 3200;
    s.updateProjectionMatrix();
  }

  function look(scroll) {
    const cx = size.w / 2, cy = -(scroll + size.h / 2);
    camera.position.set(cx, cy, DIST);
    wall.position.set(cx, cy, 0);
    // Snap the light to whole shadow texels so edges don't shimmer while scrolling.
    const texel = (sun.shadow.camera.top - sun.shadow.camera.bottom) / sun.shadow.mapSize.y;
    const ty = Math.round(cy / texel) * texel;
    sun.target.position.set(cx, ty, 0);
    sun.position.set(cx - 760 + lean.x * 260, ty + 980 + lean.y * 160, 1250);
  }

  return { renderer, scene, camera, sun, wall, size, lean, resize, look, slip: 0, render: () => renderer.render(scene, camera) };
}

// A shadow on paper is sharp where a thing touches and soft where it stands off. So look up how high the caster is
// first, then blur by that much.
function paperShadow(mobile) {
  const m = new THREE.ShadowMaterial({ color: 0x1b2a78, opacity: .36 });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <shadowmask_pars_fragment>', `
        const int NEAR = ${mobile ? 9 : 16}; const int SOFT = ${mobile ? 14 : 24};
        vec2 spiral(int i, int n, float turn) { float r = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.399963 + turn; return r * vec2(cos(a), sin(a)); }
        float paperShade() {
          vec3 c = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
          vec2 px = 1. / directionalLightShadows[0].shadowMapSize;
          float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853;
          float near = 0., hits = 0.;
          for (int i = 0; i < NEAR; i++) { float d = unpackRGBAToDepth(texture2D(directionalShadowMap[0], c.xy + spiral(i, NEAR, turn) * px * 15.)); if (d < c.z - .0004) { near += d; hits += 1.; } }
          if (hits < .5) return 0.;
          float gap = (c.z - near / hits) * DEPTH_RANGE;
          float r = clamp(gap * .072, 1.1, 17.), lit = 0.;
          for (int i = 0; i < SOFT; i++) lit += step(unpackRGBAToDepth(texture2D(directionalShadowMap[0], c.xy + spiral(i, SOFT, turn) * px * r)), c.z - .0004);
          lit /= float(SOFT);
          return lit * mix(1., .62, smoothstep(20., 220., gap)); // far things block less of the room's light
        }`)
      .replace('( 1.0 - getShadowMask() )', 'paperShade()')
      .replace('#include <common>', '#include <common>\n#define DEPTH_RANGE 3000.0');
  };
  return m;
}

function studio(renderer) {
  const s = new THREE.Scene();
  const box = (w, h, d, x, y, z, color, k = 1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); s.add(m); return m;
  };
  box(40, 24, 40, 0, 0, 0, 0xe9e4d8, 0.62);            // the room
  box(40, 0.2, 40, 0, -11.8, 0, 0xcdbfa8, 0.5);        // floor
  // a tall window up and to the left, in four panes
  for (const [x, y] of [[-9.6, 9], [-4.4, 9], [-9.6, 3.2], [-4.4, 3.2]]) box(4.6, 5.2, 0.2, x, y, 19, 0xffffff, 5.2);
  box(12, 1.6, 0.2, 10, 8.5, 19, 0xfff1dd, 3);         // a strip light, right
  box(0.2, 14, 18, 19.6, -1, 4, 0x39406f, 0.6);        // something dark for the edges to find
  box(0.2, 14, 14, -19.6, -4, 2, 0x4a4f7c, 0.6);
  box(26, 0.2, 10, 0, 11.7, 4, 0xffffff, 3.4);         // overhead softbox
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.012, 0.1, 100).texture;
  pm.dispose();
  s.traverse((/** @type {any} */ o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return t;
}

export function createMaterials(glazeMap) {
  const F = THREE.FrontSide;
  const glaze = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .36, clearcoat: 1, clearcoatRoughness: .06, normalMap: glazeMap, clearcoatNormalMap: glazeMap, shadowSide: F, ...o });
  const plain = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, specularIntensity: .5, shadowSide: F, ...o });
  return {
    blue: [glaze(0x1637b4), plain(0x1230a4, { specularIntensity: .08, roughness: .7 })],
    white: [glaze(0xf7f4ec), plain(0xe6e1d6)],
    bone: plain(0xf7f3ea, { roughness: .32, clearcoat: .8, clearcoatRoughness: .12 }),
    fur: plain(0xffffff, { roughness: .42, clearcoat: .85, clearcoatRoughness: .14, vertexColors: true }),
    eye: plain(0xb4b63f, { roughness: .2, clearcoat: 1, clearcoatRoughness: .04 }), pupil: plain(0x050507, { roughness: .1, clearcoat: 1, clearcoatRoughness: .03 }),
    tint: plain(0xffffff, { roughness: .32, clearcoat: .9, clearcoatRoughness: .1 }),
    bead: plain(0x1637b4, { roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }),
    knob: plain(0xff4d0f, { roughness: .3, clearcoat: 1, clearcoatRoughness: .1 }),
    // big flat faces: less mirror, or the window turns them lavender
    slab: [plain(0x1637b4, { roughness: .55, clearcoat: .35, clearcoatRoughness: .5, envMapIntensity: .55 }), plain(0x1637b4, { roughness: .4, clearcoat: .8, clearcoatRoughness: .15 })],
    wet: plain(0x0a1c6e, { roughness: .12, clearcoat: 1, clearcoatRoughness: .04 }),
    snow: [plain(0xf3f7ff, { roughness: .75, envMapIntensity: 1.15 }), plain(0xdfe6f7, { roughness: .7 })],
    chalk: [plain(0xffffff, { roughness: .6, clearcoat: .3, clearcoatRoughness: .4 }), plain(0xf1ede2, { roughness: .5, clearcoat: .5, clearcoatRoughness: .2 })],
    rod: plain(0x1637b4, { roughness: .3, clearcoat: 1, clearcoatRoughness: .1 }),
    ball: plain(0xff4d0f, { roughness: .38, clearcoat: .9, clearcoatRoughness: .16, vertexColors: true }),
  };
}
