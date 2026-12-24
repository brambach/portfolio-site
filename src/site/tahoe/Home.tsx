import { useAvenuePage } from '../avenue/Chrome';
import { NAME, VELENIC } from '../avenue/copy';
import { usePageMotion } from './motion';
import { BenchmarkMotion, Header, Footer } from './Shared';
import Hero from './Hero';
import Benchmark from './Benchmark';
import Work from './Work';
import './home.css';

function About() {
  return <section id="about" aria-labelledby="th-about" className="th-about" tabIndex={-1}>
    <div className="th-wrap th-spread">
      <div className="th-bio">
        <h2 id="th-about">About me</h2>
        <p className="th-lead">I like owning everything from the API to the words on the buttons.</p>
        <p>I’m a Founding Engineer at <BenchmarkMotion /> in Irvine. Lake Tahoe is home.</p>
        <p>I also started <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a> to build custom AI teammates for small teams.</p>
      </div>
      <figure className="th-portrait">
        <div className="th-ridge" aria-hidden="true" />
        <img src="/home/headshot.webp" alt={NAME} width="480" height="480" loading="lazy" />
      </figure>
    </div>
  </section>;
}

export default function Home() {
  useAvenuePage(NAME);
  usePageMotion('home');
  return <div className="av th">
    <Header home />
    <main id="main" tabIndex={-1}>
      <Hero />
      <Benchmark />
      <Work />
      <About />
    </main>
    <Footer />
  </div>;
}
