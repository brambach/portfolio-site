import { useEffect, useState } from 'react';
import { Arrow, useAvenuePage } from '../avenue/Chrome';
import { ABOUT, NAME } from '../avenue/copy';
import Tune from '../avenue/Tune';
import { Header, Footer } from './Shared';
import Hero, { atNight } from './Hero';
import Work from './Work';
import Album from './Album';
import './home.css';

function About() {
  return <section id="about" aria-labelledby="th-about" className="th-about th-wrap">
    <div className="th-person">
      <img src="/home/headshot.webp" alt={NAME} width="480" height="480" loading="lazy" />
      <h2 id="th-about">About <em>me</em></h2>
    </div>
    <div className="th-bio">
      <p>I like the part of software most people skip, like the second pass on <span className="av-line"><Tune label="a curve" /></span> or the empty state.</p>
      <p>At Velenic, I build custom AI teammates and connect the tools small teams use every day. I get to own everything from the API to the words on the buttons.</p>
      <p>{ABOUT.body[1]}</p>
    </div>
    <h3 className="th-label">Off the clock</h3>
    <Album />
    <h3 className="th-label">Side quests</h3>
    <nav aria-label="Side quests" className="th-quests">
      <a href="/drive">Drive the 911<Arrow/></a>
      <a href="/work">Take the old road<Arrow/></a>
      <a href="/?edition=winter" data-reload="">Visit the winter lake<Arrow/></a>
    </nav>
  </section>;
}

export default function Home() {
  const [night, setNight] = useState(atNight);
  useAvenuePage(NAME);
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, []);
  return <div className={'av th' + (night ? ' night' : '')}>
    <Header home />
    <main id="main">
      <Hero onNight={setNight} />
      <Work />
      <About />
    </main>
    <Footer home />
  </div>;
}
