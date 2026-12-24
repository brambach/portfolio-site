import { useLayoutEffect } from 'react';

/** Lands a visit on the section its address names, and brings a project page's figures in as they're reached. The home
 *  doesn't move on its own, so it only gets the first part. */
// Prepare only offscreen boxes before paint. A late observer callback must never
// take an already visible card back to the first frame of an animation.
export function usePageMotion(page: string) {
  useLayoutEffect(() => {
    if (!page) return;
    const hash = window.location.hash.slice(1);
    // The router places in-app visits itself, then fires site:settle.
    if (hash && typeof window.history.state?.y !== 'number') document.getElementById(hash)?.scrollIntoView();

    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (page === 'home' || motion?.matches || typeof IntersectionObserver !== 'function') return;
    const boxes = [...document.querySelectorAll('.th [data-arrive]')].filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.height > 0 && rect.top >= window.innerHeight && !el.matches(':focus-within');
    });
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        // A jump into the middle of a section should land fully readable.
        if (boundingClientRect.top < window.innerHeight * .7 || document.documentElement.dataset.nav) {
          target.classList.remove('th-pending');
        } else {
          target.classList.replace('th-pending', 'th-arriving');
        }
      }
    }, { rootMargin: '0px 0px 8px 0px' });

    for (const el of boxes) {
      el.classList.add('th-pending');
      observer.observe(el);
    }
    function show(el: Element) {
      observer.unobserve(el);
      el.classList.remove('th-pending', 'th-arriving');
    }
    function settle() {
      // Include everything above the restored position so scrolling back up
      // never uncovers a hidden row.
      boxes.filter(el => el.getBoundingClientRect().top < window.innerHeight).forEach(show);
    }
    function focus(event: FocusEvent) {
      const box = event.target instanceof Element && event.target.closest('[data-arrive]');
      if (box) show(box);
    }
    function finish() {
      observer.disconnect();
      boxes.forEach(show);
    }
    window.addEventListener('site:settle', settle);
    window.addEventListener('hashchange', settle);
    document.addEventListener('focusin', focus);
    motion?.addEventListener?.('change', finish, { once: true });
    return () => {
      finish();
      window.removeEventListener('site:settle', settle);
      window.removeEventListener('hashchange', settle);
      document.removeEventListener('focusin', focus);
      motion?.removeEventListener?.('change', finish);
    };
  }, [page]);
}
