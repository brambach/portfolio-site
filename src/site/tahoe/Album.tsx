import { useRef, useState, type CSSProperties } from 'react';
import { Arrow } from '../avenue/Chrome';
import { tick } from '../avenue/tick';
import { nn } from '../avenue/work';
import './album.css';

const prints = [
  { label: 'Dawn miles', note: 'the streak started as a bet with myself and became a family ritual.', file: 'meadow-trail', alt: 'A narrow trail through golden grass at daybreak' },
  { label: 'Clay tennis', note: 'clay courts when I can get them.', file: 'clay-court', alt: 'An empty clay court in the trees in late afternoon light' },
  { label: 'Coffee', note: 'coffee first.', file: 'desk-6pm', alt: 'Coffee and an open notebook on a desk in the evening sun' },
  { label: 'Snowboarding', note: 'winter, occasionally.', file: 'snowboard-dusk', alt: 'A snowboarder at dusk with the mountains falling away below' },
];

function Stamp({ index }: { index: number }) {
  return <span className="th-stamp" aria-hidden="true">
    <span style={{backgroundPosition:(index%2)*100+'% '+Math.floor(index/2)*100+'%'}} />
  </span>;
}

export default function Album() {
  const modal = useRef<HTMLDialogElement>(null);
  const [index, set] = useState(0);
  const [opened, setOpened] = useState(false);
  const print = prints[index];
  function turn(direction:number) {
    tick('detent');
    set(i => (i+direction+prints.length)%prints.length);
  }
  return <>
    <div className="th-stamps">
      {prints.map((s,i) => <button type="button" key={s.label} style={{'--tilt':[-6,4,-4,6][i]+'deg'} as CSSProperties}
        aria-haspopup="dialog" onClick={() => {
          tick('open');
          set(i);
          setOpened(true);
          modal.current?.showModal();
        }}>
        <Stamp index={i} />
        <span>{s.label}</span>
      </button>)}
    </div>
    <dialog ref={modal} aria-label="Off the clock" className="th-album"
      onClick={e => {if (e.target === e.currentTarget) modal.current?.close();}}
      onClose={() => {setOpened(false); tick('close');}}
      onKeyDown={e => {
        if (e.key === 'ArrowRight') turn(1);
        if (e.key === 'ArrowLeft') turn(-1);
      }}>
      <div className="th-album-in">
        <button className="th-album-x" type="button" aria-label="Close album" onClick={() => modal.current?.close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16"/></svg>
        </button>
        <div aria-live="polite">{opened &&
          <figure key={index}>
            <img src={`/images/${print.file}.jpg`} alt={print.alt} />
            <figcaption>{print.note}</figcaption>
            <Stamp index={index}/>
          </figure>}
        </div>
        <div className="th-album-nav">
          <button type="button" aria-label="Previous print" onClick={()=>turn(-1)}><Arrow dir="w"/></button>
          <span className="th-label">{nn(index)} / {nn(prints.length-1)}</span>
          <button type="button" aria-label="Next print" onClick={()=>turn(1)}><Arrow dir="e"/></button>
        </div>
      </div>
    </dialog>
  </>;
}
