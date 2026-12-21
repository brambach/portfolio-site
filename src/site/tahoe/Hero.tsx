import { NAME, VELENIC } from '../avenue/copy';
import { Arrow } from '../avenue/Chrome';
import { BenchmarkMotion } from './Shared';
import { useLake } from './lake/useLake';
import './hero.css';

export default function Hero() {
  const { root, canvas, print } = useLake('sunset');
  return <section ref={root} id="top" className="th-hero" aria-labelledby="th-name" tabIndex={-1}>
    <div className="th-view">
      <div className="th-print">
        <img ref={print} fetchPriority="high" src="/tahoe/sunset.webp" alt="A green 911 on a winding road above Lake Tahoe, the Sierra lit up across the water." />
        <canvas ref={canvas} className="th-lake" aria-hidden="true" />
      </div>
      <div className="th-haze" aria-hidden="true" />
    </div>
    <div className="th-intro">
      <div className="th-role">Founding Engineer at <BenchmarkMotion /></div>
      <h1 id="th-name" aria-label={NAME}><span>Bryce</span> <em>Rambach</em></h1>
      <p>I work on 3D swing tracking in Irvine. I also founded <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a>.</p>
      <div className="th-actions">
        <a className="th-more" href="#work">Selected work <Arrow dir="s" /></a>
      </div>
    </div>
  </section>;
}
