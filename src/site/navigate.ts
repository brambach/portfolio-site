import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { siteRoute, type Route } from './routes';

/* Moving between the site's own pages without a reload, so a page can hand something to the next one. Following a
   link to / or /projects/<id> swaps the page in place inside a view transition: the root crossfades (leaving faster
   than arriving, src/index.css), and what both pages mark for the same project travels from where it sat to where it
   lands: the picture (data-handover) grows into its new place, and the name (data-handover-title) flies across with
   it. Back and forward do the same in reverse and put the scroll back where it was.

   Once the new page is in and scrolled, it's told so ('site:settle') and draws itself at that scroll in the same
   frame, before anything is measured, so a part that follows the scroll is already where it will be when the
   travelling picture looks for it. A page can also take the landing itself ('site:land', cancelable): the home's reel
   does, to come back round to the project you just left.

   Anything else (another site, the older pages, a new tab, a modified click) is a plain navigation. With reduced
   motion, or a browser without view transitions, the page still swaps in place; it just doesn't animate. */

type Loader = () => Promise<unknown>;
type Doc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };

const reduced = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAME = 'handover';

/** The pages a visitor has already seen this visit, so coming back to one doesn't replay its entrance. */
const seen = new Set<string>();
export const seenBefore = (page: string) => seen.has(page);
export const markSeen = (page: string) => { seen.add(page); };

/** How much of an element is actually on screen: inside the window and inside every box above it that clips. */
function shown(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return 0;
  let t = Math.max(r.top, 0), b = Math.min(r.bottom, window.innerHeight), l = Math.max(r.left, 0), rt = Math.min(r.right, window.innerWidth);
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    const cs = getComputedStyle(a);
    if (cs.display === 'none') return 0;
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
    const q = a.getBoundingClientRect();
    t = Math.max(t, q.top); b = Math.min(b, q.bottom); l = Math.max(l, q.left); rt = Math.min(rt, q.right);
  }
  return Math.max(0, b - t) * Math.max(0, rt - l) / (r.width * r.height);
}

/** The element on the page now marked `attr` for `id`, if one is really on screen. */
function markOf(attr: string, id: string) {
  return [...document.querySelectorAll<HTMLElement>(`[${attr}="${id}"]`)].find(el => shown(el) > 0.12);
}

/** What travels between two pages: the picture, and the name with it. */
const PARTS = [['data-handover', NAME], ['data-handover-title', `${NAME}-title`]] as const;

const idOf = (r: Route | null) => r?.name === 'project' || r?.name === 'story' || r?.name === 'case' ? r.id === 'jared' ? 'ai-teammate' : r.id : null;

/** The route the site shows, kept in step with the address. `load` fetches a route's page before the swap, so the
 *  new page is there to hand over to. */
export function useSiteRoute(first: Route, load: (r: Route) => Loader) {
  const [route, setRoute] = useState(first);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let current = first;

    const go = async (url: URL, push: boolean, scroll?: number) => {
      const next = siteRoute(url.pathname, url.search);
      if (!next || next.name === 'missing') { window.location.assign(url.href); return; }
      if (push) history.replaceState({ ...history.state, y: window.scrollY }, '');
      await load(next)().catch(() => {});
      // What travels: the project being opened, or the one being left.
      const id = idOf(next) ?? idOf(current);
      const from = PARTS.map(([attr]) => id ? markOf(attr, id) : undefined);
      const swap = () => {
        from.forEach(el => { if (el) el.style.viewTransitionName = ''; });
        flushSync(() => setRoute(next));
        current = next;
        if (push) history.pushState({ y: 0 }, '', url.href);
        const hash = url.hash.slice(1), target = hash && document.getElementById(hash);
        const land = new CustomEvent('site:land', { cancelable: true, detail: { id, hash } });
        if (scroll !== undefined) window.scrollTo(0, scroll);
        else if (!window.dispatchEvent(land)) { /* the page landed itself */ }
        else if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
        // Keep the next Tab in the newly opened Tahoe chapter, including hash links from case studies.
        if (push && document.querySelector('.av.th')) {
          (target || document.getElementById('main'))?.focus({ preventScroll: true });
        }
        window.dispatchEvent(new Event('site:settle'));
        return PARTS.map(([attr, name], k) => {
          const to = from[k] && id ? markOf(attr, id) : undefined;
          if (to) { to.style.viewTransitionName = name; to.setAttribute('data-landed', ''); }
          return to;
        });
      };
      const doc = document as Doc;
      if (!doc.startViewTransition || reduced()) { swap(); return; }
      from.forEach((el, k) => { if (el) el.style.viewTransitionName = PARTS[k][1]; });
      document.documentElement.dataset.nav = from[0] ? 'handover' : 'swap';
      let to: (HTMLElement | undefined)[] = [];
      const t = doc.startViewTransition(() => { to = swap(); });
      t.finished.finally(() => {
        to.forEach(el => { if (el) el.style.viewTransitionName = ''; });
        delete document.documentElement.dataset.nav;
      });
    };

    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-reload')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // A link to a spot on this same page is the browser's to scroll to.
      if (url.pathname.replace(/\/+$/, '') === window.location.pathname.replace(/\/+$/, '') && url.search === window.location.search) return;
      const next = siteRoute(url.pathname, url.search);
      if (!next || next.name === 'missing') return;
      e.preventDefault();
      void go(url, true);
    };
    const pop = (e: PopStateEvent) => {
      const next = siteRoute(window.location.pathname, window.location.search);
      if (JSON.stringify(next) === JSON.stringify(current)) return;
      void go(new URL(window.location.href), false, (e.state as { y?: number } | null)?.y ?? 0);
    };

    document.addEventListener('click', click);
    window.addEventListener('popstate', pop);
    return () => { document.removeEventListener('click', click); window.removeEventListener('popstate', pop); };
  }, []);

  return route;
}
