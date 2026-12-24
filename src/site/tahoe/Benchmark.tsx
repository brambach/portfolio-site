import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { clamp, reduced } from '../avenue/feel';
import { strike } from './soundscape';
import { impact, phase } from './swing/pose';
import Readout, { type Reader } from './swing/Readout';
import Study from './swing/Study';
import Timeline from './swing/Timeline';
import './swing/study.css';

const GolferStage = lazy(() => import('../studio/golfer/GolferStage'));

const LAND = [['sky','range-sky',1600,900],['trees','range-trees',1920,739],['turf','range-turf',1920,703]] as const;
/** The far planes slide the other way as the camera goes round the golfer, the furthest by the most. In pixels. */
const TURN = [92, 58, 16];

/** The day job, out on the range. The swing plays once when you get to it, and after that it's yours: run along the
 *  timeline, turn the golfer round, or click to see it again. The land turns with the camera. */
export default function Benchmark() {
  const stage = useRef<HTMLElement>(null);
  const [time, seek] = useState(() => reduced() ? .4 : 0);
  const [webgl, setWebgl] = useState(typeof window !== 'undefined' && !!window.WebGL2RenderingContext);
  const [ready, setReady] = useState(false);
  const [orbit, rotate] = useState(0);
  const drag = useRef<{id:number; x:number; angle:number} | null>(null);
  const replay = useRef(0);
  const onTimeChange = useCallback((next:number) => {
    cancelAnimationFrame(replay.current);
    replay.current = 0;
    seek(next);
  }, []);
  const readout = useRef<Reader>(null), timeline = useRef<Reader>(null);
  const land = useRef<HTMLDivElement>(null);
  const read = useCallback((t:number, angle = 0) => {
    readout.current?.read(t);
    timeline.current?.read(t);
    const turn = Math.sin(angle);
    [...land.current?.children ?? []].forEach((plane, i) => {
      (plane as HTMLElement).style.transform = `translate3d(${(turn*TURN[i]).toFixed(1)}px,0,0)`;
    });
  }, []);
  const previous = useRef(time);
  // The golfer says which pose it's showing. The drawn study shows the time it's given.
  useEffect(() => { if (!webgl) read(time); }, [read,time,webgl]);
  useEffect(() => {
    if (!webgl && previous.current < impact && time >= impact) strike();
    previous.current = time;
  }, [time,webgl]);

  useEffect(() => {
    if (!webgl) return;
    const section = stage.current!;
    const fallback = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.golfer-stage')) setWebgl(false);
    };
    section.addEventListener('webglcontextcreationerror',fallback,true);
    section.addEventListener('webglcontextlost',fallback,true);
    // Warm the 3D stage before the visitor reaches the first frame.
    const observer = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setReady(true);
      observer.disconnect();
    }, { rootMargin: '100% 0px' });
    if (observer) observer.observe(section);
    else setReady(true);
    return () => {
      observer?.disconnect();
      section.removeEventListener('webglcontextcreationerror',fallback,true);
      section.removeEventListener('webglcontextlost',fallback,true);
    };
  }, [webgl]);

  // Once, in slow motion.
  function watch() {
    cancelAnimationFrame(replay.current);
    let start: number;
    function step(now: number) {
      start ??= now;
      const t = clamp((now-start)/3200);
      seek(t);
      replay.current = t < 1 ? requestAnimationFrame(step) : 0;
    }
    replay.current = requestAnimationFrame(step);
  }

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const still = () => { if (preference?.matches) onTimeChange(.4); };
    preference?.addEventListener?.('change',still);
    let seen: IntersectionObserver | undefined;
    if (window.IntersectionObserver && !reduced()) {
      seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        seen!.disconnect();
        if (!reduced()) watch();
      }, { threshold: .62 });
      seen.observe(stage.current!.querySelector('.th-study')!);
    }
    return () => {
      cancelAnimationFrame(replay.current);
      seen?.disconnect();
      preference?.removeEventListener?.('change',still);
    };
  }, [onTimeChange]);

  return <section className="th-motion th-pass" id="motion" aria-labelledby="th-motion" ref={stage} tabIndex={-1}>
    <div ref={land} className="th-range" aria-hidden="true">
      {LAND.map(([name, src, width, height]) => <img key={name} className={`th-plane ${name}`} alt="" loading="lazy" decoding="async" draggable={false}
        src={`/tahoe/planes/${src}.webp`} width={width} height={height} />)}
    </div>
    <div className="th-wrap">
      <div className="th-card">
        <div className="th-motion-words">
          <h2 id="th-motion" className="th-rise"><a href="https://www.benchmarksports.com/" target="_blank" rel="noreferrer">Benchmark Motion</a></h2>
          <p>Our golf app lets you practice at home, track range sessions and get feedback on your swing.</p>
        </div>
        <Readout ref={readout} start={time} />
        <figure className="th-study">
          {webgl ? ready && <Suspense fallback={null}>
            <GolferStage time={time} interactive={true} sun={0.54} choreographed={true} onImpact={strike} onTimeChange={onTimeChange} onPose={read}/>
          </Suspense> : <div className="th-inspect" role="slider" aria-label="Golf swing"
            aria-description="Left and right step through the swing. Up and down rotate the view. Enter replays it."
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(time*100)} aria-valuetext={phase(time)}
            tabIndex={0} onKeyDown={e => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                rotate(orbit+(e.key === 'ArrowUp' ? 1 : -1)*Math.PI/12);
                return;
              }
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                watch();
                return;
              }
              if (!['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return;
              e.preventDefault();
              cancelAnimationFrame(replay.current);
              replay.current = 0;
              const next = time+(e.key === 'ArrowRight' ? .01 : -.01);
              seek(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : clamp(next));
            }}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0) return;
              drag.current = {id:e.pointerId,x:e.clientX,angle:orbit};
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e => {
              const start = drag.current;
              if (start?.id !== e.pointerId) return;
              const dx = e.clientX-start.x;
              if (Math.abs(dx)<4 && !e.currentTarget.hasAttribute('data-inspect')) return;
              e.currentTarget.dataset.inspect = '';
              rotate(start.angle+dx*2*Math.PI/e.currentTarget.clientWidth);
            }}
            onPointerUp={e => {
              if (drag.current?.id === e.pointerId && !e.currentTarget.hasAttribute('data-inspect')) watch();
            }}
            onLostPointerCapture={e => {
              drag.current = null;
              delete e.currentTarget.dataset.inspect;
            }}>
            <Study time={time} orbit={orbit}/>
          </div>}
          <figcaption className="av-vh">An original 3D illustration using motion capture from the Carnegie Mellon Graphics Lab, golf study 64, funded by NSF EIA-0196217. At the top of this swing the shoulders have turned 90 degrees and the hips 49.</figcaption>
        </figure>
        <Timeline ref={timeline} time={time} seek={onTimeChange} />
      </div>
    </div>
  </section>;
}
