import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../banned-names';
import { EMAIL, FEATURED, VELENIC } from '../avenue/copy';
import { WORK } from '../avenue/work';
import Home from './Home';
import Project from '../avenue/Project';
import { useSiteRoute } from '../navigate';

describe('Tahoe', () => {
  it('leads with Bryce and his studio without the side-quest block', () => {
    const { container } = render(<Home />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Bryce Rambach');
    expect(screen.getByRole('link', { name: 'Velenic' })).toHaveAttribute('href', VELENIC.href);
    expect(screen.getByRole('link', { name: EMAIL })).toHaveAttribute('href', 'mailto:' + EMAIL);
    expect(screen.queryByRole('navigation', { name: 'Side quests' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Would you ship it?' })).not.toBeInTheDocument();
    for (const banned of BANNED) expect(container.textContent).not.toMatch(banned);
    expect(container.textContent).not.toMatch(/[–—]|\bjared\b/i);
  });

  it('changes the light from the sky and keeps the page free of sliders and shortcuts', () => {
    render(<Home />);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key:'k', metaKey:true });
    expect(screen.queryByRole('button', {name:/Command bar/})).not.toBeInTheDocument();
    for (const light of ['moonlight','daylight','sunset']) {
      fireEvent.click(screen.getByRole('button',{name:'Switch to '+light}));
      expect(document.getElementById('top')).toHaveAttribute('data-light',light);
    }
    expect(screen.queryByRole('link', { name: 'Drive the 911' })).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/drive"]')).toBeNull();
  });

  it('gives each featured project a direct link and a separate demo', () => {
    render(<Home />);
    for (const id of FEATURED) {
      const project = WORK.find(w => w.id === id)!;
      const card = within(screen.getByRole('article', {name:project.name}));
      expect(card.getByRole('link')).toHaveAttribute('href',project.href);
      expect(card.getByRole('button',{name:/Try demo/})).toHaveAttribute('aria-haspopup','dialog');
    }
    expect(document.getElementById('more-arro')).toBeNull();
    expect(within(document.getElementById('top')!).getByRole('link',{name:'Read the case study'})).toHaveAttribute('href','/projects/ai-teammate');
    for (const w of WORK.slice(4).filter(w=>w.id!=='arro')) {
      const entry = within(document.getElementById('more-' + w.id)!);
      if (w.href) expect(entry.getByRole('link')).toHaveAttribute('href', w.href);
      else expect(entry.getByRole('button')).toHaveAttribute('aria-haspopup','dialog');
    }
  });

  it('keeps the main chapters in reading order and the best proof first', () => {
    render(<Home />);
    expect(screen.getAllByRole('heading', {level:2}).map(h => h.textContent?.replace(/^0\d/, '')))
      .toEqual(['Selected work', 'About me', 'Contact']);
    const work = screen.getByRole('region', {name:'Selected work'});
    expect(within(work).getAllByRole('article').map(a => a.getAttribute('aria-labelledby')))
      .toEqual(['title-ai-teammate','title-dervo','title-psyche','title-trace']);
    expect(screen.getByRole('link', {name:'Get in touch'})).toHaveAttribute('href', '#contact');
    expect(within(screen.getByRole('region', {name:'About me'})).getByRole('region', {name:'Off the clock'})).toBeVisible();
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
      fireEvent.click(within(document.getElementById('top')!).getByRole('link',{name:'Read the case study'}));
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

  it('opens both Dervo screens', () => {
    render(<Home />);
    const dialog = screen.getByRole('article', {name:'Dervo'}).querySelector('dialog')!;
    expect(dialog.querySelector('img')).toHaveAttribute('src','/cobalt/dervo-home.jpg');
    dialog.showModal = () => { dialog.open = true; };
    fireEvent.click(screen.getByRole('button',{name:'Thread report'}));
    expect(screen.getByText('Not checked')).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:'Enlarge Dervo screenshot'}));
    expect(screen.getByRole('img',{name:/A Dervo thread/})).toHaveAttribute('src','/cobalt/dervo-thread.jpg');
  });

  it('selects stops on the Tahoe map and turns the notes in both directions', () => {
    render(<Home />);
    const map = within(screen.getByRole('region', { name: 'Off the clock' }));
    const running = map.getByRole('button', { name: /^Running$/i });
    const tennis = map.getByRole('button', { name: /^Tennis$/i });
    expect(running).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(map.getByRole('button', { name: 'Next note' }));
    expect(tennis).toHaveAttribute('aria-pressed', 'true');
    expect(map.getByText(/Brisbane/)).toBeVisible();
    fireEvent.click(map.getByRole('button', { name: 'Previous note' }));
    fireEvent.click(map.getByRole('button', { name: 'Previous note' }));
    expect(map.getByText('Last run of the day')).toBeVisible();
    for (const name of ['Coffee', 'Snowboarding', 'Running']) {
      const card = map.getByRole('button', { name: new RegExp('^' + name + '$', 'i') });
      fireEvent.click(card);
      expect(card).toHaveAttribute('aria-pressed', 'true');
    }
    fireEvent.keyDown(running, {key:'ArrowRight'});
    expect(tennis).toHaveFocus();
    expect(tennis).toHaveAttribute('aria-pressed','true');
  });
});
