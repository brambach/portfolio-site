export const impulseEvent = 'tahoe-water-impulse';
export type Impulse = { u:number; v:number; strength:number; radius:number; night:boolean };

// Lake coordinates run from the far shore toward the lens, independently of the print's crop.
export function onImpulse(night: boolean, receive: (impulse: Impulse) => void) {
  function handle(event: Event) {
    const data = (event as CustomEvent<Impulse>).detail;
    if (data?.night === night && data.u >= 0 && data.u <= 1 && data.v >= 0 && data.v <= 1
      && data.radius > 0 && data.radius <= 1 && Math.abs(data.strength) <= 1) receive(data);
  }
  window.addEventListener(impulseEvent,handle);
  return () => window.removeEventListener(impulseEvent,handle);
}

/** Sends a single ripple into the live shore water at normalized lake coordinates (0..1). */
export function sendShoreRipple(u: number, v: number, strength = 0.55) {
  if (typeof window === 'undefined') return;
  const clampedU = Math.min(1, Math.max(0, u));
  const clampedV = Math.min(1, Math.max(0, v));
  const clampedS = Math.min(1, Math.max(0.05, strength));
  window.dispatchEvent(new CustomEvent<Impulse>(impulseEvent, {
    detail: { u: clampedU, v: clampedV, strength: clampedS, radius: 0.04, night: false },
  }));
}
