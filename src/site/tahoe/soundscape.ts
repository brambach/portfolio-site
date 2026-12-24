import { onSound, soundOn } from '../avenue/tick';

type Cue = 'strike' | 'splash';

function instrument(context: AudioContext) {
  const rate = context.sampleRate;
  const noise = context.createBuffer(1,Math.ceil(.48*rate),rate);
  const samples = noise.getChannelData(0);
  for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
  const last = {strike:-1,splash:-1};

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
    } else {
      // A pebble. The bubble it drags under rises in pitch as it closes.
      tone(t,132,84,.05,.16);
      tone(t+.014,360,1080,.042,.21);
      air(t+.012,1240,.8,.034,.22,.012);
    }
  }
  return {context,play};
}

let audio: ReturnType<typeof instrument> | undefined;
export const strike = () => audio?.play('strike');
export const splash = () => audio?.play('splash');

export function mountSoundscape() {
  function silence() {
    const ctx = audio?.context;
    audio = undefined;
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
  // A remembered preference still needs a gesture in a fresh tab.
  document.addEventListener('pointerdown',unlock);
  document.addEventListener('keydown',unlock);
  return () => {
    unsubscribe();
    document.removeEventListener('pointerdown',unlock);
    document.removeEventListener('keydown',unlock);
    silence();
  };
}
