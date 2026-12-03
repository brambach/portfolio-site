import { useEffect, useRef, useState, type Ref } from 'react';
import Pic, { picSize } from '../avenue/Pic';
import { finePointer, reduced, testing } from '../avenue/feel';

/* A picture that's first drawn the way the lake is: a field of small dots, each the colour of the patch of picture
   under it and as big as that patch is bright. Then the picture itself comes up through the dots from a point, as if
   the panel had resolved.

   - cover: the dots wipe in when it comes into view, then the picture opens out of the middle and stays.
   - hover: dots at rest; on a computer the picture opens from wherever the pointer comes in, and closes when it
     leaves. On a phone it opens once it's in view.
   - manual: the page sets --r (0% dots to 150% picture) itself, from the scroll say.

   The dots are drawn once on a 2D canvas (again on resize), and both moves are a mask on top, so nothing is drawn per
   frame. Under reduced motion it's the picture. */

type Props = {
  src: string; alt: string; sizes: string; className?: string;
  mode?: 'cover' | 'hover' | 'manual';
  /** Space between dots, in CSS pixels. */
  pitch?: number;
  imgRef?: Ref<HTMLImageElement>;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
};

/** The smallest cut of a picture there is, to sample from. */
function small(src: string) {
  const c = picSize(src);
  return c ? src.replace(/\.(jpe?g|png)$/, `.${c.widths[0]}.avif`) : src;
}

const cache = new Map<string, Promise<HTMLImageElement>>();
function load(src: string) {
  let p = cache.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, no) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => ok(img);
      img.onerror = () => { if (img.src.endsWith('.avif')) img.src = src; else no(new Error(src)); };
      img.src = small(src);
    });
    cache.set(src, p);
  }
  return p;
}

function paint(canvas: HTMLCanvasElement, img: HTMLImageElement, pitch: number) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const cols = Math.max(4, Math.round(w / pitch)), rows = Math.max(4, Math.round(h / pitch));
  // The picture, cropped to fill like object-fit: cover, shrunk to one pixel a dot.
  const s = document.createElement('canvas');
  s.width = cols; s.height = rows;
  const sc = s.getContext('2d', { willReadFrequently: true });
  const ctx = canvas.getContext('2d');
  if (!sc || !ctx) return;
  const k = Math.max(cols / img.naturalWidth, rows / img.naturalHeight);
  const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
  sc.imageSmoothingQuality = 'high';
  sc.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
  const px = sc.getImageData(0, 0, cols, rows).data;
  const sx = canvas.width / cols, sy = canvas.height / rows, step = Math.min(sx, sy);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = (y * cols + x) * 4;
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const rad = step * (0.2 + 0.27 * Math.sqrt(lum));
    const e = 1.12;
    ctx.fillStyle = `rgb(${Math.min(255, r * 255 * e) | 0},${Math.min(255, g * 255 * e) | 0},${Math.min(255, b * 255 * e) | 0})`;
    ctx.beginPath();
    ctx.arc((x + 0.5) * sx, (y + 0.5) * sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function DotPic({ src, alt, sizes, className = '', mode = 'cover', pitch = 7, imgRef, loading = 'lazy', fetchPriority }: Props) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [still] = useState(() => reduced() || testing());
  const [state, setState] = useState<'' | 'in' | 'open'>('');

  // Draw the dots once the box is near, and again when it changes size.
  useEffect(() => {
    const c = canvas.current, b = box.current;
    if (still || !c || !b || typeof ResizeObserver !== 'function' || typeof IntersectionObserver !== 'function') return;
    let img: HTMLImageElement | null = null, timer = 0, dead = false;
    const draw = () => { if (img && !dead) paint(c, img, pitch); };
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(draw, 120); });
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      load(src).then(i => { img = i; draw(); ro.observe(b); }, () => setState('open'));
    }, { rootMargin: '60% 0px' });
    near.observe(b);
    return () => { dead = true; clearTimeout(timer); ro.disconnect(); near.disconnect(); };
  }, [src, pitch, still]);

  // When it comes into view: the dots wipe in, and the cover then opens to the picture (a phone opens a hover one too).
  useEffect(() => {
    const b = box.current;
    if (still || !b || typeof IntersectionObserver !== 'function' || mode === 'manual') return;
    let t = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setState('in');
      if (mode === 'cover' || !finePointer()) t = window.setTimeout(() => setState('open'), mode === 'cover' ? 1100 : 1500);
    }, { threshold: 0.2 });
    io.observe(b);
    return () => { io.disconnect(); clearTimeout(t); };
  }, [mode, still]);

  const hover = mode === 'hover' && !still ? {
    onPointerEnter: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse') return;
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      e.currentTarget.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      setState('open');
    },
    onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse') setState('in'); },
  } : {};

  return <div ref={box} className={`wd-dp ${className}`} data-mode={mode} data-state={still ? 'open' : state} {...hover}>
    {!still && <canvas ref={canvas} aria-hidden="true" />}
    <div className="wd-dp-pic"><Pic imgRef={imgRef} src={src} alt={alt} sizes={sizes} loading={loading} decoding="async" fetchPriority={fetchPriority} /></div>
  </div>;
}
