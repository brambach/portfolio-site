import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { PaletteProps } from '../Command';
import { EMAIL, SOCIAL, VELENIC } from '../copy';
import { finePointer, scrollToY } from '../feel';
import { SPECIES, type SpeciesKey } from '../../lakeside/species';
import { Motion } from '../spring';
import { setSound, soundOn, tick } from '../tick';
import { nn, WORK } from '../work';
import './palette.css';

/* The command bar's list (Command.tsx opens it). One field over three groups: the work, things to do, and elsewhere.
   Typing narrows the list; the arrows move a highlight that slides from row to row on the snappy spring, and Enter
   or a click runs the row. A row that goes somewhere is a real link, so it opens in a new tab the usual ways. */

type Icon = 'page' | 'out' | 'copy' | 'play' | 'doc' | 'sound' | 'fly';
type Row = { id: string; label: string; shown?: string; hint?: string; words?: string; num?: string; icon: Icon; href?: string; out?: boolean; run?: () => void; secret?: boolean };
/** The home page's butterfly, from the console handle the field leaves (lakeside/field.ts). */
type Bf = { call: () => void; hatch: (kind?: string) => void; specimen: () => { seed: number; species: SpeciesKey; number: string } | null };
type Group = { id: string; label: string; rows: Row[] };

const ICONS: Record<Icon, ReactNode> = {
  page: <path d="M4 10h11M11 6l4 4-4 4" />,
  out: <path d="M6 14l8-8M8 6h6v6" />,
  copy: <><rect x="7" y="7" width="9" height="9" rx="1.5" /><path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7" /></>,
  play: <path d="M3 15.5c3 0 3.6-11 7-11s3.2 7.4 4.6 7.4S16 10 17 10" />,
  doc: <><path d="M5 3.5h7l3 3v10H5z" /><path d="M8 9h4.5M8 12h4.5" /></>,
  sound: <path d="M5 8.5v3M8.3 6v8M11.7 7.5v5M15 9v2" />,
  fly: <path d="M10 6.5v7.5M10 9.5C8.5 6.5 5 4.5 4 6s.5 4.5 6 4.5M10 9.5c1.5-3 5-5 6-3.5s-.5 4.5-6 4.5M10 10.5c-1.2 2.4-4 4-4.8 2.8S6 10.5 10 10.5M10 10.5c1.2 2.4 4 4 4.8 2.8S14 10.5 10 10.5" />,
};

/** How well a row matches what's typed: its name first, then a word in it, then anything about it, then the letters
 *  in order. 0 is no match. */
function score(r: Row, q: string) {
  const name = r.label.toLowerCase();
  if (name.startsWith(q)) return 4;
  if (name.split(/\s+/).some(w => w.startsWith(q))) return 3;
  if (`${name} ${r.hint ?? ''} ${r.words ?? ''}`.toLowerCase().includes(q)) return 2;
  let i = 0;
  for (const ch of name) if (ch === q[i]) i++;
  return i === q.length ? 1 : 0;
}

/** Copies a line of text, the old way when the clipboard isn't there. */
async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way below */ }
  const box = document.createElement('textarea');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  box.remove();
  return ok;
}

export default function Palette({ open, home, onClose }: PaletteProps) {
  const field = useRef<HTMLInputElement>(null), panel = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), hi = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [sound, setOn] = useState(soundOn);
  const timer = useRef(0), scrim = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The page under it holds still while it's open.
  useEffect(() => {
    const el = scrim.current;
    if (!el) return;
    const hold = (e: Event) => e.preventDefault();
    el.addEventListener('wheel', hold, { passive: false });
    el.addEventListener('touchmove', hold, { passive: false });
    return () => { el.removeEventListener('wheel', hold); el.removeEventListener('touchmove', hold); };
  }, []);

  // Fresh each time it opens: empty, on the first row.
  useEffect(() => {
    if (!open) return;
    setQ(''); setAt(0); setDone(null); setOn(soundOn());
    // On a phone the field waits for a tap, so the keyboard doesn't cover the list.
    const id = requestAnimationFrame(() => (finePointer() ? field.current : panel.current)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [open]);

  /** Lets a row finish where it is: its label changes to say so, and the bar closes a moment later. */
  const settle = (id: string) => {
    setDone(id);
    tick('detent');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onClose(), 650);
  };

  const groups = useMemo<Group[]>(() => {
    const sandbox = home && typeof document !== 'undefined' && !!document.querySelector('.av-tune');
    const work: Row[] = WORK.filter(w => w.id !== 'arro').map((w, i) => ({
      id: `w-${w.id}`, label: w.name, hint: w.kind, words: w.line, num: nn(i), icon: 'page',
      href: w.href ?? (home ? `#more-${w.id}` : `/#more-${w.id}`),
    }));
    const doing: Row[] = [
      ...(sandbox ? [{ id: 'sandbox', label: 'Open the motion sandbox', words: 'springs curves easing motion', icon: 'play' as const, run: () => { onClose(); window.dispatchEvent(new Event('av:sandbox')); } }] : []),
      { id: 'email', label: 'Copy email', shown: done === 'email' ? 'Copied' : undefined, hint: EMAIL, words: 'contact mail hello', icon: 'copy', run: () => { void copyText(EMAIL).then(ok => { if (ok) settle('email'); else window.location.href = `mailto:${EMAIL}`; }); } },
      { id: 'sound', label: sound ? 'Turn sound off' : 'Turn sound on', words: 'sound on off audio mute ticks', icon: 'sound', run: () => { const next = !soundOn(); setSound(next); setOn(next); settle('sound'); } },
    ];
    // The butterfly, on the home page that has one. And a few rows that only answer when asked for by name.
    const bf = home && typeof window !== 'undefined' ? (window as unknown as { __butterfly?: Bf }).__butterfly : undefined;
    const spec = bf?.specimen() ?? null;
    if (bf && spec) doing.push(
      { id: 'bf-call', label: 'Call the butterfly', words: 'butterfly flower land cursor', icon: 'fly', run: () => { onClose(); bf.call(); } },
      { id: 'bf-hatch', label: 'Hatch a new butterfly', words: 'butterfly chrysalis new again', icon: 'fly', run: () => { onClose(); scrollToY(0); bf.hatch(); } },
      { id: 'bf-link', label: 'Copy specimen link', shown: done === 'bf-link' ? 'Copied' : undefined, hint: `#${spec.number}`, words: 'butterfly share seed specimen', icon: 'copy',
        run: () => { void copyText(`${location.origin}/?seed=${spec.seed}&species=${spec.species}`).then(ok => { if (ok) settle('bf-link'); }); } },
    );
    const secret: Row[] = [
      ...(bf ? (Object.keys(SPECIES) as SpeciesKey[]).map(k => {
        const name = SPECIES[k].name.replace(/^rare /, '');
        return { id: `bf-${k}`, label: `Hatch ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`, words: `${k} ${name} butterfly`, icon: 'fly' as const, secret: true, run: () => { onClose(); scrollToY(0); bf.hatch(k); } };
      }) : []),
      { id: 'q-drive', label: 'Take the 911 for a drive', words: '911 porsche car drive', icon: 'page', href: '/drive', secret: true },
      { id: 'q-road', label: 'Drive the road', words: '911 porsche road work', icon: 'page', href: '/work', secret: true },
    ];
    doing.push(...secret);
    const away: Row[] = [{ id: 's-velenic', label: VELENIC.name, hint: 'velenic.com', words: 'company work hire sprint studio', icon: 'out', href: VELENIC.href, out: true }, ...SOCIAL.map(s => ({ id: `s-${s.label}`, label: s.label, hint: s.href.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''), icon: 'out' as const, href: s.href, out: true }))];
    // The short groups first, so everything but the long list of work shows without scrolling.
    const all: Group[] = [{ id: 'do', label: 'Do', rows: doing }, { id: 'away', label: 'Elsewhere', rows: away }, { id: 'work', label: 'Work', rows: work }];
    const t = q.trim().toLowerCase();
    // The secret rows stay out of the list until something close to their name is typed.
    const shown = (r: Row) => !r.secret || (t.length >= 3 && score(r, t) >= 2);
    if (!t) return all.map(g => ({ ...g, rows: g.rows.filter(r => !r.secret) }));
    // Typing, the group with the best match comes first and the best match leads it.
    return all
      .map(g => {
        const hit = g.rows.filter(shown).map(r => [r, score(r, t)] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
        return { g: { ...g, rows: hit.map(([r]) => r) }, best: hit[0]?.[1] ?? 0 };
      })
      .filter(x => x.best > 0)
      .sort((a, b) => b.best - a.best)
      .map(x => x.g);
  }, [q, home, done, sound]);

  const rows = groups.flatMap(g => g.rows);
  const cur = rows[Math.min(at, rows.length - 1)];

  // The highlight slides to the current row and the list scrolls just enough to show it.
  const y = useRef<Motion | null>(null), h = useRef<Motion | null>(null), placed = useRef(false);
  useEffect(() => {
    const el = hi.current;
    if (!el) return;
    y.current = new Motion(0, 'snappy', v => { el.style.transform = `translate3d(0, ${v.toFixed(2)}px, 0)`; });
    h.current = new Motion(0, 'snappy', v => { el.style.height = `${v.toFixed(2)}px`; });
    return () => { y.current?.stop(); h.current?.stop(); };
  }, []);
  useEffect(() => { if (!open) placed.current = false; }, [open]);
  useLayoutEffect(() => {
    const el = cur && document.getElementById(`cmd-${cur.id}`);
    if (!el || !hi.current) { hi.current?.classList.remove('on'); return; }
    hi.current.classList.add('on');
    const top = el.offsetTop, tall = el.offsetHeight;
    if (!placed.current) { y.current?.jump(top); h.current?.jump(tall); placed.current = true; }
    else { y.current?.to(top); h.current?.to(tall); }
    const box = list.current;
    if (box) {
      if (top < box.scrollTop + 8) box.scrollTop = Math.max(0, top - 40);
      else if (top + tall > box.scrollTop + box.clientHeight - 8) box.scrollTop = top + tall - box.clientHeight + 8;
    }
  }, [cur?.id, open, q]);

  const move = (d: number) => { if (!rows.length) return; setAt(i => (Math.min(i, rows.length - 1) + d + rows.length) % rows.length); tick('tick'); };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    // The keys it answers stop here: a key going on to the page would stop the glide a row has just started.
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab'].includes(e.key)) e.stopPropagation();
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter' && cur && !e.nativeEvent.isComposing) { e.preventDefault(); document.getElementById(`cmd-${cur.id}`)?.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'Tab') { e.preventDefault(); field.current?.focus(); }
  };

  const row = (r: Row, i: number) => {
    const on = cur?.id === r.id, id = `cmd-${r.id}`;
    const body = <>
      <span className="ic" aria-hidden="true">{r.num ? <span className="av-mono">{r.num}</span> : <svg viewBox="0 0 20 20" focusable="false">{ICONS[r.icon]}</svg>}</span>
      <span className="lb">{r.shown ?? r.label}</span>
      <span className={r.num ? 'ht av-mono' : 'ht'}>{r.hint}</span>
      <span className="go" aria-hidden="true"><kbd>↵</kbd></span>
    </>;
    const common = { id, role: 'option', 'aria-selected': on, className: `cmd-row${on ? ' on' : ''}${done === r.id ? ' done' : ''}`, onPointerMove: () => { if (!on) setAt(i); } };
    if (r.href) {
      // Going to another page closes the bar at once; a new tab or a link elsewhere leaves it to close as usual.
      return <a key={r.id} {...common} href={r.href} target={r.out ? '_blank' : undefined} rel={r.out ? 'noopener' : undefined} tabIndex={-1}
        onClick={e => { if (r.out || e.metaKey || e.ctrlKey || e.shiftKey) onClose(); else onClose(!r.href!.startsWith('#')); }}>{body}</a>;
    }
    return <div key={r.id} {...common} onClick={() => r.run?.()}>{body}</div>;
  };

  let n = 0;
  return <>
    <div ref={scrim} className={open ? 'av-cmd-scrim on' : 'av-cmd-scrim'} aria-hidden="true" onPointerDown={() => onClose()} />
    <div ref={panel} className={open ? 'av-cmd-panel on' : 'av-cmd-panel'} role="dialog" aria-modal="true" aria-label="Command bar" tabIndex={-1} inert={!open} onKeyDown={key}>
      <div className="cmd-field">
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7 3.5v13M13 3.5v13M3.5 7h13M3.5 13h13" /></svg>
        <input ref={field} type="text" value={q} onChange={e => { setQ(e.target.value); setAt(0); }} placeholder="Find a project or a thing to do" aria-label="Find a project or a thing to do"
          role="combobox" aria-expanded="true" aria-controls="av-cmd-list" aria-autocomplete="list" aria-activedescendant={cur ? `cmd-${cur.id}` : undefined}
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" />
        <button type="button" className="esc" onClick={() => onClose()} aria-label="Close, esc"><kbd className="av-mono">esc</kbd><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
      </div>
      <div className="cmd-list" ref={list} id="av-cmd-list" role="listbox" aria-label="Commands">
        <div className="cmd-hi" ref={hi} aria-hidden="true" />
        {groups.map(g => <div key={g.id} role="group" aria-labelledby={`cmd-g-${g.id}`}>
          <div className="cmd-g av-mono" id={`cmd-g-${g.id}`}>{g.label}</div>
          {g.rows.map(r => row(r, n++))}
        </div>)}
        {!rows.length && <p className="cmd-none">Nothing matches “{q.trim()}”.</p>}
      </div>
    </div>
  </>;
}
