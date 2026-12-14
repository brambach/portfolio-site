import { useEffect, useState } from 'react';
import { Arrow, useAvenuePage } from '../avenue/Chrome';
import { NAME } from '../avenue/copy';
import { useArrivals } from './motion';
import { Header, Footer } from './Shared';
import Hero, { atNight } from './Hero';
import Work from './Work';
import Chapter from './Chapter';
import Pastimes from './Pastimes';
import './home.css';

function About() {
  return <section id="about" aria-labelledby="th-about" className="th-about th-wrap" tabIndex={-1}>
    <Chapter about />
    <div className="th-bio" data-arrive="">
      <p>I like owning everything from the API to the <em>words on the buttons.</em></p>
      <p>I spent 18 months connecting HR and payroll systems. That work taught me to sweat the details people only notice when something breaks.</p>
      <p>Now I run Velenic, building custom AI teammates and connecting the tools small teams use every day.</p>
      <div className="th-bio-links">
        <a href="#contact">Get in touch <Arrow dir="s" /></a>
        <a href="#th-postcards">Off the clock <Arrow dir="s" /></a>
      </div>
    </div>
    <figure className="th-person" data-arrive="">
      <img src="/home/headshot.webp" alt="" width="480" height="480" loading="lazy" />
      <figcaption>{NAME}</figcaption>
    </figure>
    <Pastimes />
  </section>;
}

export default function Home() {
  const [night, setNight] = useState(atNight);
  useAvenuePage(NAME);
  useArrivals();
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    // Direct visits need a landing after React mounts. In-app navigation restores its own scroll.
    if (hash && typeof window.history.state?.y !== 'number') document.getElementById(hash)?.scrollIntoView();
  }, []);
  return <div className={'av th' + (night ? ' night' : '')}>
    <Header home />
    <main id="main" tabIndex={-1}>
      <Hero onNight={setNight} />
      <Work />
      <About />
    </main>
    <Footer />
  </div>;
}
