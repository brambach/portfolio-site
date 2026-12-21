import { useState } from 'react';
import BallFlight, { type BallFrame } from './BallFlight';
import { useAvenuePage } from '../avenue/Chrome';
import { NAME, VELENIC } from '../avenue/copy';
import { usePageMotion } from './motion';
import { BenchmarkMotion, Header, Footer } from './Shared';
import { postcard } from './parallax';
import ScrollLight from './ScrollLight';
import Hero from './Hero';
import Benchmark from './Benchmark';
import Work from './Work';
import Chapter from './Chapter';
import Portrait from './Portrait';
import './home.css';

function About() {
  return <section id="about" aria-labelledby="th-about" className="th-about" tabIndex={-1}>
    <div className="th-wrap th-spread">
      <Chapter about />
      <div className="th-bio">
        <p>I like owning everything from the API to the <em>words on the buttons.</em></p>
        <p>I’m a Founding Engineer at <BenchmarkMotion /> in Irvine. Our golf app lets you practice at home, track range sessions and get feedback on your swing.</p>
        <p>Lake Tahoe is home. I also started <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a> to build custom AI teammates for small teams.</p>
        <p className="th-colophon">Irvine, CA · Lake Tahoe, NV</p>
      </div>
      <Portrait />
    </div>
    <div className="th-dusk" aria-hidden="true" />
  </section>;
}

export default function Home() {
  useAvenuePage(NAME);
  const light = usePageMotion('home');
  const [report, connect] = useState<BallFrame>();
  return <div className={postcard ? "av th th-cut" : "av th"}>
    <ScrollLight light={light} />
    {postcard && <BallFlight connect={connect} />}
    <Header home />
    <main id="main" tabIndex={-1}>
      <Hero />
      <Benchmark onBallFrame={report} />
      <Work />
      <About />
    </main>
    <Footer />
  </div>;
}
