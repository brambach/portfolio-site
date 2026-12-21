import { NAME } from '../avenue/copy';
import './portrait.css';

export default function Portrait() {
  return <figure className="th-portrait">
    <div className="th-person">
      <div className="th-exposure">
        <div className="th-ridge" aria-hidden="true" />
        <img className="th-face" src="/home/headshot.webp" alt={NAME} width="480" height="480" loading="lazy" />
      </div>
    </div>
  </figure>;
}
