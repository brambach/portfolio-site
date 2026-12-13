import { Arrow } from '../avenue/Chrome';
import { ABOUT, NAME } from '../avenue/copy';
import Pastimes from '../tahoe/Pastimes';
import './about.css';

export default function About() {
  return <section id="about" className="pl-about pl-wrap" aria-labelledby="pl-about">
    <div className="pl-person" data-arrive="">
      <img src="/home/headshot.webp" alt={NAME} width="480" height="480" loading="lazy" />
      <h2 id="pl-about" className="pl-h2">About <em>me</em></h2>
    </div>
    <div className="pl-bio" data-arrive="">
      <p>I like the part of software most people skip, like the second pass on <em>a curve</em> or the empty state.</p>
      <p>At Velenic, I build custom AI teammates and connect the tools small teams use every day. I get to own everything from the API to the words on the buttons.</p>
      <p>{ABOUT.body[1]}</p>
    </div>
    <Pastimes />
    <h3 className="pl-label">Side quests</h3>
    <nav aria-label="Side quests" className="pl-quests">
      <a href="/drive">Drive the 911<Arrow /></a>
      <a href="/work">Take the old road<Arrow /></a>
      <a href="/?edition=winter" data-reload="">Visit the winter lake<Arrow /></a>
    </nav>
  </section>;
}
