import Lakeside from './Lakeside';
import { AVENUE, HERO } from '../avenue/copy';
import '../avenue/fonts';

/* A page to see the lakeside on its own, at /lakeside: the scene as a full screen hero, with the name over it. */

export default function LakesidePage() {
  return <main className="lk-page">
    <Lakeside className="lk-hero" />
    <div className="lk-title">
      <h1>{AVENUE.first} {AVENUE.last}</h1>
      <p>{HERO.line}</p>
    </div>
  </main>;
}
