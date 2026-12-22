import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../banned-names';
import { FEATURED, VELENIC } from '../avenue/copy';
import { WORK } from '../avenue/work';
import Home from './Home';
import { damped } from './parallax';
import { impulseEvent, landing, onImpulse, splashBridge } from './lake/impulse';
import BallFlight, { type BallFrame } from './BallFlight';
import { impact } from './swing/pose';
import { setSound } from '../avenue/tick';
import { settlePrint, strike, trackFlight } from './soundscape';
import Project from '../avenue/Project';
import { useSiteRoute } from '../navigate';

const EMAIL = 'bryce.rambach@gmail.com';

describe('Tahoe', () => {
  it('leads with Bryce’s founding role and links to Velenic', () => {
    const { container } = render(<Home />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Bryce Rambach');
    const intro = within(screen.getByRole('region', { name: 'Bryce Rambach' }));
    expect(intro.getByText('Founding Engineer at')).toHaveTextContent('Founding Engineer at Benchmark Motion');
    expect(intro.getByRole('link', { name: 'Benchmark Motion' })).toHaveAttribute('href', 'https://www.benchmarksports.com/');
    expect(intro.getByRole('link', { name: 'Velenic' })).toHaveAttribute('href', VELENIC.href);
    const about = screen.getByRole('region', { name: 'About me' });
    expect(about).toHaveTextContent('I’m a Founding Engineer at Benchmark Motion in Irvine.');
    expect(about).toHaveTextContent('Lake Tahoe is home.');
    expect(screen.queryByRole('link', {name:'Studio table'})).toBeNull();
    expect(within(about).getByRole('link', { name: 'Benchmark Motion' })).toHaveAttribute('href', 'https://www.benchmarksports.com/');
    expect(within(about).getByRole('link', { name: 'Velenic' })).toHaveAttribute('href', VELENIC.href);
    expect(screen.getByRole('link', { name: EMAIL })).toHaveAttribute('href', 'mailto:' + EMAIL);
    expect(screen.queryByRole('navigation', { name: 'Side quests' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Would you ship it?' })).not.toBeInTheDocument();
    for (const banned of BANNED) expect(container.textContent).not.toMatch(banned);
    expect(container.textContent).not.toMatch(/[\u2013\u2014]|\bjared\b/i);
  });

  it('keeps the sunset illustration free of controls and shortcuts', () => {
    render(<Home />);
    fireEvent.keyDown(window, { key:'k', metaKey:true });
    expect(screen.queryByRole('button', {name:/Command bar/})).not.toBeInTheDocument();
    const hero = within(screen.getByRole('region', { name: 'Bryce Rambach' }));
    expect(hero.getByRole('img')).toHaveAttribute('src', '/tahoe/sunset.webp');
    expect(hero.queryByRole('slider')).not.toBeInTheDocument();
    expect(hero.queryByRole('button')).not.toBeInTheDocument();
    expect(hero.queryByRole('group', {name:'Lake light'})).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Drive the 911' })).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/drive"]')).toBeNull();
  });

  it('keeps the golf study keyboard accessible without WebGL', () => {
    render(<Home />);
    const study = within(screen.getByRole('region', {name:'Benchmark Motion'}));
    expect(study.getByRole('link', {name:'Benchmark Motion'})).toHaveAttribute('href','https://www.benchmarksports.com/');
    expect(study.queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector('.th-study input')).toBeNull();
    const slider = study.getByRole('slider',{name:'Golf swing'});
    expect(slider).toHaveAttribute('aria-valuetext','Address');
    const ball = document.querySelector('.th-ball')!;
    fireEvent.keyDown(slider,{key:'End'});
    expect(Number(ball.getAttribute('cy'))).toBeLessThan(472);
    fireEvent.keyDown(slider,{key:'Home'});
    expect(slider).toHaveAttribute('aria-valuetext','Address');
    expect(Number(ball.getAttribute('cy'))).toBeGreaterThan(455);
    const x = ball.getAttribute('cx');
    fireEvent.keyDown(slider,{key:'ArrowUp'});
    expect(ball.getAttribute('cx')).not.toEqual(x);
  });

  it('keeps one atmospheric canvas behind the chapters and visible plates without WebGL', () => {
    const {container} = render(<Home />);
    const fields = container.querySelectorAll('canvas.th-light');
    expect(fields).toHaveLength(1);
    expect(fields[0]).toHaveAttribute('aria-hidden','true');
    expect(fields[0]).not.toHaveAttribute('data-live');
    expect(container.querySelector('.th-sunroom,.th-handoff,main [data-arrive],.th-heading svg')).toBeNull();
    expect(screen.getByText('01 / WORK')).toHaveAttribute('aria-hidden','true');
    expect(screen.getByText('02 / ABOUT')).toHaveAttribute('aria-hidden','true');
    const art = [...container.querySelectorAll('.th-art')];
    // Without WebGL every sheet is its finished picture, with what happens on it already done.
    expect(art.map(a => a.querySelector('.th-plate img')?.getAttribute('src')))
      .toEqual(['ai-teammate','dervo','psyche','trace'].map(id => `/tahoe/prints/${id}.webp`));
    for (const sheet of art) {
      expect(sheet).toHaveAttribute('data-act','done');
      expect(sheet).not.toHaveAttribute('data-press');
      expect(within(sheet as HTMLElement).getByRole('img', {name:/Example|One real choice/})).toBeInTheDocument();
    }
    expect(art[0]).toHaveTextContent('this invoice only');
    expect(art[1]).toHaveTextContent('Wants your review');
    expect(art[2]).toHaveTextContent('21 years earlier');
    expect(art[3]).toHaveTextContent('Run tests with pnpm vitest run.');
  });

  it('numbers and signs the series in order', () => {
    render(<Home />);
    const work = screen.getByRole('region', {name:'Selected work'});
    expect([...work.querySelectorAll('.th-pencil')].map(el => el.textContent))
      .toEqual(['1/4Paid pilot','2/4Mac app','3/4AI simulation','4/4Developer tool']);
    expect(work.querySelectorAll('.th-signed svg')).toHaveLength(4);
  });

  it('shows the proof for the row under the keyboard', () => {
    render(<Home />);
    const shown = () => document.querySelector('.th-proof [data-on]')?.getAttribute('data-handover');
    fireEvent.focus(within(document.getElementById('more-dryline')!).getByRole('link'));
    expect(shown()).toBe('dryline');
    fireEvent.focus(within(document.getElementById('more-receipts')!).getByRole('button'));
    expect(shown()).toBe('receipts');
  });

  it('leaves the golfer in charge without WebGL or with reduced motion', () => {
    const connect = vi.fn();
    const first = render(<BallFlight connect={connect} />);
    expect(first.container.querySelector('canvas.th-flight')).toHaveAttribute('aria-hidden','true');
    expect(connect).not.toHaveBeenCalled();
    first.unmount();
    vi.stubGlobal('WebGL2RenderingContext',class {});
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), {matches:true}));
    const context = vi.spyOn(HTMLCanvasElement.prototype,'getContext');
    try {
      const next = render(<BallFlight connect={connect} />);
      expect(context).not.toHaveBeenCalled();
      expect(connect).not.toHaveBeenCalled();
      next.unmount();
    } finally {
      context.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('draws at exact contact in the golfer frame, then rewinds below impact', async () => {
    const draw = vi.fn(), dispose = vi.fn();
    const connect = vi.fn();
    vi.doMock('./swing/flight', () => ({createFlight:() => ({draw,dispose})}));
    vi.stubGlobal('WebGL2RenderingContext',class {});
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), {matches:false}));
    const view = render(<>
      <div className="th-study" />
      <section id="work" />
      <BallFlight connect={connect} />
    </>);
    try {
      const work = document.getElementById('work')!;
      vi.spyOn(work,'getBoundingClientRect').mockReturnValue(new DOMRect(0,innerHeight+600,500,500));
      vi.spyOn(view.container.querySelector('.th-study')!,'getBoundingClientRect').mockReturnValue(new DOMRect(100,20,500,400));
      await waitFor(() => expect(connect).toHaveBeenCalledOnce());
      const frame:BallFrame = connect.mock.calls[0][0]();
      const settle = () => fireEvent(window,new Event('site:settle'));
      settle();
      frame(impact,.5,.75);
      expect(draw).toHaveBeenLastCalledWith(innerWidth,innerHeight,expect.any(Number),350,320,0,Infinity,true);
      settle();
      expect(draw.mock.calls.at(-1)?.[7]).toBe(true);
      frame(impact-.001,.5,.75);
      settle();
      expect(draw.mock.calls.at(-1)?.[7]).toBe(false);
    } finally {
      view.unmount();
      vi.doUnmock('./swing/flight');
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('sends one impulse to the moonlit water per crossing and rearms in reverse', () => {
    const day = vi.fn(), night = vi.fn();
    const stopDay = onImpulse(false,day), stopNight = onImpulse(true,night);
    const splash = splashBridge();
    try {
      expect(impulseEvent).toBe('tahoe-water-impulse');
      expect(splash(1)).toBe(false);
      for (const t of [0,.62,.99,1,1,1]) splash(t);
      expect(night).toHaveBeenCalledTimes(1);
      expect(night).toHaveBeenCalledWith({...landing,night:true,strength:1,radius:.032});
      expect(day).not.toHaveBeenCalled();
      expect(splash(.98)).toBe(false);
      expect(splash(1)).toBe(true);
      expect(night).toHaveBeenCalledTimes(2);
      stopNight();
      splash(.81);
      splash(1);
      expect(night).toHaveBeenCalledTimes(2);
    } finally {
      stopDay();
      stopNight();
    }
  });

  it('gates all three cues behind the forest switch and clears them on mute', () => {
    const start = vi.fn(), close = vi.fn(async () => {});
    const play = vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(() => {});
    const view = render(<Home />);
    const button = screen.getByRole('button',{name:'Forest sounds'});
    const splash = () => window.dispatchEvent(new CustomEvent(impulseEvent,{detail:landing}));
    const cues = () => { strike(); settlePrint(); splash(); };
    try {
      expect(button).toHaveAttribute('aria-pressed','false');
      vi.stubGlobal('AudioContext',undefined);
      fireEvent.click(button);
      expect(play).toHaveBeenCalled();
      expect(cues).not.toThrow();

      // A remembered opt-in can unlock on the first gesture in a fresh tab.
      const param = {setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()};
      const node = () => ({
        frequency:param, gain:param, Q:{}, connect:(next:unknown) => next, start, stop:vi.fn(),
      });
      vi.stubGlobal('AudioContext',class {
        sampleRate = 44100;
        currentTime = 1;
        state = 'running';
        createBuffer = () => ({ getChannelData:() => new Float32Array(100) });
        createOscillator = node;
        createGain = node;
        createBufferSource = node;
        createBiquadFilter = node;
        close = close;
      });
      fireEvent.pointerDown(document);
      strike();
      expect(start).toHaveBeenCalled();
      const hit = start.mock.calls.length;
      strike();
      expect(start).toHaveBeenCalledTimes(hit);
      settlePrint();
      const paper = start.mock.calls.length;
      expect(paper).toBeGreaterThan(hit);
      // Direct anchor arrival has no preceding airborne frame.
      splash();
      expect(start).toHaveBeenCalledTimes(paper);
      trackFlight(.92);
      splash();
      expect(start.mock.calls.length).toBeGreaterThan(paper);
      fireEvent.click(button);
      expect(pause).toHaveBeenCalled();
      expect(close).toHaveBeenCalledOnce();
      start.mockClear();
      fireEvent.pointerDown(document);
      trackFlight(.98);
      cues();
      expect(start).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      setSound(false);
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it('damps velocity consistently across frame rates and settles after reversal', () => {
    const a = damped(20), b = damped(20);
    for (const target of [1,-1,0]) {
      for (let i=0; i<30; i++) {
        b(target,1/120);
        const sample = a(target,1/60);
        expect(sample).toBeCloseTo(b(target,1/120),3);
        expect(Math.abs(sample)).toBeLessThanOrEqual(1);
      }
    }
    expect(a(0,.2)).toBe(0);
  });

  it('gives each featured project a direct link and a plate gallery', () => {
    render(<Home />);
    for (const id of FEATURED) {
      const project = WORK.find(w => w.id === id)!;
      const card = within(screen.getByRole('article', {name:project.name}));
      expect(card.getByRole('link')).toHaveAttribute('href',project.href);
      expect(card.getByRole('button',{name:'Inspect plates for '+project.name})).toHaveAttribute('aria-haspopup','dialog');
    }
    expect(screen.queryByText(/Try demo|Walk it back/i)).not.toBeInTheDocument();
    expect(document.getElementById('more-arro')).toBeNull();
    for (const w of WORK.slice(4).filter(w=>w.id!=='arro')) {
      const entry = within(document.getElementById('more-' + w.id)!);
      if (w.href) expect(entry.getByRole('link')).toHaveAttribute('href', w.href);
      else expect(entry.getByRole('button')).toHaveAttribute('aria-haspopup','dialog');
    }
  });

  it('keeps the main chapters in reading order and the best proof first', () => {
    render(<Home />);
    expect(screen.getAllByRole('heading', {level:2}).map(h => h.textContent?.replace(/^0\d/, '')))
      .toEqual(['Benchmark Motion', 'Selected work', 'About me', 'Contact']);
    const work = screen.getByRole('region', {name:'Selected work'});
    expect(within(work).getAllByRole('article').map(a => a.getAttribute('aria-labelledby')))
      .toEqual(['title-ai-teammate','title-dervo','title-psyche','title-trace']);
    expect(screen.queryByText(/Off the clock|Get in touch/)).not.toBeInTheDocument();
    expect(document.querySelector('#th-postcards, a[href="#th-postcards"]')).toBeNull();
  });

  it('gives case study readers two ways in and returns focus to Selected work', async () => {
    // Render the real pages on either side of the root's client-side route handler.
    function Portfolio() {
      const route = useSiteRoute({name:'home'}, () => async () => {});
      return route.name === 'home' ? <Home /> : <Project id="ai-teammate" />;
    }
    const prior = {state:history.state, url:window.location.href, scroll: HTMLElement.prototype.scrollIntoView};
    HTMLElement.prototype.scrollIntoView = vi.fn();
    const top = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    try {
      history.replaceState(null, '', '/');
      render(<Portfolio />);
      fireEvent.click(within(document.getElementById('title-ai-teammate')!.closest('article')!).getByRole('link'));
      expect(await screen.findByRole('heading', {level:1,name:'AI teammate'})).toBeVisible();
      expect(screen.getByRole('main')).toHaveFocus();
      for (const [name, anchor] of [['Try the invoice demo', '#invoice'], ['How I built it', '#how-i-built-it']]) {
        expect(screen.getByRole('link', {name})).toHaveAttribute('href', anchor);
        expect(document.getElementById(anchor.slice(1))).toHaveAttribute('tabindex', '-1');
      }
      expect(screen.getByRole('link', {name:'Next project Dervo'})).toHaveAttribute('href', '/projects/dervo');
      fireEvent.click(within(document.getElementById('top')!).getByRole('link',{name:'All work'}));
      const work = await screen.findByRole('region', {name:'Selected work'});
      await waitFor(() => expect(work).toHaveFocus());
      expect(window.location.hash).toEqual('#work');
    } finally {
      history.replaceState(prior.state, '', prior.url);
      HTMLElement.prototype.scrollIntoView = prior.scroll;
      top.mockRestore();
    }
  });

  it('opens the real model decision inside the AI teammate case study', async () => {
    render(<Project id="ai-teammate" />);
    expect(await screen.findByRole('heading', { name: 'Would you ship it?' }, {timeout:4000})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Check privacy'}));
    expect(screen.getByText('More failures')).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:'Hold it'}));
    expect(screen.getByText('I held it too.')).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:'Start over'}));
    expect(screen.getByText('Not shown yet')).toBeVisible();
  });

  it.each([
    ['AI teammate', 'ai-teammate', 'jared', ['Overview', 'Thread', 'Text'], ['card', 'thread', 'text']],
    ['Dervo', 'dervo', 'dervo', ['Catch up', 'Thread', 'Sunrise'], ['catch-up', 'thread', 'sunrise']],
    ['Psyche', 'psyche', 'psyche', ['Coast', 'History', 'Night'], ['coast', 'history', 'night']],
    ['Trace', 'trace', 'trace', ['Today', 'Fixes', 'Replay'], ['card', 'fixes', 'replay']],
  ] as const)('shows all three plates and the full story for %s', (name, id, directory, labels, files) => {
    const previous = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    try {
      render(<Home />);
      const trigger = screen.getByRole('button', {name:'Inspect plates for '+name});
      trigger.focus();
      fireEvent.click(trigger);
      const dialog = screen.getByRole('dialog', {name});
      const gallery = within(dialog);
      expect(gallery.getByRole('link', {name:/Read the story/})).toHaveAttribute('href', '/projects/'+id);
      expect(gallery.getByRole('list', {name:'Key facts'}).children).toHaveLength(3);
      labels.forEach((label,i) => {
        const button = gallery.getByRole('button', {name:label});
        fireEvent.click(button);
        expect(button).toHaveAttribute('aria-pressed','true');
        expect(gallery.getByRole('img')).toHaveAttribute('src', '/projects/'+directory+'/'+files[i]+'.jpg');
      });
      fireEvent(dialog,new Event('close'));
      expect(dialog).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    } finally {
      HTMLDialogElement.prototype.showModal = previous;
    }
  });

  it('copies the same address the footer displays', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const previous = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {writeText} });
    try {
      render(<Home />);
      fireEvent.click(screen.getByRole('button', {name:'Copy email'}));
      expect(await screen.findByText('Copied')).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledWith(EMAIL);
    } finally {
      if (previous) Object.defineProperty(navigator, 'clipboard', previous);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('pairs the bio with an upright photo and a separate mountain layer', () => {
    render(<Home />);
    const about = screen.getByRole('region', {name:'About me'});
    expect(about).toHaveTextContent('I like owning everything from the API to the words on the buttons.');
    expect(about).toHaveTextContent('Irvine, CA · Lake Tahoe, NV');
    const plate = within(about).getByRole('figure');
    expect(within(plate).getByRole('img', {name:'Bryce Rambach'})).toHaveAttribute('src','/home/headshot.webp');
    expect(plate.querySelector('.th-ridge')).toHaveAttribute('aria-hidden','true');
    expect(plate.querySelector('figcaption,canvas')).toBeNull();
    expect(about.nextElementSibling).toBeNull();
    expect(document.querySelector('#main + #contact .th-night img')).toHaveAttribute('src','/tahoe/night.webp');
  });

  it('switches to midnight glass at contact and restores daylight on the return trip', () => {
    vi.stubGlobal('scrollY', 2500);
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), {matches:false}));
    try {
      render(<Home />);
      const header = screen.getByRole('banner');
      const contact = document.getElementById('contact')!;
      let top = window.innerHeight;
      const rect = (y:number, height:number) => new DOMRect(0, y, window.innerWidth, height);
      vi.spyOn(contact,'getBoundingClientRect').mockImplementation(() => rect(top, window.innerHeight));
      const settle = () => fireEvent(window,new Event('site:settle'));
      settle();
      expect(header).toHaveClass('pinned');
      expect(header).not.toHaveAttribute('data-night');
      expect(header).not.toHaveClass('night');
      top = 64;
      settle();
      expect(header).toHaveClass('night');
      expect(header).toHaveAttribute('data-night','true');
      expect(within(header).getByRole('link',{name:'Contact'})).toHaveAttribute('aria-current','location');
      top = window.innerHeight;
      settle();
      expect(header).not.toHaveAttribute('data-night');
      expect(header).not.toHaveClass('night');
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});
