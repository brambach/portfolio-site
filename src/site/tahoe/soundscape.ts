import { onSound, soundOn } from '../avenue/tick';
import { onImpulse } from './lake/impulse';

type Cue = 'strike' | 'paper' | 'splash';

function instrument(context: AudioContext) {
  const rate = context.sampleRate;
  const noise = context.createBuffer(1,Math.ceil(.48*rate),rate);
  const samples = noise.getChannelData(0);
  for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
  const last = {strike:-1,paper:-1,splash:-1};

  function envelope(t:number, peak:number, duration:number, attack:number) {
    const level = context.createGain();
    level.gain.setValueAtTime(0,t);
    level.gain.linearRampToValueAtTime(peak,t+attack);
    level.gain.exponentialRampToValueAtTime(.00001,t+duration);
    level.connect(context.destination);
    return level;
  }

  function tone(t:number, from:number, to:number, peak:number, duration:number) {
    const mode = context.createOscillator();
    mode.frequency.setValueAtTime(from,t);
    mode.frequency.exponentialRampToValueAtTime(to,t+duration*.56);
    mode.connect(envelope(t,peak,duration,.0014));
    mode.start(t);
    mode.stop(t+duration);
  }

  function air(t:number, hz:number, q:number, peak:number, duration:number, attack=.001) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz;
    band.Q.value = q;
    source.connect(band).connect(envelope(t,peak,duration,attack));
    source.start(t,Math.random()*.035,duration);
  }

  function play(cue:Cue) {
    if (!soundOn() || document.hidden || context.state !== 'running') return;
    const t = context.currentTime+.002;
    if (t-last[cue] < .14) return;
    last[cue] = t;
    if (cue === 'strike') {
      // Short compression under two inharmonic modes of the driver face.
      air(t,4600,.86,.17,.042);
      tone(t,314,104,.12,.11);
      tone(t,2750,2630,.044,.19);
      tone(t,4110,4070,.019,.106);
    } else if (cue === 'paper') {
      air(t,1920,1.3,.057,.033);
      air(t+.007,740,1.05,.035,.042);
    } else {
      // The collapsing cavity rises in pitch just ahead of the spray.
      tone(t,120,72,.083,.21);
      tone(t+.014,320,1030,.062,.27);
      air(t+.012,1160,.76,.121,.42,.014);
      air(t+.044,4500,1.05,.052,.36,.029);
    }
  }
  return {context,play};
}

let audio: ReturnType<typeof instrument> | undefined;
// A direct Contact link can land on the last frame without a flight.
let airborne = false;
export function trackFlight(progress:number) {
  airborne = !!audio && soundOn() && progress > 0 && progress < 1;
}
export const strike = () => audio?.play('strike');
export const settlePrint = () => audio?.play('paper');

export function mountSoundscape() {
  function silence() {
    const ctx = audio?.context;
    audio = undefined;
    airborne = false;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
  }
  function unlock() {
    if (!soundOn() || !window.AudioContext) return;
    try {
      audio ??= instrument(new AudioContext({latencyHint:'interactive'}));
      const {context} = audio;
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      // The forest recording can still play if Web Audio is unavailable.
      silence();
    }
  }
  const unsubscribe = onSound(enabled => enabled ? unlock() : silence());
  const detach = onImpulse(true,() => {
    if (airborne) audio?.play('splash');
    airborne = false;
  });
  // A remembered preference still needs a gesture in a fresh tab.
  document.addEventListener('pointerdown',unlock);
  document.addEventListener('keydown',unlock);
  return () => {
    unsubscribe();
    detach();
    document.removeEventListener('pointerdown',unlock);
    document.removeEventListener('keydown',unlock);
    silence();
  };
}
