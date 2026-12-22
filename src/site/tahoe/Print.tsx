import type { CSSProperties, ReactNode } from 'react';
import { plate, prints, type Print as Id } from './press/press';
import { useSheet } from './press/useSheet';
import Slip, { Walk } from './press/Slips';
import './prints.css';

/** One sheet of the series: the printed scene with its lettering and slip, and the paper margin under it. */
export default function Print({ id, lettering, margin }: { id: Id; lettering: ReactNode; margin: ReactNode }) {
  const { art, canvas, act } = useSheet(id);
  const { ground, inks, type } = prints[id];
  return <div className="th-jacket">
    <div ref={art} className="th-art" data-scene={id} data-handover={id} data-act={act}
      style={{ '--ground': inks[ground], '--type': type } as CSSProperties}>
      <div className="th-plate"><img src={plate(id)} alt="" width="2304" height="1536" loading="lazy" decoding="async" draggable={false} /></div>
      <canvas ref={canvas} className="th-ink" aria-hidden="true" />
      {id === 'psyche' && <div className="th-plate"><Walk /></div>}
      {lettering}
      <Slip id={id} />
      <span className="th-shade" aria-hidden="true" />
    </div>
    <div className="th-margin">{margin}</div>
    <span className="th-bevel" aria-hidden="true" />
  </div>;
}
