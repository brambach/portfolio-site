import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../banned-names';
import { siteRoute } from '../routes';
import { chapter, nextOf } from './chapters';
import * as COPY from './copy';
import Home from './Home';
import { CHAPTER_ROUTES } from './ids';
import NotFound from './NotFound';
import Project from './Project';
import { PAGED, WORK } from './work';

const DASHES = /[–—]/;
const strings = (v: unknown): string[] => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
const CITY = /\bs[f]\b|\bn[y]c\b|san fr[a]ncisco|new y[o]rk|manh[a]ttan|brookl[y]n|incl[i]ne|br[o]adway/i;

afterEach(() => vi.restoreAllMocks());

describe('The avenue home', () => {
  it('leads with the name, the role, the line and a way to reach me', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bryce Rambach' })).toBeInTheDocument();
    expect(screen.getAllByText(COPY.AVENUE.role).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/I build AI systems and software/)[0]).toHaveTextContent(COPY.HERO.line);
    expect(screen.getByRole('img', { name: COPY.AVENUE.art })).toBeInTheDocument();
    const mail = screen.getAllByRole('link').filter(a => a.getAttribute('href') === `mailto:${COPY.EMAIL}`);
    expect(mail.length).toBeGreaterThan(1);
  });

  it('lists the four big projects up front, each gliding down to its spread', () => {
    render(<Home />);
    const cover = within(screen.getByRole('navigation', { name: COPY.AVENUE.work }));
    const links = cover.getAllByRole('link');
    expect(links.map(a => a.getAttribute('href'))).toEqual(COPY.FEATURED.map(id => `#work-${id}`));
    for (const id of COPY.FEATURED) expect(document.getElementById(`work-${id}`)).not.toBeNull();
  });

  it('opens a motion sandbox from the motion in the line, and gives focus back when it closes', async () => {
    // Its own chunk: loaded up front here, so a busy run isn't timing the import.
    await import('./sandbox/Sandbox');
    render(<Home />);
    const tune = screen.getByRole('button', { name: 'feel good to use' });
    expect(tune).toHaveAttribute('aria-haspopup', 'dialog');
    expect(tune).toHaveAttribute('aria-expanded', 'false');
    act(() => tune.click());
    const box = await screen.findByRole('dialog', { name: 'Motion sandbox' }, { timeout: 5000 });
    await vi.waitFor(() => expect(tune).toHaveAttribute('aria-expanded', 'true'), { timeout: 5000 });
    expect(within(box).getByRole('button', { name: 'snappy' })).toBeInTheDocument();
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(tune).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(tune);
  });

  it('closes on an Escape pressed the moment the sandbox opens', async () => {
    await import('./sandbox/Sandbox');
    render(<Home />);
    const tune = screen.getByRole('button', { name: 'feel good to use' });
    // The observer runs as soon as the open state lands, before the browser gets to anything queued behind it. The
    // listener used to be queued there too, so an early Escape went nowhere, and the test above failed on a busy build.
    const opened = new Promise<void>(done => {
      const watch = new MutationObserver(() => {
        if (tune.getAttribute('aria-expanded') !== 'true') return;
        watch.disconnect();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        done();
      });
      watch.observe(tune, { attributes: true, attributeFilter: ['aria-expanded'] });
    });
    act(() => tune.click());
    await opened;
    await vi.waitFor(() => expect(tune).toHaveAttribute('aria-expanded', 'false'), { timeout: 5000 });
  });

  it('opens the command bar on Ctrl K or its key, runs a row, and gives focus back when it closes', async () => {
    await import('./palette/Palette');
    const write = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    render(<Home />);
    const key = screen.getByRole('button', { name: /^Command bar/ });
    expect(key).toHaveAttribute('aria-haspopup', 'dialog');
    expect(key.getAttribute('aria-keyshortcuts')).toMatch(/^(Meta|Control)\+K$/);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })); });
    const bar = await screen.findByRole('dialog', { name: 'Command bar' }, { timeout: 5000 });
    await vi.waitFor(() => expect(key).toHaveAttribute('aria-expanded', 'true'), { timeout: 5000 });

    // Everything it offers: the things to do, the links elsewhere, and every project.
    const names = within(bar).getAllByRole('option').map(o => o.querySelector('.lb')!.textContent);
    expect(names).toEqual(['Open the motion sandbox', 'Copy email', 'Turn sound on', 'Velenic', 'X', 'LinkedIn', 'GitHub', ...WORK.filter(w => w.id !== 'arro').map(w => w.name)]);
    const href = (name: string) => within(bar).getAllByRole('option').find(o => o.querySelector('.lb')!.textContent === name)!.getAttribute('href');
    expect(href('Velenic')).toBe('https://velenic.com');
    expect(href('dryline')).toBe('/projects/dryline');
    expect(href('receipts')).toBe('#more-receipts');
    expect(document.getElementById('more-receipts')).not.toBeNull();

    // Typing narrows it to the best match, and Enter runs it.
    const field = within(bar).getByRole('combobox');
    fireEvent.change(field, { target: { value: 'mail' } });
    const left = within(bar).getAllByRole('option');
    expect(left[0]).toHaveTextContent('Copy email');
    expect(field).toHaveAttribute('aria-activedescendant', left[0].id);
    fireEvent.keyDown(field, { key: 'Enter' });
    await vi.waitFor(() => expect(write).toHaveBeenCalledWith(COPY.EMAIL));
    await vi.waitFor(() => expect(within(bar).getAllByRole('option')[0]).toHaveTextContent('Copied'));
    fireEvent.change(field, { target: { value: 'zzqx' } });
    expect(within(bar).queryAllByRole('option')).toHaveLength(0);

    fireEvent.keyDown(field, { key: 'Escape' });
    expect(key).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(key);
  }, 15000);

  it('shows the four big projects first, each linking to its own page', () => {
    render(<Home />);
    const work = within(screen.getByRole('region', { name: COPY.AVENUE.work }));
    const names = work.getAllByRole('heading', { level: 3 });
    expect(names.map(h => h.textContent)).toEqual(['AI teammate', 'Psyche', 'Dervo', 'Trace']);
    for (const h of names) expect(within(h).getByRole('link')).toHaveAttribute('href', WORK.find(w => w.name === h.textContent)!.href);
    // Each project's frame hands itself over to its page, and its name goes with it.
    const region = screen.getByRole('region', { name: COPY.AVENUE.work });
    expect([...region.querySelectorAll('[data-handover]')].map(i => i.getAttribute('data-handover'))).toEqual(['ai-teammate', 'psyche', 'dervo', 'trace']);
    expect([...region.querySelectorAll('[data-handover-title]')].map(i => i.getAttribute('data-handover-title'))).toEqual(['ai-teammate', 'psyche', 'dervo', 'trace']);
    // Until a demo is in, its frame shows the project's picture.
    expect(work.getAllByRole('img')).toHaveLength(4);
  });

  it('lists every other project under them, linking only where there is a page', () => {
    render(<Home />);
    const more = within(screen.getByRole('region', { name: COPY.AVENUE.more }));
    const rows = more.getAllByRole('listitem');
    expect(rows.map(r => r.querySelector('.nm')!.textContent)).toEqual(['receipts', 'tastepack', 'easeprint', 'dryline', 'comehome']);
    expect(more.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/projects/easeprint', '/projects/dryline', '/projects/comehome']);
    // Each row has its own drawing, which acts itself out while the row is under the pointer or has focus.
    const art = rows.map(r => r.querySelector('svg.sk')!);
    expect(art.map(s => s.getAttribute('class')!.split(' ')[1])).toEqual(['sk-receipts', 'sk-tastepack', 'sk-easeprint', 'sk-dryline', 'sk-comehome']);
    expect(art.every(s => s.getAttribute('aria-hidden') === 'true' && !s.classList.contains('on'))).toBe(true);
    fireEvent.pointerEnter(rows[2], { pointerType: 'mouse' });
    expect(art[2]).toHaveClass('on');
    fireEvent.focus(rows[3].querySelector('a')!);
    expect(art[3]).toHaveClass('on');
    expect(art[2]).not.toHaveClass('on');
  });

  it('puts the real numbers on the board for screen readers, each opening the story behind it', () => {
    render(<Home />);
    const board = within(screen.getByRole('region', { name: COPY.AVENUE.numbers }));
    const cells = board.getAllByRole('button');
    expect(cells).toHaveLength(COPY.NUMBERS.length);
    // Each button says its number as it reads on the board, then what it counts.
    expect(cells[0]).toHaveAccessibleName(`1,000+, ${COPY.NUMBERS[0].k}`);
    expect(cells[2]).toHaveAccessibleName(`3 days, ${COPY.NUMBERS[2].k}`);
    expect(cells[3]).toHaveAccessibleName(`53,793, ${COPY.NUMBERS[3].k}`);
    expect(cells.every(c => c.getAttribute('aria-expanded') === 'false')).toBe(true);

    // A tap opens one story at a time, each linking to the page it comes from.
    fireEvent.click(cells[3]);
    expect(cells[3]).toHaveAttribute('aria-expanded', 'true');
    const note = document.getElementById(cells[3].getAttribute('aria-controls')!)!;
    expect(note).toHaveTextContent(COPY.NUMBERS[3].note);
    expect(note).not.toHaveAttribute('inert');
    expect(within(note).getByRole('link', { name: /Read the story: Psyche/ })).toHaveAttribute('href', '/projects/psyche');
    fireEvent.click(cells[5]);
    expect(cells[3]).toHaveAttribute('aria-expanded', 'false');
    expect(cells[5]).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(cells[5]);
    expect(cells[5]).toHaveAttribute('aria-expanded', 'false');
    for (const [i, n] of COPY.NUMBERS.entries()) expect(document.getElementById(`av-note-${i}`)!.querySelector('a')).toHaveAttribute('href', n.href);
  });

  it('has the about and the contact', () => {
    render(<Home />);
    expect(screen.getByRole('region', { name: COPY.ABOUT.title })).toHaveTextContent(COPY.ABOUT.body[0]);
    expect(screen.getByRole('img', { name: /Bryce Rambach, smiling/ })).toBeInTheDocument();
    const hello = screen.getByRole('contentinfo');
    expect(within(hello).getByRole('link', { name: COPY.EMAIL })).toHaveAttribute('href', `mailto:${COPY.EMAIL}`);
    expect(within(hello).getByRole('button', { name: COPY.AVENUE.copy })).toBeInTheDocument();
  });

  it('says which sections are paper and which are ink', () => {
    const { container } = render(<Home />);
    expect([...container.querySelectorAll('section[data-tone], footer[data-tone]')].map(s => (s as HTMLElement).dataset.tone)).toEqual(['light', 'dark', 'dark', 'light', 'light', 'dark']);
  });
});

describe('The avenue project pages', () => {
  it('give every project with a page its own, and the router sends each one there', () => {
    for (const id of CHAPTER_ROUTES) {
      expect(chapter(id), id).not.toBeNull();
      expect(siteRoute(`/projects/${id}`), id).not.toEqual({ name: 'missing' });
    }
    for (const w of PAGED) expect(CHAPTER_ROUTES as readonly string[]).toContain(w.id);
  });

  it('open with the number, the name, the line and the cover, and end on the next project', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    for (const id of ['ai-teammate', 'psyche', 'dervo', 'trace', 'easeprint', 'dryline', 'comehome', 'arro']) {
      const c = chapter(id)!;
      const { unmount, container } = render(<Project id={id} />);
      expect(screen.getByRole('heading', { level: 1, name: c.name })).toBeInTheDocument();
      expect(screen.getByText(c.line)).toBeInTheDocument();
      expect(container.querySelector('.pg-cover-in')).toHaveAttribute('data-handover', id);
      expect(container.querySelector('.av-bullet')).toHaveTextContent(String(WORK.findIndex(w => w.id === id) + 1));
      const order = ['ai-teammate','dervo','psyche','trace','easeprint','dryline','comehome'];
      const next = order[(order.indexOf(id)+1)%order.length];
      expect(container.querySelector('.pg-next')).toHaveAttribute('href', '/projects/'+next);
      unmount();
    }
  });

  it('keep the AI teammate unnamed, at its old address too', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { container } = render(<Project id="jared" />);
    expect(screen.getByRole('heading', { level: 1, name: 'AI teammate' })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\bjared\b/i);
  });

  it('go round from the last project to the first', () => {
    expect(nextOf(PAGED[PAGED.length - 1].id)).toBe(PAGED[0]);
  });
});

describe('The avenue not found page', () => {
  it('says so and leads back in', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.useFakeTimers();
    render(<NotFound />);
    await act(async () => { vi.advanceTimersByTime(400); });
    vi.useRealTimers();
    expect(screen.getByRole('heading', { level: 1, name: 'Nothing here.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to the home page/ })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /See the work/ })).toHaveAttribute('href', '/#work');
  });
});

describe('The avenue words', () => {
  it('use no dashes, never say parked, and name no port, city or employer', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { container } = render(<><Home />{CHAPTER_ROUTES.map(id => <Project key={id} id={id} />)}</>);
    const texts = [container.textContent!, ...strings(COPY), ...strings(WORK)];
    const employer = [...BANNED, /\bdd\b/i, /\bcontract/i, /\bfreelanc/i];
    for (const t of texts) {
      expect(t, t).not.toMatch(DASHES);
      expect(t, t).not.toMatch(/parked/i);
      expect(t, t).not.toMatch(/\bport\b/i);
      expect(t, t).not.toMatch(CITY);
      for (const re of employer) expect(t, t).not.toMatch(re);
    }
  });

  it('name no city in the code either, so the nod stays in the drawing', () => {
    for (const f of ['grid.ts', 'Home.tsx', 'copy.ts', 'Odo.tsx', 'sections.tsx', 'Project.tsx', 'Spreads.tsx', 'demos/Teammate.tsx', 'demos/Psyche.tsx', 'demos/Dervo.tsx', 'demos/Trace.tsx', 'Tune.tsx', 'Cover.tsx', 'sandbox/Sandbox.tsx', 'sandbox/curves.ts', 'Sketch.tsx', 'Command.tsx', 'palette/Palette.tsx']) {
      const src = readFileSync(path.join(__dirname, f), 'utf8');
      expect(src, f).not.toMatch(CITY);
    }
  });
});

describe('The demos’ styles', () => {
  // Both live on one page: the playable Psyche up top and the case study under it. A bare .ps-node in the demo once
  // turned the study's boxes into 44px circles and piled its diagram onto the next heading.
  it('never reach a class the case studies use', () => {
    const css = (f: string) => readFileSync(path.join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const named = (s: string) => new Set([...s.matchAll(/\.([a-z][\w-]*)/g)].map(m => m[1]));
    const studies = new Set([...named(css('../block/psyche.css')), ...named(css('../block/teammate.css'))]);
    const loose = [...css('demos/demos.css').matchAll(/(?:^|[{}])\s*([^{}@;]+)\{/g)]
      .flatMap(m => m[1].split(',')).map(s => s.trim())
      .filter(s => !/^\.(dm|th-demo|tm-phone)\b/.test(s) && [...named(s)].some(c => c.includes('-') && studies.has(c)));
    expect(loose).toEqual([]);
  });
});
