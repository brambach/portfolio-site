import { useLayoutEffect, useRef } from 'react';
import { renderer } from './renderer';
import type { Swing } from './pose';

export default function Golfer({swing, angle}: {swing:Swing; angle:number}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = useRef<ReturnType<typeof renderer>>(undefined);
  useLayoutEffect(() => {
    if (!window.Path2D) return;
    draw.current ??= renderer(canvas.current!);
    draw.current?.(swing,angle);
  }, [swing,angle]);
  return <canvas ref={canvas} className="th-athlete" aria-hidden="true"/>;
}
