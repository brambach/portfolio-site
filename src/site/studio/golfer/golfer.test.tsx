import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Line, Mesh, PerspectiveCamera, Vector3, type Scene, type DirectionalLight, type ShaderMaterial } from 'three';
import { daylight } from './daylight';
import { impact, motion, sample } from '../../tahoe/swing/pose';
import GolferStage from './GolferStage';
import { poseSampler } from './skeleton';
import { clubFrame } from './body';
import { ballPosition, strike } from './effects';

const gpu = vi.hoisted(() => ({
  render: vi.fn(),
  compile: vi.fn(),
  setScissorTest: vi.fn(),
  clear: vi.fn(),
  dispose: vi.fn(),
  setPixelRatio: vi.fn(),
  setClearColor: vi.fn(),
}));

// Keep Three's real meshes, math and scene graph in the jsdom tests.
vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>();
  return {
    ...three,
    WebGLRenderer: class {
      shadowMap = {};
      render = gpu.render;
      compile = gpu.compile;
      setScissor() {}
      setScissorTest = gpu.setScissorTest;
      clear = gpu.clear;
      dispose = gpu.dispose;
      setPixelRatio = gpu.setPixelRatio;
      setClearColor = gpu.setClearColor;
      setSize() {}
    },
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function enableStage(reduced = false) {
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.stubGlobal('devicePixelRatio', 3);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(640);
  const query = window.matchMedia('test');
  vi.spyOn(window, 'matchMedia').mockReturnValue({ ...query, matches: reduced });
  let next: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    next = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    next = undefined;
  });
  return (now: number) => {
    const fn = next;
    next = undefined;
    fn?.(now);
    return Boolean(next);
  };
}

function glassStrength(scene: Scene) {
  let strength: number | undefined;
  scene.traverse((object) => {
    if (object instanceof Mesh && object.material.name === 'Frosted shell') {
      strength = object.material.uniforms.strength.value;
    }
  });
  return strength;
}

describe('GolferStage', () => {
  it('warms the transparent materials and impact effects once without reporting a phantom strike', async () => {
    const tick = enableStage();
    const report = vi.fn();
    const passes: number[] = [];
    function inspect(scene: Scene) {
      passes.push(glassStrength(scene)!);
      if (passes.length === 2) {
        expect(scene.getObjectByName('Chronophotography')!.visible).toBe(true);
        expect(scene.getObjectByName('Pelvis')!.parent!.visible).toBe(true);
        expect(scene.getObjectByName('Impact wave')!.visible).toBe(true);
        expect(scene.getObjectByName('Swing plane')!.visible).toBe(true);
      }
    }
    gpu.compile.mockImplementationOnce(inspect).mockImplementationOnce(inspect);
    const { rerender } = render(<GolferStage time={0} choreographed onBallFrame={report} />);
    await Promise.resolve();
    expect(passes).toEqual([0, 0.88]);
    expect(gpu.setScissorTest.mock.calls).toEqual([[true], [false]]);
    expect(gpu.clear).toHaveBeenCalledOnce();
    expect(report).not.toHaveBeenCalled();
    tick(0);
    const scene = gpu.render.mock.lastCall[0];
    expect(glassStrength(scene)).toBe(0);
    expect(scene.getObjectByName('Impact wave').visible).toBe(false);
    expect(scene.getObjectByName('Chronophotography').visible).toBe(false);
    expect(report).toHaveBeenCalledOnce();
    rerender(<GolferStage time={impact} choreographed onBallFrame={report} />);
    tick(16);
    expect(gpu.compile).toHaveBeenCalledTimes(2);
  });

  it('reuses one pose buffer and tracks the capture in both directions', () => {
    const capture = poseSampler();
    const first = capture(0);
    for (const time of [0.24, 0.5231, impact, 0.888, 1, 0.71, 0.031, 0]) {
      const pose = capture(time);
      expect(pose).toBe(first);
      const expected = motion(sample(time));
      const close = (actual: number[], target: number[]) => {
        for (let i = 0; i < 3; i++) expect(actual[i]).toBeCloseTo(target[i], 9);
      };
      close(pose.tip, expected.tip);
      close(pose.grip, expected.grip);
      close(pose.head, expected.head);
      close(pose.arms[0].hand, expected.arms[0].hand);
      close(pose.legs[1].knee, expected.legs[1].knee);
    }
  });

  it('hands off the projected ball and tracer at displayed contact, including reverse scrubs', () => {
    const tick = enableStage();
    const report = vi.fn();
    const start = impact - 0.03;
    const end = impact + 0.04;
    const { rerender } = render(<GolferStage time={start} choreographed onBallFrame={report} />);
    tick(0);
    const [scene, camera] = gpu.render.mock.lastCall;
    const ball = scene.getObjectByName('Ball');
    const tracer = scene.getObjectByName('Ball tracer');
    expect(ball.visible).toBe(true);
    expect(report).toHaveBeenCalledOnce();
    rerender(<GolferStage time={end} choreographed onBallFrame={report} />);
    for (let i = 1; i <= 40; i++) {
      const pending = tick(i * 50);
      const [t, u, v] = report.mock.lastCall;
      const projected = ballPosition(t).project(camera);
      expect(u).toBeCloseTo((projected.x + 1) / 2, 8);
      expect(v).toBeCloseTo((1 - projected.y) / 2, 8);
      expect(ball.visible).toBe(t < impact);
      expect(tracer.visible).toBe(false);
      if (!pending) break;
    }
    expect(report.mock.calls[1][0]).toBeLessThan(impact);
    expect(report.mock.lastCall[0]).toBe(end);
    expect(ball.visible).toBe(false);
    rerender(<GolferStage time={end} choreographed />);
    tick(2050);
    expect(ball.visible).toBe(true);
    expect(tracer.visible).toBe(true);
    rerender(<GolferStage time={start} choreographed onBallFrame={report} />);
    for (let i = 1; i <= 40 && tick(2050 + i * 50); i++) {
      expect(ball.visible).toBe(report.mock.lastCall[0] < impact);
    }
    expect(ball.visible).toBe(true);
    expect(tracer.visible).toBe(false);
  });

  it('orbits through contact on a damped clock and resolves to the sunlit finish', () => {
    const tick = enableStage();
    const change = vi.fn();
    const stage = (time: number) => <GolferStage choreographed interactive time={time} sun={0.54} onTimeChange={change} />;
    const { rerender, unmount } = render(stage(0));
    expect(tick(0)).toBe(false);
    const [scene, lens] = gpu.render.mock.lastCall as [Scene, PerspectiveCamera];
    expect(lens).toBeInstanceOf(PerspectiveCamera);
    const yaw = () => Math.atan2(lens.position.x, lens.position.z);
    const rig = scene.getObjectByProperty('isInstancedMesh', true)!.parent!;
    const echoes = scene.getObjectByName('Chronophotography')!;
    const wave = scene.getObjectByName('Impact wave') as Mesh;
    const releaseWave = vi.spyOn(wave.geometry, 'dispose');
    expect(yaw()).toBeCloseTo(-0.32);
    expect(lens.fov).toBe(34);
    expect(glassStrength(scene)).toBe(0);
    expect(rig.visible).toBe(false);
    expect(echoes.visible).toBe(false);
    expect(wave.visible).toBe(false);
    let now = 0;
    function settle() {
      for (let i = 0; i < 50; i++) if (!tick(now += 50)) return;
      throw new Error('The swing kept requesting frames after the camera settled.');
    }
    rerender(stage(0.52));
    expect(tick(now += 16)).toBe(true);
    expect(yaw()).toBeCloseTo(-0.32);
    settle();
    expect(yaw() + 0.32).toBeCloseTo(0.35, 1);
    rerender(stage(impact));
    settle();
    expect(yaw() + 0.32).toBeCloseTo(0.98, 1);
    expect(lens.fov).toBeCloseTo(29, 1);
    expect(glassStrength(scene)).toBeCloseTo(0.88);
    expect(lens.position.distanceTo(new Vector3(0, 895, 0)) / 5600).toBeCloseTo(0.85);
    expect(rig.visible).toBe(true);
    expect(scene.getObjectByName('Swing plane')!.visible).toBe(true);
    expect(echoes.visible).toBe(true);
    expect(echoes.children).toHaveLength(4);
    expect(wave.visible).toBe(true);
    expect(scene.getObjectByName('Ball')!.position).toEqual(strike);
    for (const name of ['Pelvis', 'Shoulders']) {
      expect((scene.getObjectByName(name)!.children[2] as Mesh).geometry.drawRange.count).toBeGreaterThan(0);
    }
    rerender(stage(1));
    expect(tick(now += 16)).toBe(true);
    expect(yaw() + 0.32).toBeGreaterThan(0.95);
    settle();
    expect(yaw() + 0.32).toBeCloseTo(0.18);
    expect(glassStrength(scene)).toBe(0);
    expect(lens.fov).toBe(34);
    expect(rig.visible).toBe(false);
    expect(wave.visible).toBe(false);
    expect(echoes.visible).toBe(false);
    expect(change).not.toHaveBeenCalled();
    unmount();
    expect(releaseWave).toHaveBeenCalledOnce();
  });

  it('adds manual rotation and full X-ray to the lens, then restores studio mode on the same take', () => {
    const tick = enableStage();
    const { rerender } = render(<GolferStage time={impact} interactive choreographed={false} />);
    expect(tick(0)).toBe(false);
    const [scene, ortho] = gpu.render.mock.lastCall;
    expect(ortho.isOrthographicCamera).toBe(true);
    expect(gpu.compile).not.toHaveBeenCalled();
    expect(glassStrength(scene)).toBe(0);
    expect(ortho.zoom).toBe(1);
    expect(Math.atan2(ortho.position.x, ortho.position.z)).toBeCloseTo(-0.32);
    const rig = scene.getObjectByProperty('isInstancedMesh', true).parent;
    expect(rig.visible).toBe(false);
    expect(scene.getObjectByName('Impact wave').visible).toBe(false);
    rerender(<GolferStage time={impact} interactive choreographed />);
    expect(tick(10)).toBe(false);
    const lens = gpu.render.mock.lastCall[1];
    const angle = () => Math.atan2(lens.position.x, lens.position.z);
    const start = angle();
    const stage = screen.getByRole('button');
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 200, clientY: 100 });
    tick(20);
    expect(glassStrength(scene)).toBe(1);
    tick(520);
    expect(angle()).toBeCloseTo(start - 0.9);
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 100, clientY: 100 });
    tick(1020);
    fireEvent.pointerUp(stage, { pointerId: 1 });
    tick(1520);
    tick(1620);
    expect(angle()).toBeCloseTo(start);
    expect(glassStrength(scene)).toBeCloseTo(0.88);
    rerender(<GolferStage time={impact} interactive />);
    tick(1900);
    expect(gpu.render.mock.lastCall[1]).toBe(ortho);
    expect(rig.visible).toBe(false);
  });

  it('holds the reduced-motion lens still until a manual drag', () => {
    const tick = enableStage(true);
    const { rerender } = render(<GolferStage choreographed interactive time={0} />);
    expect(tick(0)).toBe(false);
    const [scene, camera] = gpu.render.mock.lastCall;
    const initial = camera.position.clone();
    rerender(<GolferStage choreographed interactive time={impact} />);
    expect(tick(10)).toBe(false);
    const rig = scene.getObjectByProperty('isInstancedMesh', true).parent;
    expect(camera.position).toEqual(initial);
    expect(rig.visible).toBe(false);
    expect(scene.getObjectByName('Chronophotography').visible).toBe(false);
    expect(scene.getObjectByName('Impact wave').visible).toBe(false);
    const stage = screen.getByRole('button');
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 260, clientY: 120 });
    expect(tick(20)).toBe(false);
    expect(camera.position).not.toEqual(initial);
    expect(rig.visible).toBe(true);
  });

  it('keeps replay accessible without a visible slider or WebGL', () => {
    const change = vi.fn();
    const { rerender } = render(<GolferStage time={impact} className="hero" onTimeChange={change} />);
    const stage = screen.getByRole('button', { name: 'Replay golf swing' });
    expect(stage).toHaveClass('hero');
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    expect(change).toHaveBeenLastCalledWith(impact + 1 / 120);
    rerender(<GolferStage time={0} onTimeChange={change} />);
    fireEvent.keyDown(stage, { key: 'ArrowLeft' });
    expect(change).toHaveBeenLastCalledWith(0);
    fireEvent.keyDown(stage, { key: 'End' });
    expect(change).toHaveBeenLastCalledWith(1);
    fireEvent.click(stage);
    expect(change).toHaveBeenLastCalledWith(0);
    expect(gpu.render).not.toHaveBeenCalled();
  });

  it('reserves horizontal wheel input for a focused stage', () => {
    const change = vi.fn();
    render(<GolferStage time={0.5} onTimeChange={change} />);
    const stage = screen.getByRole('button');
    fireEvent.wheel(stage, { deltaX: 10 });
    stage.focus();
    fireEvent.wheel(stage, { deltaY: 100 });
    expect(change).not.toHaveBeenCalled();
    fireEvent.wheel(stage, { deltaX: 50 });
    expect(change).toHaveBeenCalledWith(0.5 + 50 * 0.0014);
  });

  it('starts on the tee and launches along the club face at the captured impact', () => {
    const pose = motion(sample(impact));
    const { face, toe, y } = clubFrame(pose);
    expect(strike.toArray()).toEqual(pose.tip.map((a, i) => a - y[i] * 46 + toe[i] * 24));
    expect(ballPosition(0)).toEqual(strike);
    expect(ballPosition(impact)).toEqual(strike);
    const flight = ballPosition(impact + 0.01).sub(strike);
    expect(flight.y).toBeGreaterThan(0);
    expect(Math.sign(flight.x)).toEqual(Math.sign(face[0]));
  });

  it('starts a transparent 4.2 second loop with address and finish holds, then fades into the reset', () => {
    const tick = enableStage();
    const change = vi.fn();
    const { container, unmount } = render(<GolferStage onTimeChange={change} />);
    expect(tick(0)).toBe(true);
    expect(gpu.setClearColor).toHaveBeenCalledWith(0, 0);
    expect(gpu.setPixelRatio).toHaveBeenCalledWith(2);
    const scene: Scene = gpu.render.mock.calls[0][0];
    const canvas = container.querySelector('canvas')!;
    const ball = scene.getObjectByName('Ball')!;
    expect(ball.position).toEqual(strike);
    const catcher = scene.getObjectByName('Desk shadow') as Mesh;
    expect(catcher.receiveShadow).toBe(true);
    expect(catcher.material).toMatchObject({ type: 'ShadowMaterial', opacity: 0.24 });
    tick(200);
    expect(gpu.render).toHaveBeenCalledTimes(1);
    tick(2420);
    expect(ball.position.x).toBeCloseTo(strike.x);
    tick(2550);
    expect(ball.position.x).toBeGreaterThan(strike.x);
    tick(3600);
    const finish = ball.position.clone();
    tick(3850);
    expect(ball.position).toEqual(finish);
    tick(4060);
    expect(Number(canvas.style.opacity)).toBeCloseTo(0);
    tick(4200);
    expect(Number(canvas.style.opacity)).toBeCloseTo(1);
    expect(ball.position).toEqual(strike);
    expect(change).not.toHaveBeenCalled();
    expect(tick(6750)).toBe(true);
    expect(ball.position.x).toBeGreaterThan(strike.x);
    unmount();
    expect(tick(7100)).toBe(false);
  });

  it('renders finite skin geometry and releases GPU resources after a single-click replay', () => {
    const tick = enableStage();
    const change = vi.fn();
    const { unmount } = render(<GolferStage time={0.4} onTimeChange={change} />);
    expect(tick(10)).toBe(false);
    const scene: Scene = gpu.render.mock.calls[0][0];
    const mesh = scene.getObjectByProperty('type', 'Mesh') as Mesh;
    const dispose = vi.spyOn(mesh.geometry, 'dispose');
    fireEvent.click(screen.getByRole('button'));
    expect(change).toHaveBeenCalledWith(0);
    tick(20);
    tick(1700);
    expect(change.mock.lastCall?.[0]).toBeCloseTo(0.36);
    tick(2440);
    expect(change.mock.lastCall?.[0]).toBeCloseTo(impact);
    expect(tick(4220)).toBe(false);
    expect(change.mock.lastCall?.[0]).toBe(1);
    scene.traverse((obj) => {
      if (obj instanceof Mesh) {
        expect(obj.geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true);
      }
    });
    unmount();
    expect(dispose).toHaveBeenCalledOnce();
    expect(gpu.dispose).toHaveBeenCalledOnce();
  });

  it('damps an orbit into the tracking view without scrubbing time', () => {
    const tick = enableStage();
    const change = vi.fn();
    render(<GolferStage interactive time={impact} onTimeChange={change} />);
    tick(10);
    const stage = screen.getByRole('button');
    const scene: Scene = gpu.render.mock.calls[0][0];
    const rig = scene.getObjectByProperty('isInstancedMesh', true)!.parent!;
    expect(rig.visible).toBe(false);
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 320, clientY: 110 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    fireEvent.click(stage);
    for (let i = 1; i <= 12; i++) tick(100 * i);
    expect(rig.visible).toBe(true);
    expect(scene.getObjectByName('Swing plane')!.visible).toBe(true);
    for (const name of ['Pelvis', 'Shoulders']) {
      const sweep = scene.getObjectByName(name)!.children[2] as Mesh;
      expect(sweep.geometry.drawRange.count).toBeGreaterThan(0);
    }
    expect(change).not.toHaveBeenCalled();
    expect(tick(1400)).toBe(false);
  });

  it('keeps the inspection filament and narrow velocity ribbon on the same strike point', () => {
    const tick = enableStage();
    render(<GolferStage time={impact} interactive sun={1} />);
    tick(0);
    const scene: Scene = gpu.render.mock.calls[0][0];
    const filament = scene.getObjectByName('Swing plane') as Line;
    expect(filament).toBeInstanceOf(Line);
    expect(filament.visible).toBe(false);
    const arc = filament.geometry.getAttribute('position');
    const color = filament.geometry.getAttribute('color');
    expect(color.getW(0)).toBe(0);
    expect(color.getW(color.count - 1)).toBe(0);
    const point = new Vector3();
    let nearest = Infinity;
    for (let i = 0; i < arc.count; i++) {
      nearest = Math.min(nearest, point.fromBufferAttribute(arc, i).distanceTo(strike));
    }
    expect(nearest).toBeLessThan(0.001);
    const ribbon = scene.getObjectByName('Velocity ribbon') as Mesh;
    const positions = ribbon.geometry.getAttribute('position');
    expect(point.fromBufferAttribute(positions, positions.count - 2).distanceTo(strike)).toBeLessThan(0.001);
    const edge = new Vector3();
    let width = 0;
    for (let i = 0; i < positions.count; i += 3) {
      const next = point.fromBufferAttribute(positions, i).distanceTo(edge.fromBufferAttribute(positions, i + 2));
      expect(next).toBeGreaterThanOrEqual(width);
      width = next;
    }
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThanOrEqual(20.001);
  });

  it('uses the desk shadow direction even when changing the sun on a paused take', () => {
    const tick = enableStage();
    const { rerender } = render(<GolferStage time={impact} />);
    tick(0);
    const scene: Scene = gpu.render.mock.calls[0][0];
    const sun = scene.getObjectByName('Tahoe sun') as DirectionalLight;
    expect(sun.color.getHex()).toBe(0xfff2d6);
    const camera = gpu.render.mock.calls[0][1];
    camera.updateMatrixWorld();
    const start = new Vector3().project(camera);
    for (const t of [0, 0.38, 0.72, 1]) {
      rerender(<GolferStage time={impact} sun={t} />);
      tick(100 + t * 500);
      const { dx, dy } = daylight(t);
      const shadow = sun.position.clone().multiplyScalar(-1 / sun.position.y);
      shadow.y = 0;
      shadow.project(camera).sub(start);
      expect(shadow.x * 800).toBeCloseTo((dx * 0.009 * 640) / 1480, 6);
      expect(shadow.y * 640).toBeCloseTo((-dy * 0.009 * 640) / 1480, 6);
      if (t === 0.72) expect(sun.color.getHex()).toBe(0xffb067);
    }
    expect(sun.color.getHex()).toBe(0x9dc2e8);
    expect(scene.getObjectByName('Ball')!.position).toEqual(strike);
  });

  it('reuses four amber exposures and follows the previous CMU club markers', () => {
    const tick = enableStage();
    const { rerender } = render(<GolferStage time={0.3} />);
    tick(0);
    const scene: Scene = gpu.render.mock.calls[0][0];
    const group = scene.getObjectByName('Chronophotography')!;
    expect(group.visible).toBe(false);
    const snapshots = group.children as Mesh[];
    expect(snapshots).toHaveLength(4);
    const geometry = snapshots[0].geometry;
    const materials = snapshots.map((m) => m.material as ShaderMaterial);
    for (const t of [0.5, impact, 0.76]) {
      rerender(<GolferStage time={t} />);
      tick(100 + t * 500);
      expect(group.visible).toBe(true);
      snapshots.forEach((mesh, i) => {
        expect(mesh.geometry).toBe(geometry);
        expect(mesh.material).toBe(materials[i]);
        const uniforms = materials[i].uniforms;
        const tip = motion(sample(t - (i + 1) * 0.025)).tip;
        expect(uniforms.frames.value[16].elements.slice(12, 15)).toEqual(tip);
        if (i) expect(uniforms.strength.value).toBeLessThan(materials[i - 1].uniforms.strength.value);
      });
    }
    rerender(<GolferStage time={1} />);
    tick(700);
    expect(group.visible).toBe(false);
  });

  it('defers to the host at forward contact and never arms its own audio on replay', () => {
    const tick = enableStage();
    const onImpact = vi.fn(), open = vi.fn();
    vi.stubGlobal('AudioContext',class { constructor() { open(); } });
    const stage = (time:number) => <GolferStage interactive time={time} onImpact={onImpact} />;
    const { rerender } = render(stage(impact-.01));
    tick(0);
    rerender(stage(impact));
    tick(16);
    expect(onImpact).toHaveBeenCalledOnce();
    rerender(stage(impact+.02));
    tick(32);
    rerender(stage(impact-.02));
    tick(48);
    expect(onImpact).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button'));
    tick(64);
    tick(2485);
    expect(onImpact).toHaveBeenCalledTimes(2);
    expect(open).not.toHaveBeenCalled();
  });

  it('only sounds one quiet strike per focused gesture and closes audio on unmount', () => {
    const tick = enableStage();
    const open = vi.fn(),
      start = vi.fn(),
      close = vi.fn(async () => {});
    const gain = { value: 0 };
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          open();
        }
        state = 'running';
        sampleRate = 44100;
        createBuffer() {
          return { getChannelData: () => new Float32Array(3400) };
        }
        createBufferSource() {
          return { start, connect: vi.fn() };
        }
        createGain() {
          return { gain, connect: vi.fn() };
        }
        close = close;
      },
    );
    const { unmount } = render(<GolferStage interactive />);
    const target = screen.getByRole('button');
    tick(0);
    tick(2440);
    expect(open).not.toHaveBeenCalled();
    target.focus();
    fireEvent.click(target);
    expect(open).toHaveBeenCalledOnce();
    tick(3000);
    tick(5419);
    expect(start).not.toHaveBeenCalled();
    tick(5421);
    expect(start).toHaveBeenCalledOnce();
    expect(gain.value).toBe(0.04);
    tick(7500);
    tick(9700);
    expect(start).toHaveBeenCalledOnce();
    fireEvent.click(target);
    target.blur();
    tick(10000);
    tick(12421);
    expect(start).toHaveBeenCalledOnce();
    unmount();
    expect(close).toHaveBeenCalledOnce();
  });

  it('keeps manual scrubbing available with reduced motion and no continuous loop', () => {
    const tick = enableStage(true);
    const change = vi.fn();
    render(<GolferStage onTimeChange={change} />);
    const stage = screen.getByRole('button');
    stage.focus();
    fireEvent.pointerEnter(stage);
    expect(tick(10)).toBe(false);
    const scene: Scene = gpu.render.mock.calls[0][0];
    expect(scene.getObjectByName('Ball')?.position).toEqual(ballPosition(0.68));
    fireEvent.keyDown(stage, { key: 'Home' });
    expect(tick(20)).toBe(false);
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 30, clientY: 50, button: 0 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 430, clientY: 50 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith(0.5);
    expect(tick(30)).toBe(false);
  });
});
