import type { CSSProperties } from 'react';
import { plate, prints, type Print as Id } from './press/press';
import { useSheet } from './press/useSheet';
import Slip, { Walk } from './press/Slips';
import './prints.css';

/** One finished print, with a small example of the project laid on it. It holds still until there's a pointer over it. */
export default function Print({ id }: { id: Id }) {
  const { art, canvas } = useSheet(id);
  const { ground, inks, type } = prints[id];
  return <div ref={art} className="th-art" data-scene={id} data-handover={id}
    style={{ '--ground': inks[ground], '--type': type } as CSSProperties}>
    <div className="th-plate"><img src={plate(id)} alt="" width="2304" height="1536" loading="lazy" decoding="async" draggable={false} /></div>
    <canvas ref={canvas} className="th-ink" aria-hidden="true" />
    {id === 'psyche' && <div className="th-plate"><Walk /></div>}
    <Slip id={id} />
  </div>;
}
