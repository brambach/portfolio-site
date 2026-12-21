export const impulseEvent = 'tahoe-water-impulse';
export type Impulse = { u:number; v:number; strength:number; radius:number; night:boolean };

// Lake coordinates run from the far shore toward the lens, independently
// of the print's crop or the current focal length.
export const landing: Impulse = {u:.672,v:.115,strength:1,radius:.032,night:true};

export function splashBridge() {
  let previous: number | undefined;
  return (flight: number) => {
    const hit = flight >= 1 && previous !== undefined && previous < 1;
    previous = flight;
    if (hit) window.dispatchEvent(new CustomEvent(impulseEvent,{detail:landing}));
    return hit;
  };
}

export function onImpulse(night: boolean, receive: (impulse: Impulse) => void) {
  function handle(event: Event) {
    const data = (event as CustomEvent<Impulse>).detail;
    if (data?.night === night && data.u >= 0 && data.u <= 1 && data.v >= 0 && data.v <= 1
      && data.radius > 0 && data.radius <= 1 && Math.abs(data.strength) <= 1) receive(data);
  }
  window.addEventListener(impulseEvent,handle);
  return () => window.removeEventListener(impulseEvent,handle);
}
