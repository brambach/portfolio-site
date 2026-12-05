import { useEffect, useRef, useState } from 'react';
import { NAME } from '../cobalt/copy';
import { homeHref } from '../routes';
import { Arrow, Roll, TopBar, useAvenuePage } from './Chrome';
import Odo from './Odo';
import { LOOK } from '../look';
import MiniButterfly from '../world/MiniButterfly';
import DotDigits from '../world/DotDigits';
import { holidayNow } from '../world/holiday';
import Scene from '../world/Scene';
import { keptTint, wear } from '../world/tint';
import '../world/world.css';
import { mountGrid } from './grid';
import { testing } from './feel';
import './fonts';
import './avenue.css';
import './project.css';

/* An address that doesn't exist, in the avenue look: the street grid from the home, the number on the station board,
   and two ways back in. In the living world, the lake on a still night instead of the grid, and the number lit on dots. */

const WORLD = LOOK === 'world';
const Num = WORLD ? DotDigits : Odo;

export default function NotFound() {
  useAvenuePage(`not found, ${NAME.toLowerCase()}`);
  const grid = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (WORLD && root.current) wear(root.current, keptTint()); }, []);
  const [go, setGo] = useState(false);
  const search = typeof location === 'undefined' ? '' : location.search;
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 250);
    const g = grid.current;
    if (!g || testing() || typeof ResizeObserver !== 'function') return () => clearTimeout(t);
    const drawn = mountGrid(g);
    return () => { clearTimeout(t); drawn.destroy(); };
  }, []);
  return <div className={WORLD ? 'av av-pg av-nf wd' : 'av av-pg av-nf'} ref={root} data-tone="light">
    <TopBar />
    <main id="main" className="av-hero nf-hero">
      {WORLD
        ? <Scene className="wd-nf-scene" label="The willow and the lake at night, drawn in glowing dots, holding still." start={0.84} holiday={holidayNow()} pace={0} play />
        : <div className="av-grid" aria-hidden="true"><div className="av-grid-move" ref={grid} /></div>}
      <div className="av-wrap av-hero-in">
        <p className="av-hero-meta av-mono"><span>Not found</span></p>
        <p className="nf-num"><Num value="404" go={go} /><span className="av-vh">404</span></p>
        <h1 className="nf-h">Nothing here.{WORLD && <MiniButterfly className="nf-bf" />}</h1>
        <p className="av-lead">This address doesn’t go anywhere. It might be an old link, or a typo.</p>
        <p className="nf-ways">
          <a href={homeHref(search)} className="pg-pill"><Arrow dir="w" /><Roll text="Back to the home page" /></a>
          <a href={homeHref(search, '#work')} className="pg-pill ghost"><Roll text="See the work" /><Arrow dir="e" /></a>
        </p>
      </div>
    </main>
  </div>;
}
