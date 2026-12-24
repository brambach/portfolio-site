import { NAME, VELENIC } from '../avenue/copy';
import { Arrow } from '../avenue/Chrome';
import { BenchmarkMotion } from './Shared';
import { useShore } from './lake/useShore';
import './hero.css';

export default function Hero() {
  const { root, canvas } = useShore();
  return <section ref={root} id="top" className="th-hero" aria-labelledby="th-name" tabIndex={-1}>
    <div className="th-shore">
      <picture>
        <source media="(max-aspect-ratio: 82/100)" srcSet="/tahoe/shore-tall.webp" />
        <img src="/tahoe/shore.webp" fetchPriority="high" alt="Lake Tahoe from the water’s edge at sunset. The Sierra is lit up across the lake, and granite boulders show through the clear shallows." />
      </picture>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
    <div className="th-veil"><div className="th-intro">
      <h1 id="th-name">{NAME}</h1>
      <p className="th-role">Founding Engineer at <BenchmarkMotion /></p>
      <p>I work on 3D swing tracking in Irvine. I also founded <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a>.</p>
      <a className="th-more" href="#work">Selected work <Arrow dir="s" /></a>
    </div></div>
  </section>;
}
