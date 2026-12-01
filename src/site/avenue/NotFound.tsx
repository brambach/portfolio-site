import { useEffect, useRef, useState } from 'react';
import { NAME } from '../cobalt/copy';
import { homeHref } from '../routes';
import { Arrow, Roll, TopBar, useAvenuePage } from './Chrome';
import Flap from './Flap';
import { mountGrid } from './grid';
import { testing } from './feel';
import './fonts';
import './avenue.css';
import './project.css';

/* An address that doesn't exist, in the avenue look: the street grid from the home, the number on the station board,
   and two ways back in. */

export default function NotFound() {
  useAvenuePage(`not found, ${NAME.toLowerCase()}`);
  const grid = useRef<HTMLDivElement>(null);
  const [go, setGo] = useState(false);
  const search = typeof location === 'undefined' ? '' : location.search;
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 250);
    const g = grid.current;
    if (!g || testing() || typeof ResizeObserver !== 'function') return () => clearTimeout(t);
    const drawn = mountGrid(g);
    return () => { clearTimeout(t); drawn.destroy(); };
  }, []);
  return <div className="av av-pg av-nf" data-tone="light">
    <TopBar />
    <main id="main" className="av-hero nf-hero">
      <div className="av-grid" aria-hidden="true"><div className="av-grid-move" ref={grid} /></div>
      <div className="av-wrap av-hero-in">
        <p className="av-hero-meta av-mono"><span>Not found</span></p>
        <p className="nf-num"><Flap value="404" go={go} /><span className="av-vh">404</span></p>
        <h1 className="nf-h">Nothing here.</h1>
        <p className="av-lead">This address doesn’t go anywhere. It might be an old link, or a typo.</p>
        <p className="nf-ways">
          <a href={homeHref(search)} className="pg-pill"><Arrow dir="w" /><Roll text="Back to the home page" /></a>
          <a href={homeHref(search, '#work')} className="pg-pill ghost"><Roll text="See the work" /><Arrow dir="e" /></a>
        </p>
      </div>
    </main>
  </div>;
}
