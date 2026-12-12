import './hero.css';
import { useAvenuePage } from '../avenue/Chrome';
import { Header } from './Shared';

export default function NotFound() {
  useAvenuePage('Page not found, Bryce Rambach');
  return <div className="av th"><Header />
    <main className="th-hero" id="main">
      <div className="th-view"><div className="th-print">
        <img src="/tahoe/sunset.webp" alt="" />
      </div></div>
      <div className="th-intro">
        <h1>Nothing <em>here.</em></h1>
        <p>This page doesn’t exist. <a href="/">Back home</a></p>
      </div>
    </main>
  </div>;
}
