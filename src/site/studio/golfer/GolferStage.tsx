import { useEffect, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
  type BufferGeometry,
} from 'three';
import { soft } from '../../avenue/feel';
import { impact } from '../../tahoe/swing/pose';
import { daylight, afternoon } from './daylight';
import { buildEchoes } from './echoes';
import { buildBody } from './body';
import { buildEffects } from './effects';
import { buildSkeleton, poseSampler } from './skeleton';
import './golfer.css';

export type GolferStageProps = {
  time?: number;
  onTimeChange?: (t: number) => void;
  interactive?: boolean;
  className?: string;
  /** Tahoe daylight from dawn (0) through afternoon (.38), golden hour (.54), sunset (.72) and twilight (.96). */
  sun?: number;
  /** Follow the swing with a camera sweep and X-ray reveal. */
  choreographed?: boolean;
  /** Use the host's sound control instead of arming a separate audio context. */
  onImpact?: () => void;
  /** Report the rendered ball in canvas coordinates. The caller draws it from impact onward. */
  onBallFrame?: (t: number, u: number, v: number) => void;
  /** The time of the pose just drawn, springs and all. */
  onPose?: (t: number) => void;
};

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const hero = 0.68;
const duration = 4.2;
const smooth = (x: number) => x * x * (3 - 2 * x);
const ease = (t: number, from: number, to: number) => soft((t - from) / (to - from));

// Solve the underdamped oscillator exactly. The lens, capture, echoes and
// ball share its clock so contact stays registered on a fast trackpad flick.
function swingSpring() {
  const omega = 7.2, zeta = 0.86;
  const damping = omega * zeta, frequency = omega * Math.sqrt(1 - zeta * zeta);
  let velocity = 0;
  return (shown: number, target: number, dt: number, enabled: boolean) => {
    const offset = shown - target;
    if (!enabled || Math.abs(offset) + Math.abs(velocity) / omega < 0.00005) {
      velocity = 0;
      return target;
    }
    const decay = Math.exp(-damping * dt);
    const cos = Math.cos(frequency * dt);
    const sin = Math.sin(frequency * dt) / frequency;
    const next = target + decay * (offset * cos + (velocity + damping * offset) * sin);
    velocity = decay * (velocity * cos - (damping * velocity + omega * omega * offset) * sin);
    return next;
  };
}

function spring() {
  let speed = 0;
  return (value: number, target: number, rate: number, dt: number, frozen: boolean) => {
    const delta = value - target;
    if (frozen || Math.abs(delta) + Math.abs(speed) / rate < 0.0005) {
      speed = 0;
      return target;
    }
    const decay = Math.exp(-rate * dt);
    const c = speed + rate * delta;
    speed = (speed - rate * c * dt) * decay;
    return target + (delta + c * dt) * decay;
  };
}

// Seconds, pose time and velocity. The take already slows down around contact.
// Carry the club through impact at full speed before easing into the finish.
const timing = [
  [0, 0, 0],
  [0.24, 0, 0],
  [0.96, 0.18, 0.31],
  [1.68, 0.36, 0.04],
  [2.08, 0.46, 0.39],
  [2.42, impact, 0.53],
  [2.8, 0.79, 0.34],
  [3.58, 1, 0],
  [duration, 1, 0],
];

function swingTime(seconds: number) {
  let i = 1;
  while (i < timing.length - 1 && seconds > timing[i][0]) i++;
  const [start, a, v] = timing[i - 1],
    [end, b, w] = timing[i];
  const u = clamp((seconds - start) / (end - start));
  return a + (b - a) * smooth(u) + (end - start) * u * (1 - u) * ((1 - u) * v - u * w);
}

function studio(canvas: HTMLCanvasElement) {
  if (!window.WebGL2RenderingContext) return;
  let renderer: WebGLRenderer;
  try {
    const settings = { alpha: true, antialias: true, powerPreference: 'high-performance' } as const;
    const context = canvas.getContext('webgl2', { ...settings });
    if (!context) return;
    renderer = new WebGLRenderer({ canvas, context, ...settings });
    renderer.setClearColor(0x000000, 0);
  } catch {
    return;
  }
  const ortho = new OrthographicCamera(-1600, 1600, 1300, -1300, 10, 14000);
  const lens = new PerspectiveCamera(34, 1, 10, 14000);
  const scene = new Scene();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  // Three r185 folds PCFSoftShadowMap into PCFShadowMap.
  renderer.shadowMap.type = PCFShadowMap;
  const sky = new HemisphereLight(0xcfe0ec, 0xd2ad8c, 1.6);
  const key = new DirectionalLight(0xfff2d6, 3.23);
  key.name = 'Tahoe sun';
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1650, right: 1650, top: 2700, bottom: -1750, near: 100, far: 9000 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 2.4;
  key.shadow.radius = 5.5;
  const rim = new DirectionalLight(0xffbe66, 6.2);
  const bounce = new DirectionalLight(0xfff6e8, 1.65);
  bounce.position.set(-2100, 1650, 2750);
  const swatch = new Color();
  let night = 0,
    golden = 0,
    lastSun = NaN,
    lastChoreographed = false,
    lastFrozen = false;
  function light(sun: number, choreographed: boolean) {
    const { dx, dy, blur, night: blue, dawn } = daylight(sun);
    golden = choreographed ? ease(sun, afternoon, 0.54) * (1 - ease(sun, 0.54, 0.72)) : 0;
    const late = smooth(clamp((sun - 0.45) / 0.27));
    night = blue;
    const moon = smooth(clamp((sun - 0.78) / 0.22));
    // Undo orthographic foreshortening at the hero angle.
    const x = -dx * 0.009,
      z = (-dy * 0.009) / Math.sin(0.175);
    const c = Math.cos(-0.32),
      s = Math.sin(-0.32);
    key.position.set(x * c + z * s, 1, z * c - x * s).setLength(5500);
    key.shadow.radius = blur * (0.19 - 0.09 * golden);
    key.color.setHex(0xfff2d6).lerp(swatch.setHex(0xffb067), late).lerp(swatch.setHex(0x9dc2e8), moon);
    key.color.lerp(swatch.setHex(0xffce8c), golden);
    key.intensity = 3.4 + 0.95 * late - 2.15 * night + 0.45 * golden;
    sky.color.setHex(0xcfe0ec).lerp(swatch.setHex(0x7976ae), late).lerp(swatch.setHex(0x6b8eb4), night);
    sky.groundColor.setHex(0xd2ad8c).lerp(swatch.setHex(0xc67753), late).lerp(swatch.setHex(0x283749), night);
    sky.intensity = 1.65 + 0.15 * dawn - 0.53 * night;
    bounce.color.setHex(0xfff6e8).lerp(swatch.setHex(0xffd1a6), late).lerp(swatch.setHex(0x9dc2e8), night);
    bounce.intensity = 2.05 - 0.46 * late - 0.51 * night - 0.44 * golden;
    rim.position.set(2250 + dx * 33, 1320 + night * 530, -3650);
    rim.intensity = 4.75 + 2.36 * late + 4.2 * night + 1.1 * golden;
    rim.color.setHex(0xffbe66).lerp(swatch.setHex(0xff882e), late).lerp(swatch.setHex(0xffad53), night);
    rim.color.lerp(swatch.setHex(0xffa041), golden);
    renderer.shadowMap.needsUpdate = true;
  }
  const capture = poseSampler();
  const body = buildBody(),
    echoes = buildEchoes(),
    rig = buildSkeleton(),
    effects = buildEffects();
  scene.add(sky, key, rim, bounce, body.root, rig.root, effects.root, echoes.root);
  const projected = new Vector3();
  function reportBall(t: number, camera: PerspectiveCamera | OrthographicCamera, report: GolferStageProps['onBallFrame']) {
    if (!report) return;
    projected.copy(effects.ball.position).project(camera);
    report(t, clamp((projected.x + 1) * 0.5), clamp((1 - projected.y) * 0.5));
  }
  let lastTime = -1,
    lastHandoff = false,
    lastReveal = -1,
    lastOrbit = NaN,
    lastTilt = NaN,
    warmed = false;
  function poseAt(t: number, reveal: number, choreographed: boolean, frozen: boolean, handoff: boolean) {
    const pose = capture(t);
    if (lastTime !== t) {
      body.update(pose);
      renderer.shadowMap.needsUpdate = true;
    }
    body.inspect(reveal, night, golden, choreographed);
    rig.update(pose, reveal, night, golden);
    effects.update(t, pose, reveal, night, golden, choreographed, frozen, handoff);
    echoes.update(t, pose, reveal, night, frozen, choreographed);
    lastTime = t;
    lastReveal = reveal;
  }
  function warm(props: GolferStageProps) {
    if (warmed || !props.choreographed || !renderer.compile) return;
    light(clamp(props.sun ?? afternoon), true);
    lens.position.set(0, 1700, 5600);
    lens.lookAt(0, 1050, 0);
    lens.updateProjectionMatrix();
    // Three traverses hidden meshes, but opaque and transparent finishes
    // use different programs. Warm both before the stage scrolls into view.
    renderer.compile(scene, lens);
    poseAt(impact, 0.88, true, false, false);
    try {
      renderer.compile(scene, lens);
      // Trigger lazy uniform discovery and vertex buffer uploads too.
      // Scissor the first draw to one pixel and clear it before paint.
      renderer.setScissor(0, 0, 1, 1);
      renderer.setScissorTest(true);
      renderer.render(scene, lens);
      warmed = true;
    } finally {
      renderer.setScissorTest(false);
      renderer.clear();
      poseAt(0, 0, true, false, false);
      lastTime = -1;
      lastOrbit = lastSun = NaN;
    }
  }
  function draw(t: number, orbit: number, tilt: number, manual: number, props: GolferStageProps, frozen: boolean) {
    const { choreographed = false, onBallFrame } = props;
    const sun = clamp(props.sun ?? afternoon);
    const handoff = !!onBallFrame && t >= impact;
    const relight = lastSun !== sun || choreographed !== lastChoreographed;
    const changed = relight || frozen !== lastFrozen || handoff !== lastHandoff;
    if (handoff !== lastHandoff) renderer.shadowMap.needsUpdate = true;
    lastHandoff = handoff;
    if (relight) light(sun, choreographed);
    lastSun = sun;
    lastFrozen = frozen;
    lastChoreographed = choreographed;
    const follow = choreographed && !frozen;
    const camera = choreographed ? lens : ortho;
    const autoXray = follow ? 0.88 * ease(t, 0.47, impact) * (1 - ease(t, 0.67, 0.94)) : 0;
    const reveal = Math.max(manual, autoXray);
    // Hold frames only change the canvas opacity during the reset.
    if (!changed && t === lastTime && reveal === lastReveal && lastOrbit === orbit && lastTilt === tilt) {
      reportBall(t, camera, onBallFrame);
      return;
    }
    lastOrbit = orbit;
    lastTilt = tilt;
    // Overlap the two quintics to carry velocity through the downswing.
    const coil = follow ? ease(t, 0.28, 0.60) : 0;
    const strike = follow ? ease(t, 0.475, impact + 0.02) : 0;
    const finish = follow ? ease(t, 0.66, 1) : 0;
    const sweep = 0.30 * coil + 0.68 * strike - 0.80 * finish;
    const push = follow ? ease(t, 0.34, impact + 0.02) : 0;
    const pull = follow ? ease(t, 0.655, 0.84) : 0;
    const dolly = 1 - 0.15 * push + 0.13 * pull;
    const angle = -0.32 + sweep + orbit;
    const elevation = Math.max(0.035, 0.175 - 0.08 * (push - pull) + tilt);
    const center = (choreographed ? 1050 + 80 * coil - 235 * (push - pull) : 1155) - 60 * tilt;
    const radius = 5600 * dolly;
    const distance = radius * Math.cos(elevation);
    camera.position.set(
      distance * Math.sin(angle),
      center + radius * Math.sin(elevation),
      distance * Math.cos(angle),
    );
    camera.lookAt(0, center, 0);
    if (choreographed) {
      lens.fov = 34 - 5 * (push - pull);
      lens.zoom = Math.min(1, lens.aspect / 1.23) / (1 + 0.42 * Math.max(0, tilt));
    } else ortho.zoom = 1 / (1 + 0.23 * Math.max(0, tilt));
    camera.updateProjectionMatrix();
    if (changed || lastTime !== t || lastReveal !== reveal) {
      poseAt(t, reveal, choreographed, frozen, handoff);
    }
    if (onBallFrame) camera.updateMatrixWorld();
    renderer.render(scene, camera);
    reportBall(t, camera, onBallFrame);
  }
  function resize(w: number, h: number) {
    lastOrbit = NaN;
    renderer.shadowMap.needsUpdate = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const half = Math.max(1480, 1610 / aspect);
    lens.aspect = aspect;
    ortho.top = half;
    ortho.bottom = -half;
    ortho.left = -half * aspect;
    ortho.right = half * aspect;
  }
  function dispose() {
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    scene.traverse((object) => {
      if (object instanceof InstancedMesh) object.dispose();
      if ('geometry' in object) {
        const m = object as Mesh;
        geometries.add(m.geometry);
        for (const mat of [m.material].flat()) materials.add(mat);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    key.shadow.dispose();
    renderer.dispose();
  }
  function restore(props: GolferStageProps) {
    warmed = false;
    warm(props);
  }
  return { draw, resize, warm, restore, dispose };
}

// One muted strike per gesture. Prepare the short transient during the
// gesture so crossing the strike frame doesn't have to wait for audio setup.
function impactSound() {
  let context: AudioContext | undefined;
  let buffer: AudioBuffer | undefined;
  let armed = false;
  function arm() {
    if (!window.AudioContext) return;
    try {
      context ??= new AudioContext({ latencyHint: 'interactive' });
      if (context.state === 'suspended')
        void context.resume().catch(() => {
          armed = false;
        });
      if (!buffer) {
        const rate = context.sampleRate;
        buffer = context.createBuffer(1, Math.ceil(rate * 0.078), rate);
        const samples = buffer.getChannelData(0);
        // Short ball compression, then two rapidly decaying titanium modes.
        for (let i = 0; i < samples.length; i++) {
          const t = i / rate,
            phase = 2 * Math.PI * t;
          const tap = (2 * Math.random() - 1) * 0.43 * Math.exp(-720 * t);
          const body = 0.34 * Math.sin(phase * 720) * Math.exp(-164 * t);
          const ping = 0.23 * Math.sin(phase * 2780) * Math.exp(-91 * t);
          samples[i] = (tap + body + ping) * Math.min(1, t * 8000);
        }
      }
      armed = true;
    } catch {
      armed = false;
    }
  }
  function hit(focused: boolean) {
    if (!armed) return;
    armed = false;
    if (!focused || context?.state !== 'running' || !buffer) return;
    try {
      const source = context.createBufferSource();
      const level = context.createGain();
      source.buffer = buffer;
      level.gain.value = 0.04;
      source.connect(level);
      level.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        level.disconnect();
      };
      source.start();
    } catch {
      /* A device change can interrupt the context. */
    }
  }
  return {
    arm,
    hit,
    cancel() {
      armed = false;
    },
    dispose() {
      armed = false;
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    },
  };
}

function connect(element: HTMLDivElement, canvas: HTMLCanvasElement, initial: GolferStageProps) {
  const view = studio(canvas);
  const sound = impactSound();
  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let props = initial,
    t = clamp(props.time ?? (media?.matches ? hero : 0));
  let shown = t;
  const followSwing = swingSpring();
  let orbit = 0,
    tilt = 0,
    yaw = 0,
    pitch = 0,
    reveal = 0;
  let last: number | undefined;
  const followYaw = spring(),
    followPitch = spring();
  let frame = 0,
    inView = true,
    sized = false;
  let elapsed = 0,
    replay = false,
    paused = false;
  let opacity = 1;
  function fade(value: number) {
    if (value === opacity) return;
    opacity = value;
    canvas.style.opacity = String(value);
  }
  let drag:
    { id: number; x: number; y: number; start: number; yaw: number; pitch: number; moved: boolean } | undefined;
  const listen = new AbortController();
  const options = { signal: listen.signal };
  const auto = () => props.time === undefined && !paused && !media?.matches;
  function request() {
    if (!frame && view && sized && inView && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function setTime(value: number, emit = true) {
    t = clamp(value);
    if (emit) props.onTimeChange?.(t);
  }
  function draw(now: number) {
    frame = 0;
    const dt = last === undefined ? 0 : (now - last) / 1000;
    last = now;
    const previous = shown;
    const frozen = !!media?.matches;
    const controlled = props.time !== undefined && !replay;
    if (replay || auto()) {
      elapsed += dt;
      if (elapsed >= duration && props.time !== undefined) {
        replay = false;
        setTime(1);
      } else {
        // Fade only at the cut between the held finish and address.
        if (elapsed >= duration) {
          elapsed %= duration;
          replay = false;
        }
        const cut = auto() && elapsed > 4.06;
        fade(auto() ? smooth(clamp(cut ? (elapsed - 4.06) / 0.14 : (4.06 - elapsed) / 0.19)) : 1);
        setTime(cut ? 0 : swingTime(elapsed), replay && !cut);
      }
    }
    shown = followSwing(shown, t, Math.min(dt || 1 / 60, 0.06), !!props.choreographed && controlled && !frozen);
    if (previous < impact && shown >= impact) {
      if (props.onImpact) props.onImpact();
      else sound.hit(document.activeElement === element || !!element.closest('article:focus') || !!drag?.moved);
    }
    // Integrate a critically damped spring analytically. Retain angular
    // velocity when the pointer lifts, even if frames arrive irregularly.
    const rate = drag ? 30 : 13;
    orbit = followYaw(orbit, yaw, rate, dt, frozen);
    tilt = followPitch(tilt, pitch, rate, dt, frozen);
    const rotation = Math.hypot(Math.sin(orbit / 2), tilt);
    const inspect = props.interactive ? Math.max(drag?.moved ? 1 : 0, smooth(clamp(rotation * 9))) : 0;
    reveal =
      frozen || (props.choreographed && drag?.moved) || Math.abs(reveal - inspect) < 0.0005
        ? inspect
        : inspect + (reveal - inspect) * Math.exp(-dt * 15);
    view?.draw(clamp(shown), orbit, tilt, reveal, props, frozen);
    props.onPose?.(clamp(shown));
    if (replay || auto() || shown !== t || yaw !== orbit || tilt !== pitch || reveal !== inspect) request();
    else last = undefined;
  }
  function resize() {
    const w = element.clientWidth,
      h = element.clientHeight;
    sized = w > 0 && h > 0;
    if (sized) view?.resize(w, h);
    else last = undefined;
    request();
  }
  function visibility() {
    if (document.hidden || !inView) {
      sound.cancel();
      cancelAnimationFrame(frame);
      frame = 0;
      last = undefined;
    } else request();
  }
  function scrub(value: number) {
    sound.cancel();
    paused = true;
    replay = false;
    fade(1);
    setTime(value);
    request();
  }
  function play() {
    if (view && !props.onImpact && !media?.matches) sound.arm();
    elapsed = 0;
    last = undefined;
    paused = false;
    replay = !media?.matches;
    fade(1);
    setTime(media?.matches ? hero : 0);
    request();
  }
  let wasDrag = false;
  element.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || drag) return;
      element.setPointerCapture?.(e.pointerId);
      wasDrag = false;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch, start: t, moved: false };
    },
    options,
  );
  element.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved && props.interactive && view && !props.onImpact && !media?.matches) sound.arm();
      wasDrag = drag.moved = true;
      if (props.interactive) {
        yaw = drag.yaw - dx * 0.009;
        pitch = Math.max(-0.12, Math.min(0.24, drag.pitch + dy * 0.003));
        request();
      } else scrub(drag.start + dx / Math.max(1, element.clientWidth));
    },
    options,
  );
  function release(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    drag = undefined;
    request();
  }
  element.addEventListener('pointercancel', release, options);
  element.addEventListener('lostpointercapture', release, options);
  element.addEventListener('pointerup', release, options);
  element.addEventListener(
    'click',
    () => {
      if (!wasDrag) play();
      wasDrag = false;
    },
    options,
  );
  element.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') scrub(t + (e.key === 'ArrowRight' ? 1 : -1) / 120);
      else if (e.key === 'Home') scrub(0);
      else if (e.key === 'End') scrub(1);
      else if (e.key === 'Enter' || e.key === ' ') play();
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    options,
  );
  element.addEventListener(
    'wheel',
    (e) => {
      if (document.activeElement !== element || !e.deltaX || Math.abs(e.deltaY) > Math.abs(e.deltaX)) return;
      e.preventDefault();
      e.stopPropagation();
      scrub(t + e.deltaX * (e.deltaMode ? 0.018 : 0.0014));
    },
    { ...options, passive: false },
  );
  media?.addEventListener?.(
    'change',
    () => {
      sound.cancel();
      replay = false;
      last = undefined;
      elapsed = 0;
      paused = false;
      fade(1);
      setTime(props.time ?? (media.matches ? hero : 0), false);
      request();
    },
    options,
  );
  document.addEventListener('visibilitychange', visibility, options);
  canvas.addEventListener('webglcontextrestored', () => {
    resize();
    view?.restore(props);
  }, options);
  window.addEventListener('resize', resize, options);
  const size = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  const observer =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          inView = entries[0].isIntersecting;
          visibility();
        })
      : null;
  observer?.observe(element);
  size?.observe(element);
  resize();
  // Strict Mode immediately tears down its development probe. Leave the
  // GPU work to the surviving mount, before the first animation frame.
  queueMicrotask(() => {
    if (!listen.signal.aborted) view?.warm(props);
  });
  return {
    sync(next: GolferStageProps) {
      if (next.time !== undefined && next.time !== props.time) {
        if (Math.abs(next.time - t) > 0.00001) replay = false;
        fade(1);
        setTime(next.time, false);
      }
      if (next.time === undefined && props.time !== undefined) {
        elapsed = 0;
        last = undefined;
        paused = replay = false;
        setTime(media?.matches ? hero : 0, false);
      }
      if (next.choreographed && !props.choreographed) view?.warm(next);
      props = next;
      if (!props.interactive) yaw = pitch = 0;
      request();
    },
    dispose() {
      listen.abort();
      sound.dispose();
      cancelAnimationFrame(frame);
      observer?.disconnect();
      size?.disconnect();
      view?.dispose();
    },
  };
}

export default function GolferStage(props: GolferStageProps) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<ReturnType<typeof connect>>(undefined);
  useEffect(() => {
    const mounted = connect(stage.current!, canvas.current!, props);
    control.current = mounted;
    return () => mounted.dispose();
  }, []);
  useEffect(() => control.current?.sync(props), [props]);
  return (
    <div
      ref={stage}
      className={['golfer-stage', props.className].filter(Boolean).join(' ')}
      data-orbit={props.interactive || undefined}
      role="button"
      tabIndex={0}
      aria-label="Replay golf swing"
      aria-description="Use the arrow keys to step through the swing."
    >
      <canvas aria-hidden="true" ref={canvas} />
    </div>
  );
}
