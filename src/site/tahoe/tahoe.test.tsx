import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../banned-names';
import { FEATURED, VELENIC } from '../avenue/copy';
import { WORK } from '../avenue/work';
import Home from './Home';
import { impulseEvent, onImpulse } from './lake/impulse';
import { crop, hourAt, onWater, shapeFor, SHAPES } from './lake/shore';
import { outOnLake } from './lake/night';
import { bed, caustics, waves } from './lake/tiles';
import { setSound } from '../avenue/tick';
import { splash, strike } from './soundscape';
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

  it('keeps the lake free of controls and shortcuts', () => {
    render(<Home />);
    fireEvent.keyDown(window, { key:'k', metaKey:true });
    expect(screen.queryByRole('button', {name:/Command bar/})).not.toBeInTheDocument();
    const hero = within(screen.getByRole('region', { name: 'Bryce Rambach' }));
    expect(hero.getByRole('img')).toHaveAttribute('src', '/tahoe/shore.webp');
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

  it('has one lake at the top and finished prints under it, with the scenery kept out of the way of a reader', () => {
    const {container} = render(<Home />);
    expect(container.querySelectorAll('.th-hero canvas')).toHaveLength(1);
    expect(container.querySelector('.th-hero')).not.toHaveAttribute('data-lake');
    expect(container.querySelector('.th-light,.th-flight,main [data-arrive]')).toBeNull();
    // Everything that slides with the scroll is a picture nobody has to read, apart from the portrait.
    const planes = [...container.querySelectorAll('.th-plane')];
    expect(planes.length).toBeGreaterThan(6);
    for (const plane of planes) expect(plane.closest('[aria-hidden=true]') || plane.getAttribute('alt') !== null).toBeTruthy();
    // No numbered chapters.
    expect(container.textContent).not.toMatch(/0\d\s*\/|\d\/4/);
    const art = [...container.querySelectorAll('.th-art')];
    expect(art.map(a => a.querySelector('.th-plate img')?.getAttribute('src')))
      .toEqual(['ai-teammate','dervo','psyche','trace'].map(id => `/tahoe/prints/${id}.webp`));
    for (const sheet of art) {
      expect(sheet).not.toHaveAttribute('data-press');
      expect(within(sheet as HTMLElement).getByRole('img', {name:/Example|One real choice/})).toBeInTheDocument();
    }
    expect(art[0]).toHaveTextContent('this invoice only');
    expect(art[1]).toHaveTextContent('Wants your review');
    expect(art[2]).toHaveTextContent('21 years earlier');
    expect(art[3]).toHaveTextContent('Run tests with pnpm vitest run.');
  });

  it('says what each print is on its wall label', () => {
    render(<Home />);
    const work = screen.getByRole('region', {name:'Selected work'});
    expect([...work.querySelectorAll('.th-wall')].map(el => [el.querySelector('h3')?.textContent, el.querySelector('.th-kind')?.textContent]))
      .toEqual([['AI teammate','Paid pilot'],['Dervo','Mac app'],['Psyche','AI simulation'],['Trace','Developer tool']]);
  });

  it('runs the swing from its timeline', () => {
    render(<Home />);
    const card = screen.getByRole('region', {name:'Benchmark Motion'});
    const line = within(card).getByRole('slider', {name:'Swing timeline'});
    const says = () => card.querySelector('.th-readout')?.textContent;
    fireEvent.change(line, {target:{value:'.365'}});
    expect(line).toHaveAttribute('aria-valuetext','At the top');
    expect(says()).toMatch(/^90° shoulders49° hips/);
    fireEvent.change(line, {target:{value:'.62'}});
    expect(line).toHaveAttribute('aria-valuetext','Impact');
    expect(says()).toMatch(/shoulders open.*hips open.*At impact/);
  });

  it('shows the proof for the row under the keyboard', () => {
    render(<Home />);
    const shown = () => document.querySelector('.th-proof [data-on]')?.getAttribute('data-handover');
    fireEvent.focus(within(document.getElementById('more-dryline')!).getByRole('link'));
    expect(shown()).toBe('dryline');
    fireEvent.focus(within(document.getElementById('more-receipts')!).getByRole('button'));
    expect(shown()).toBe('receipts');
  });

  it('sends an impulse to the lake it was meant for and no other', () => {
    const day = vi.fn(), night = vi.fn();
    const stopDay = onImpulse(false,day), stopNight = onImpulse(true,night);
    const hit = {u:.5,v:.2,strength:.5,radius:.02,night:false};
    const send = (detail: typeof hit) => window.dispatchEvent(new CustomEvent(impulseEvent,{detail}));
    try {
      send(hit);
      expect(day).toHaveBeenCalledExactlyOnceWith(hit);
      expect(night).not.toHaveBeenCalled();
      send({...hit,u:1.2});
      send({...hit,strength:2});
      expect(day).toHaveBeenCalledOnce();
      stopDay();
      send(hit);
      expect(day).toHaveBeenCalledOnce();
    } finally {
      stopDay();
      stopNight();
    }
  });

  it('gates both cues behind the forest switch and clears them on mute', () => {
    const start = vi.fn(), close = vi.fn(async () => {});
    const play = vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(() => {});
    const view = render(<Home />);
    const button = screen.getByRole('button',{name:'Forest sounds'});
    const cues = () => { strike(); splash(); };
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
      splash();
      expect(start.mock.calls.length).toBeGreaterThan(hit);
      fireEvent.click(button);
      expect(pause).toHaveBeenCalled();
      expect(close).toHaveBeenCalledOnce();
      start.mockClear();
      fireEvent.pointerDown(document);
      cues();
      expect(start).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      setSound(false);
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it('always shows the shore, and all of the lake’s height until a window is wider than the plate', () => {
    for (const [w,h] of [[1440,900],[1920,950],[390,844],[768,1024],[2560,1000]]) {
      const shape = shapeFor(w,h), [x,y,across,down] = crop(w,h,shape);
      expect(x+across).toBeCloseTo(shape.across);
      expect(y+down).toBeCloseTo(1);
      expect(across/down).toBeCloseTo(w/h);
      expect(x).toBeGreaterThanOrEqual(-1e-9);
      if (w/h <= shape.across) expect(down).toBe(1);
      expect(y).toBeLessThan(shape.sun[1]);
    }
    expect(shapeFor(390,844)).toBe(SHAPES.tall);
    // Exactly on the picture element's breakpoint, where the tall still is taken.
    expect(shapeFor(738,900)).toBe(SHAPES.tall);
    expect(shapeFor(1024,768)).toBe(SHAPES.wide);
  });

  it('starts the evening at the still, then sets the sun without moving the shore', () => {
    for (const shape of [SHAPES.wide, SHAPES.tall]) {
      const noon = hourAt(0, shape);
      expect(noon).toMatchObject({ horizon: shape.horizon, dusk: 0 });
      expect(noon.sun[1]).toBeCloseTo(shape.sun[1], 6);
      let last = noon;
      for (let p = .05; p <= 1.001; p += .05) {
        const hour = hourAt(p, shape);
        expect(hour.horizon).toBeGreaterThanOrEqual(last.horizon);
        expect(hour.sun[1]).toBeGreaterThanOrEqual(last.sun[1]);
        // The edge of the water is as far from your feet as it ever was.
        expect(hour.eye / (shape.shore - hour.horizon)).toBeCloseTo(noon.eye / (shape.shore - shape.horizon), 6);
        last = hour;
      }
      // Gone behind the range, which is never more than a fifth of the plate tall.
      expect(last.sun[1]).toBeGreaterThan(last.horizon - .1);
    }
  });

  it('knows water from sky and sand, and puts a tap further out the closer it is to the horizon', () => {
    const { wide } = SHAPES;
    expect(onWater(1,wide.horizon-.1,wide)).toBeNull();
    expect(onWater(1,.99,wide)).toBeNull();
    const near = onWater(wide.centre,.9,wide)!, far = onWater(wide.centre,.6,wide)!;
    expect(near.x).toBeCloseTo(0);
    expect(far.z).toBeGreaterThan(near.z*5);
  });

  it('lays the night lake out from the road, with the far shore a long way off', () => {
    const near = outOnLake(793, 780), far = outOnLake(793, 626), side = outOnLake(1143, 780);
    expect(near.x).toBeCloseTo(0);
    expect(side.x).toBeGreaterThan(0);
    expect(side.z).toBe(near.z);
    expect(far.z).toBeGreaterThan(near.z*20);
    // At the horizon itself, and above it, it stays a number.
    expect(Number.isFinite(outOnLake(400, 622).z)).toBe(true);
  });

  it('makes water that repeats, with as much light on the bottom as went in', () => {
    const swell = waves(64);
    const mean = (values: ArrayLike<number>) => Array.from(values).reduce((a,b) => a+b,0)/values.length;
    // The slopes average out, and what's left over is the roughness the sun's path is made from.
    expect(Math.abs(mean(swell.sx))).toBeLessThan(.02);
    expect(mean(swell.sx.map(v => v*v))+mean(swell.sy.map(v => v*v))).toBeCloseTo(1,3);
    const light = caustics(swell);
    expect(mean(light)).toBeGreaterThan(50);
    expect(mean(light)).toBeLessThanOrEqual(64);
    expect(Math.max(...light)).toBeGreaterThan(120);
    const stones = bed(64);
    const bare = Array.from({length:64*64},(_,i) => stones[i*4]).filter(h => !h).length/(64*64);
    expect(bare).toBeGreaterThan(.25);
    expect(bare).toBeLessThan(.85);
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

  it('pairs the bio with a photo in front of the Sierra', () => {
    render(<Home />);
    const about = screen.getByRole('region', {name:'About me'});
    expect(about).toHaveTextContent('I like owning everything from the API to the words on the buttons.');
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
