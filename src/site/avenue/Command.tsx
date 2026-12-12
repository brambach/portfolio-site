import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { tick } from './tick';

/* The command bar. ⌘K (Ctrl K off a Mac) opens it on any page, and so does its key in the top bar, which is the way in
   on a phone. It jumps to any project, opens the motion sandbox, copies the email, and opens Velenic and the links
   elsewhere. The list is its own chunk (palette/Palette.tsx), fetched when the pointer comes near the key or a
   modifier goes down, so no page carries it until it's wanted. */

export type PaletteProps = { open: boolean; home: boolean; onClose: (now?: boolean) => void };
let Palette: ComponentType<PaletteProps> | null = null, fetching: Promise<void> | null = null;
const prefetch = () => (fetching ??= import('./palette/Palette').then(m => { Palette = m.default; }));

const onMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);

export default function Command({ home = false }: { home?: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false), [now, setNow] = useState(false);
  const [mac, setMac] = useState(true);
  const openRef = useRef(false), readyRef = useRef(false), back = useRef<HTMLElement | null>(null);
  openRef.current = open;
  readyRef.current = ready;

  // Inside the page's main landmark, like the sandbox, so everything on the page sits in one.
  useEffect(() => { setHost(document.querySelector<HTMLElement>('main')); setMac(onMac()); }, []);

  const show = useCallback(() => {
    if (openRef.current) return;
    const a = document.activeElement;
    back.current = a instanceof HTMLElement && a !== document.body ? a : null;
    void prefetch().then(() => {
      if (openRef.current) return;
      openRef.current = true;
      tick('open');
      setNow(false);
      if (readyRef.current) { setOpen(true); return; }
      // Drawn closed for a frame first, so it has somewhere to open from.
      setReady(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    });
  }, []);

  /** Closes it and gives focus back. `instant` is for a command that leaves the page: it goes at once, so it isn't
   *  caught half closed as the next page comes in. */
  const hide = useCallback((instant?: boolean) => {
    if (!openRef.current) return;
    openRef.current = false;
    setNow(!!instant);
    setOpen(false);
    if (!instant) tick('close');
    const to = back.current?.isConnected ? back.current : btn.current;
    to?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (document.querySelector('dialog[open]')) return;
        if (openRef.current) hide(); else show();
      } else if (e.key === 'Meta' || e.key === 'Control') void prefetch();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [show, hide]);

  const warm = () => { void prefetch(); };
  return <>
    <button type="button" ref={btn} className={open ? 'av-cmd on' : 'av-cmd'} aria-label={`Command bar, ${mac ? '⌘K' : 'Ctrl K'}`} aria-haspopup="dialog" aria-expanded={open}
      aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'} onClick={() => (openRef.current ? hide() : show())} onPointerEnter={warm} onFocus={warm} onTouchStart={warm} data-magnet="">
      <span className="k av-mono" aria-hidden="true">{mac ? <><i>⌘</i>K</> : 'Ctrl K'}</span>
      {/* On a phone, four streets crossing: the way to everywhere on the site. */}
      <svg className="g" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7 3.5v13M13 3.5v13M3.5 7h13M3.5 13h13" /></svg>
    </button>
    {host && ready && Palette && createPortal(<div className={now ? 'av-cmd-root now' : 'av-cmd-root'}><Palette open={open} home={home} onClose={hide} /></div>, host)}
  </>;
}
