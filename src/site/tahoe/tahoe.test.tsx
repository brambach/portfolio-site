import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BANNED } from '../../banned-names';
import { EMAIL, FEATURED, VELENIC } from '../avenue/copy';
import { WORK } from '../avenue/work';
import Home from './Home';

describe('Tahoe', () => {
  it('leads with Bryce and his studio and keeps the old sites reachable', () => {
    const { container } = render(<Home />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Bryce Rambach');
    expect(screen.getByRole('link', { name: 'Velenic' })).toHaveAttribute('href', VELENIC.href);
    expect(screen.getByRole('link', { name: EMAIL })).toHaveAttribute('href', 'mailto:' + EMAIL);
    const trips = within(screen.getByRole('navigation', { name: 'Side quests' }));
    expect(trips.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/drive', '/work', '/?edition=winter']);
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
    expect(screen.getAllByRole('link', { name: 'Drive the 911' })[0]).toHaveAttribute('href', '/drive');
  });

  it('gives each featured project a direct link and a separate demo', () => {
    render(<Home />);
    for (const id of FEATURED) {
      const project = WORK.find(w => w.id === id)!;
      const card = within(screen.getByRole('article', {name:project.name}));
      expect(card.getByRole('link')).toHaveAttribute('href',project.href);
      expect(card.getByRole('button',{name:/Try demo/})).toHaveAttribute('aria-haspopup','dialog');
    }
    for (const w of WORK.slice(4)) {
      const entry = within(document.getElementById('more-' + w.id)!);
      if (w.href) expect(entry.getByRole('link')).toHaveAttribute('href', w.href);
      else expect(entry.getByRole('button')).toHaveAttribute('aria-haspopup','dialog');
    }
  });

  it('opens a handwritten note for each object', () => {
    render(<Home />);
    const desk = within(screen.getByRole('region',{ name:'Off the clock' }));
    expect(desk.getAllByRole('button')).toHaveLength(4);
    for (const b of desk.getAllByRole('button')) {
      const note = document.getElementById(b.getAttribute('aria-controls')!)!;
      expect(note).not.toBeVisible();
      fireEvent.click(b);
      expect(note).toBeVisible();
      fireEvent.click(b);
      expect(note).not.toBeVisible();
    }
  });
});
