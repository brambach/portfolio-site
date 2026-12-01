import { useEffect, useRef, useState } from 'react';
import { Arrow } from './Chrome';
import { AVENUE, FEATURED } from './copy';
import { finePointer, testing } from './feel';
import Pic from './Pic';
import { Motion } from './spring';
import { nn, workById } from './work';

/* The four big projects, listed up front the way a cover lists what's inside. Each line glides the page down to that
   project's spread.

   On a computer, a small window opens beside the list on hover with that project in it. The window follows the
   pointer from line to line on a spring and the pictures inside run the other way, like a strip through a gate, so
   going from the first line to the last passes the two between. It has its own room in the grid, so nothing moves
   when it opens, and it's only fetched the first time the pointer comes near. Where each project stands sits in a
   fixed slot in the corner and runs through it with the pictures. */

export default function Cover() {
  const list = FEATURED.map(id => workById(id)!);
  const ol = useRef<HTMLOListElement>(null), gate = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), tags = useRef<HTMLSpanElement>(null);
  const [warm, setWarm] = useState(false);
  const peek = useRef<{ go: (i: number) => void; off: () => void } | null>(null);

  useEffect(() => {
    const g = gate.current, s = strip.current, o = ol.current, t = tags.current;
    if (!g || !s || !o || !t || testing() || !finePointer()) return;
    let at = -1, timer = 0;
    const y = new Motion(0, 'snappy', v => { g.style.transform = `translate3d(0, ${v.toFixed(2)}px, 0)`; });
    // The pictures and the line in the corner run together, each through its own slot.
    const k = new Motion(0, 'snappy', v => {
      s.style.transform = `translate3d(0, ${(-v * 100).toFixed(3)}%, 0)`;
      t.style.transform = `translate3d(0, ${((-v * 100) / list.length).toFixed(3)}%, 0)`;
    });
    /** The window's top for line `i`: centered on the line. */
    const top = (i: number) => {
      const li = o.children[i] as HTMLElement | undefined;
      return li ? li.offsetTop - o.offsetTop + li.offsetHeight / 2 - g.offsetHeight / 2 : 0;
    };
    peek.current = {
      go(i) {
        clearTimeout(timer);
        if (i === at) return;
        const fresh = at < 0;
        at = i;
        o.dataset.at = String(i);
        // Coming in from outside, it opens where the pointer is; moving along, it travels.
        if (fresh) { y.jump(top(i)); k.jump(i); g.classList.add('on'); }
        else { y.to(top(i)); k.to(i); }
      },
      off() {
        clearTimeout(timer);
        timer = window.setTimeout(() => { at = -1; delete o.dataset.at; g.classList.remove('on'); }, 160);
      },
    };
    return () => { clearTimeout(timer); y.stop(); k.stop(); peek.current = null; };
  }, []);

  const near = () => { if (!warm && finePointer()) setWarm(true); };

  return <nav className="av-wrap av-cover" aria-label={AVENUE.work}>
    <div className="av-peek" aria-hidden="true">
      <div className="av-peek-gate" ref={gate}>
        <div className="av-peek-strip" ref={strip}>
          {list.map((w, i) => <div key={w.id} className="av-peek-pic" style={{ top: `${i * 100}%` }}>{warm && <Pic src={w.img} alt="" sizes="240px" decoding="async" />}</div>)}
        </div>
        <span className="av-peek-tag av-mono"><span className="av-peek-tags" ref={tags}>{list.map(w => <span key={w.id}>{w.status} · {w.year}</span>)}</span></span>
      </div>
    </div>
    <ol ref={ol} onPointerEnter={near} onPointerLeave={() => peek.current?.off()}>
      {list.map((w, i) => <li key={w.id} style={{ ['--i' as string]: i }}>
        <a href={`#work-${w.id}`} onPointerEnter={e => { if (e.pointerType === 'mouse') peek.current?.go(i); }} onFocus={() => { near(); peek.current?.go(i); }}
          onBlur={() => peek.current?.off()} onClick={() => peek.current?.off()}>
          <span className="n av-mono">{nn(i)}</span><span className="nm">{w.name}</span><span className="kd av-mono">{w.kind}</span><Arrow dir="s" />
        </a>
      </li>)}
    </ol>
  </nav>;
}
