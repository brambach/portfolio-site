import type { ImgHTMLAttributes, Ref } from 'react';
import PICS from './pics.json';

/* A picture at the size it's shown. Every picture the look shows has AVIF cuts at a few widths next to it (made by
   scripts/pictures.mjs, listed in pics.json); the browser picks the smallest that fills its box on that screen, and
   one that can't show AVIF gets the original. A picture with no cuts is shown as it is. */

type Cut = { w: number; h: number; widths: number[] };
const CUTS = PICS as Record<string, Cut>;

const srcSet = (src: string, c: Cut) => c.widths.map(w => `${src.replace(/\.(jpe?g|png)$/, `.${w}.avif`)} ${w}w`).join(', ');

/** Its own size, for width and height, so the page keeps its place before it arrives. */
export const picSize = (src: string) => CUTS[src];

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  /** How wide it's shown, as a sizes list. */
  sizes: string;
  imgRef?: Ref<HTMLImageElement>;
  /** Phone cut: a different picture under 640px wide (a tall crop, say). */
  phone?: { src: string; w: number; h: number };
};

export default function Pic({ src, sizes, imgRef, phone, alt, ...img }: Props) {
  const c = CUTS[src], p = phone && CUTS[phone.src];
  if (!c && !phone) return <img ref={imgRef} src={src} alt={alt} {...img} />;
  return <picture>
    {phone && (p
      ? <source media="(max-width: 640px)" type="image/avif" srcSet={srcSet(phone.src, p)} sizes="100vw" width={phone.w} height={phone.h} />
      : null)}
    {phone && <source media="(max-width: 640px)" srcSet={phone.src} width={phone.w} height={phone.h} />}
    {c && <source type="image/avif" srcSet={srcSet(src, c)} sizes={sizes} />}
    <img ref={imgRef} src={src} alt={alt} width={c?.w} height={c?.h} {...img} />
  </picture>;
}
