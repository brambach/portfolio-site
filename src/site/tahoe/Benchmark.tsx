import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { clamp, reduced } from '../avenue/feel';
import { sendShoreRipple } from './lake/impulse';
import { strike } from './soundscape';
import { impact, phase } from './swing/pose';
import Readout, { type Reader } from './swing/Readout';
import Study from './swing/Study';
import Timeline from './swing/Timeline';
import './swing/study.css';

const GolferStage = lazy(() => import('../studio/golfer/GolferStage'));

type BenchmarkProps = {
  /** Compact single-viewport presentation inside the no-scroll Tahoe shore. */
  embedded?: boolean;
};

/** The day job, in a stage of its own. The swing plays once when opened, and after that it's yours: run along the
 *  timeline, turn the golfer round, or click to see it again. Impact ripples the lake beneath it. */
export default function Benchmark({ embedded = false }: BenchmarkProps) {
  const stage = useRef<HTMLElement>(null);
  const [time, seek] = useState(() => reduced() ? .4 : 0);
  const [webgl, setWebgl] = useState(typeof window !== 'undefined' && !!window.WebGL2RenderingContext);
  const [ready, setReady] = useState(embedded);
  const [orbit, rotate] = useState(0);
  const drag = useRef<{id:number; x:number; angle:number} | null>(null);
  const replay = useRef(0);

  const onImpact = useCallback(() => {
    strike();
    sendShoreRipple(0.62, 0.56, 0.78);
  }, []);

  const onTimeChange = useCallback((next:number) => {
    cancelAnimationFrame(replay.current);
    replay.current = 0;
    seek(next);
  }, []);

  const readout = useRef<Reader>(null), timeline = useRef<Reader>(null);
  const read = useCallback((t:number) => { readout.current?.read(t); timeline.current?.read(t); }, []);
  const previous = useRef(time);

  // The golfer says which pose it's showing. The drawn study shows the time it's given.
  useEffect(() => { if (!webgl) read(time); }, [read,time,webgl]);
  useEffect(() => {
    if (!webgl && previous.current < impact && time >= impact) onImpact();
    previous.current = time;
  }, [onImpact,time,webgl]);

  useEffect(() => {
    if (!webgl) return;
    const section = stage.current!;
    const fallback = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.golfer-stage')) setWebgl(false);
    };
    section.addEventListener('webglcontextcreationerror',fallback,true);
    section.addEventListener('webglcontextlost',fallback,true);
    if (embedded) {
      setReady(true);
      return () => {
        section.removeEventListener('webglcontextcreationerror',fallback,true);
        section.removeEventListener('webglcontextlost',fallback,true);
      };
    }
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
  }, [embedded, webgl]);

  // Once, in slow motion.
  const watch = useCallback(() => {
    cancelAnimationFrame(replay.current);
    let start: number;
    function step(now: number) {
      start ??= now;
      const t = clamp((now-start)/3200);
      seek(t);
      replay.current = t < 1 ? requestAnimationFrame(step) : 0;
    }
    replay.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const still = () => { if (preference?.matches) onTimeChange(.4); };
    preference?.addEventListener?.('change',still);
    if (embedded) {
      if (!reduced()) watch();
      return () => {
        cancelAnimationFrame(replay.current);
        preference?.removeEventListener?.('change',still);
      };
    }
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
  }, [embedded, onTimeChange, watch]);

  const card = <div className={`th-card${embedded ? ' is-embedded' : ''}`}>
    <div className="th-motion-words">
      <p className="th-folio-kicker">Founding Engineer · Irvine</p>
      <h2 id="th-motion"><a href="https://www.benchmarksports.com/" target="_blank" rel="noreferrer">Benchmark Motion</a></h2>
      <p>Our golf app lets you practice at home, track range sessions and get feedback on your swing.</p>
      <p className="th-motion-hint">Drag to orbit, scrub the curve, or click to replay.</p>
    </div>
    <Readout ref={readout} start={time} />
    <figure className="th-study">
      {webgl ? ready && <Suspense fallback={null}>
        <GolferStage time={time} interactive={true} sun={0.54} choreographed={true} onImpact={onImpact} onTimeChange={onTimeChange} onPose={read}/>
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
  </div>;

  return <section className={`th-motion${embedded ? ' is-embedded' : ''}`} id="motion" aria-labelledby="th-motion" ref={stage} tabIndex={-1}>
    {embedded ? card : <div className="th-wrap">{card}</div>}
  </section>;
}
