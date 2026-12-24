import { useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
import { finePointer } from '../../avenue/feel';
import { impact, phase } from './pose';
import type { Reader } from './Readout';
import { turn } from './turn';

/* The whole swing on one line: how far the shoulders and the hips have turned, from address to finish, read off the
   capture (turn.ts). Wound up is above the line, opened up is below it. It's the control too. */

const W = 1000, H = 100, TOP = 90, LOW = -142;
const high = (degrees: number) => (TOP + 4 - degrees) / (TOP - LOW + 8) * H;
const curve = (part: 'shoulders' | 'hips') =>
  Array.from({ length: 121 }, (_, i) => `${i ? 'L' : 'M'}${(i / 120 * W).toFixed(1)} ${high(turn(i / 120)[part]).toFixed(1)}`).join('');
const lines = { shoulders: curve('shoulders'), hips: curve('hips') };
const MARKS = [[0, 'Address'], [.365, 'Top'], [impact, 'Impact'], [1, 'Finish']] as const;

export default function Timeline({ ref, time, seek }: { ref: Ref<Reader>; time: number; seek: (t: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    read(t) {
      const el = box.current;
      if (!el) return;
      const { shoulders, hips } = turn(t);
      el.style.setProperty('--at', t.toFixed(4));
      el.style.setProperty('--shoulders', (high(shoulders) / H).toFixed(4));
      el.style.setProperty('--hips', (high(hips) / H).toFixed(4));
    },
  }), []);
  const start = turn(time);
  return <div ref={box} className="th-timeline" style={{ '--at': time, '--shoulders': high(start.shoulders) / H, '--hips': high(start.hips) / H } as CSSProperties}>
    <div className="th-track" onPointerMove={e => {
      // A mouse only has to pass over it. A finger drags, on the range underneath.
      if (e.pointerType !== 'mouse' || !finePointer()) return;
      const { left, width } = e.currentTarget.getBoundingClientRect();
      seek(Math.min(1, Math.max(0, (e.clientX - left) / width)));
    }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="zero" d={`M0 ${high(0)}H${W}`} />
        {MARKS.slice(1, 3).map(([t]) => <path key={t} className="tick" d={`M${t * W} 0V${H}`} />)}
        <path className="hips" d={lines.hips} />
        <path className="shoulders" d={lines.shoulders} />
      </svg>
      <span className="th-head" aria-hidden="true"><i /><i /></span>
      <input type="range" min="0" max="1" step=".005" value={time} aria-label="Swing timeline" aria-valuetext={phase(time)}
        onChange={e => seek(Number(e.target.value))} />
    </div>
    <div className="th-marks" aria-hidden="true">{MARKS.map(([t, name]) => <span key={name} style={{ left: `${t * 100}%` }}>{name}</span>)}</div>
  </div>;
}
