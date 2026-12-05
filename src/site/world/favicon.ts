import { miniSvg } from './miniArt';
import type { Specimen } from './specimenStore';

/* The tab, while the butterfly is about. Its icon (the dotted B) turns into the visitor's butterfly while it rides
   their cursor or while they're on another tab, and back after; and on another tab the title says where it is. */

let icons: { el: HTMLLinkElement; href: string }[] | null = null;

export function tabIcon(on: boolean, s: Specimen | null) {
  if (typeof document === 'undefined') return;
  icons ??= [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')].map(el => ({ el, href: el.getAttribute('href') ?? '' }));
  const url = on && s ? `data:image/svg+xml,${encodeURIComponent(miniSvg(s))}` : null;
  for (const i of icons) {
    const want = url ?? i.href;
    if (i.el.getAttribute('href') !== want) i.el.setAttribute('href', want);
  }
}

/** The title on another tab: where the butterfly is. */
export const awayTitle = (onHand: boolean, name: string) => `${onHand ? 'still on your cursor' : 'resting on the willow'} · ${name}`;
