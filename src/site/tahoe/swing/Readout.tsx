import { useImperativeHandle, useRef, type Ref } from 'react';
import { phase } from './pose';
import { turn } from './turn';

export type Reader = { read: (t: number) => void };

const WHERE: Record<string, string> = {
  Address: 'At address', Backswing: 'Winding up', 'At the top': 'At the top', Downswing: 'Coming down',
  Impact: 'At impact', 'Follow-through': 'Following through', Finish: 'At the finish',
};
const say = (t: number) => {
  const { shoulders, hips } = turn(t);
  // The gap is between the numbers on the page, so they always add up.
  const s = Math.round(shoulders), h = Math.round(hips);
  const part = (n: number, name: string) => [`${Math.abs(n)}°`, n < 0 ? `${name} open` : name];
  return [...part(s, 'shoulders'), ...part(h, 'hips'), s === h ? `${WHERE[phase(t)]}, square` : `${WHERE[phase(t)]}, ${Math.abs(s - h)}° apart`];
};

/** What the capture says as it moves. Written straight to the page, once per frame the golfer is drawn. */
export default function Readout({ ref, start }: { ref: Ref<Reader>; start: number }) {
  const slots = useRef<(HTMLElement | null)[]>([]);
  useImperativeHandle(ref, () => ({
    read(t) {
      say(t).forEach((text, i) => {
        const el = slots.current[i];
        if (el && el.textContent !== text) el.textContent = text;
      });
    },
  }), []);
  const words = say(start);
  const slot = (i: number) => (el: HTMLElement | null) => { slots.current[i] = el; };
  return <div className="th-readout" aria-hidden="true">
    <p><b ref={slot(0)}>{words[0]}</b> <span ref={slot(1)}>{words[1]}</span></p>
    <p><b ref={slot(2)}>{words[2]}</b> <span ref={slot(3)}>{words[3]}</span></p>
    <p ref={slot(4)}>{words[4]}</p>
  </div>;
}
