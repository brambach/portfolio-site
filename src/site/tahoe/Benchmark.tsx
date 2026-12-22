import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { clamp, nudge, onScroll, reduced } from '../avenue/feel';
import { strike } from './soundscape';
import { impact, phase } from './swing/pose';
import type { BallFrame } from './BallFlight';
import Readout, { type Reader } from './swing/Readout';
import Study from './swing/Study';
import './swing/study.css';

const GolferStage = lazy(() => import('../studio/golfer/GolferStage'));
export default function Benchmark({onBallFrame}:{onBallFrame?: BallFrame}) {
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
  const readout = useRef<Reader>(null);
  const read = useCallback((t:number) => readout.current?.read(t), []);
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

  // Ordinarily the visitor's scroll is the clock. A tap on the print or
  // a direct jump to this chapter runs the swing once in slow motion.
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
    const section = stage.current!;
    const panel = section.firstElementChild!;
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const link = document.querySelector<HTMLAnchorElement>('.th-now');
    let requested = location.hash === '#motion' && !reduced();
    let lastPosition = -1;
    function visit(e: MouseEvent) {
      if (!reduced() && !e.button && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        requested = true;
        nudge();
      }
    }
    function stop() {
      cancelAnimationFrame(replay.current);
      replay.current = 0;
    }
    function reset() {
      stop();
      requested = false;
      lastPosition = -1;
      if (reduced()) seek(.4);
      nudge();
    }
    preference?.addEventListener?.('change',reset);
    link?.addEventListener('click',visit);
    const unwatch = onScroll((scroll, vh) => {
      if (scroll === lastPosition && !requested) return;
      lastPosition = scroll;
      const { top, height, bottom } = section.getBoundingClientRect();
      if (bottom < 0 || top >= vh) {
        return () => {
          stop();
          if (top >= vh) rotate(0);
        };
      }
      if (reduced()) return;
      if (requested && top <= 65) {
        requested = false;
        return watch;
      }
      const run = height - panel.getBoundingClientRect().height;
      if (run < 2 || replay.current) return;
      const lead = vh*.21;
      const next = clamp((64+lead-top)/(run+lead));
      return () => seek(next);
    });
    return () => {
      stop();
      unwatch();
      preference?.removeEventListener?.('change',reset);
      link?.removeEventListener('click',visit);
    };
  }, [webgl]);

  return <section className="th-motion" id="motion" aria-labelledby="th-motion" ref={stage} tabIndex={-1}>
    <div className="th-motion-frame">
      <div className="th-motion-layout th-wrap">
        <div className="th-motion-words">
          <h2 id="th-motion"><a href="https://www.benchmarksports.com/" target="_blank" rel="noreferrer">Benchmark <em>Motion</em></a></h2>
          <p>Our golf app lets you practice at home, track range sessions and get feedback on your swing.</p>
        </div>
        <Readout ref={readout} start={time} />
        <figure className="th-study">
          {webgl ? ready && <Suspense fallback={null}>
            <GolferStage time={time} interactive={true} sun={0.54} choreographed={true} onBallFrame={onBallFrame} onImpact={strike} onTimeChange={onTimeChange} onPose={read}/>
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
      </div>
    </div>
  </section>;
}
