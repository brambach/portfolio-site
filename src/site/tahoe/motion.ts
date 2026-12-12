import { useEffect } from 'react';
import { reduced } from '../avenue/feel';

// Leave the actual document visible. Only animate elements arriving from below,
// so going back to a story or following a deep link never replays the entrance.
export function useArrivals() {
  useEffect(() => {
    if (reduced() || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      let i = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        if (reduced() || entry.boundingClientRect.top < 80 || document.documentElement.dataset.nav) continue;
        const delay = Math.min(i++, 4) * 65;
        el.animate([{opacity:0, translate:'0 29px'}, {opacity:1,translate:'0 0'}],
          {duration:820,delay,fill:'backwards',easing:'cubic-bezier(.16,.77,.15,1)'});
        el.classList.add('th-arriving');
      }
    },{rootMargin:'0px 0px -2% 0px'});
    document.querySelectorAll('.th [data-arrive]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  },[]);
}
