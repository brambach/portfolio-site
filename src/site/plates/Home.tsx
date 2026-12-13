import { useCallback, useEffect, useState } from 'react';
import { useAvenuePage } from '../avenue/Chrome';
import { NAME } from '../avenue/copy';
import { useArrivals } from '../tahoe/motion';
import { Header, Footer } from '../tahoe/Shared';
import About from './About';
import Hero from './Hero';
import Work from './Work';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '../tahoe/home.css';
import './plates.css';

export default function Home() {
  const [night, setNight] = useState(false);
  const onNight = useCallback((n: boolean) => setNight(n), []);
  useAvenuePage(NAME);
  useArrivals();
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, []);
  return <div className={'av th pl' + (night ? ' night' : '')}>
    <Header home />
    <main id="main">
      <Hero onNight={onNight} hot={-1} />
      <Work />
      <About />
    </main>
    <Footer />
  </div>;
}
