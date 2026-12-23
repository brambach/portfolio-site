// Lines with a width you can see. Everything on the drawing, and a few threads on the page itself, is made of these.
import * as THREE from 'three';

const QUAD = new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), FACES = [0, 1, 2, 1, 3, 2];
export const view = { value: new THREE.Vector3(1, 1, 1) }; // canvas width and height in CSS px, and device px per CSS px

export function lineMaterial(color, o = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: o.depthTest ?? false, uniforms: { view, ink: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, hot: { value: new THREE.Color().setStyle('#ff6a33', THREE.LinearSRGBColorSpace) }, fade: { value: 1 } },
    vertexShader: `
      attribute vec3 a, b; attribute vec4 pen; uniform vec3 view; varying vec4 vPen; varying vec2 vAt; varying float vLen;
      void main() {
        vec4 p = projectionMatrix * modelViewMatrix * vec4(a, 1.), q = projectionMatrix * modelViewMatrix * vec4(b, 1.);
        vec2 s = p.xy / p.w * view.xy * .5, t = q.xy / q.w * view.xy * .5, d = t - s; float l = length(d); d = l > .0001 ? d / l : vec2(1., 0.);
        float w = pen.x * .5 + .75, e = pen.x * (pen.z < 0. ? .5 : .3); vec2 at = mix(s, t, position.x) + d * (position.x * 2. - 1.) * e + vec2(-d.y, d.x) * position.y * w;
        vPen = pen; vAt = vec2(position.x * l + (position.x * 2. - 1.) * e, position.y * w); vLen = l;
        gl_Position = vec4(at / view.xy * 2., mix(p.z / p.w, q.z / q.w, position.x), 1.);
      }`,
    fragmentShader: `
      uniform vec3 view, ink, hot; uniform float fade; varying vec4 vPen; varying vec2 vAt; varying float vLen;
      void main() {
        float off = vPen.z < 0. ? length(vec2(max(0., max(-vAt.x, vAt.x - vLen)), vAt.y)) : abs(vAt.y), edge = smoothstep(vPen.x * .5 + .5 / view.z, vPen.x * .5 - .5 / view.z, off);
        if (vPen.z > .5) edge *= smoothstep(.0, .8, vPen.z * .56 - abs(mod(vAt.x, vPen.z) - vPen.z * .5) * 1.);
        gl_FragColor = vec4(mix(ink, hot, vPen.w), edge * vPen.y * fade); if (gl_FragColor.a < .004) discard;
      }`,
  });
}

function geometry(max, usage) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); g.setIndex(FACES);
  const data = new Float32Array(max * 10), buf = new THREE.InstancedInterleavedBuffer(data, 10, 1); buf.setUsage(usage);
  g.setAttribute('a', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('b', new THREE.InterleavedBufferAttribute(buf, 3, 3)); g.setAttribute('pen', new THREE.InterleavedBufferAttribute(buf, 4, 6));
  g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  return { g, data, buf };
}

/** A pen you draw with again every frame. Page coordinates: x across, y down, z towards you. */
export function createPen(material, max = 9000) {
  const { g, data, buf } = geometry(max, THREE.DynamicDrawUsage), mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; let n = 0;
  const pen = {
    mesh,
    begin() { n = 0; },
    line(ax, ay, az, bx, by, bz, w = 1.2, alpha = 1, dash = 0, hot = 0) { if (n >= max) return; const o = n++ * 10; data[o] = ax; data[o + 1] = -ay; data[o + 2] = az; data[o + 3] = bx; data[o + 4] = -by; data[o + 5] = bz; data[o + 6] = w; data[o + 7] = alpha; data[o + 8] = dash; data[o + 9] = hot; },
    flat(ax, ay, bx, by, w, alpha, dash, hot, z = 2) { pen.line(ax, ay, z, bx, by, z, w, alpha, dash, hot); },
    circle(x, y, z, r, w = 1.2, alpha = 1, hot = 0, k = 28) { let px = x + r, py = y; for (let i = 1; i <= k; i++) { const a = i / k * Math.PI * 2, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r; pen.line(px, py, z, qx, qy, z, w, alpha, 0, hot); px = qx; py = qy; } },
    arc(x, y, z, r, a0, a1, w = 1.2, alpha = 1, hot = 0) { const k = Math.max(2, Math.ceil(Math.abs(a1 - a0) / .16)); for (let i = 0; i < k; i++) { const a = a0 + (a1 - a0) * i / k, b = a0 + (a1 - a0) * (i + 1) / k; pen.line(x + Math.cos(a) * r, y + Math.sin(a) * r, z, x + Math.cos(b) * r, y + Math.sin(b) * r, z, w, alpha, 0, hot); } },
    rect(x, y, w, h, z = 2, t = 1.2, alpha = 1, dash = 0) { pen.line(x, y, z, x + w, y, z, t, alpha, dash); pen.line(x + w, y, z, x + w, y + h, z, t, alpha, dash); pen.line(x + w, y + h, z, x, y + h, z, t, alpha, dash); pen.line(x, y + h, z, x, y, z, t, alpha, dash); },
    /** A dimension line: ticks at both ends. */
    span(ax, ay, bx, by, z = 2, alpha = .8) { const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d * 5, ny = (bx - ax) / d * 5; pen.line(ax, ay, z, bx, by, z, 1, alpha); pen.line(ax - nx, ay - ny, z, ax + nx, ay + ny, z, 1, alpha); pen.line(bx - nx, by - ny, z, bx + nx, by + ny, z, 1, alpha); },
    end() { g.instanceCount = n; mesh.visible = n > 0; if (n) { buf.clearUpdateRanges(); buf.addUpdateRange(0, n * 10); buf.needsUpdate = true; } },
  };
  return pen;
}

/** The same lines, drawn once. segments: [ax, ay, az, bx, by, bz, width, alpha, dash, hot][] in the mesh's own space. */
export function lineGeometry(segments) {
  const { g, data } = geometry(segments.length, THREE.StaticDrawUsage); segments.forEach((s, i) => data.set(s.length === 10 ? s : [...s, 0, 0], i * 10)); g.instanceCount = segments.length; return g;
}
