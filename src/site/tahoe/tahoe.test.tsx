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

  it('can change the light from both ends of the dial and from the painting', () => {
    render(<Home />);
    const dial = screen.getByRole('slider', { name: 'Time of day' });
    fireEvent.click(screen.getByRole('button', { name: 'Daylight' }));
    expect(dial).toHaveAttribute('aria-valuetext', '12:00 PM');
    fireEvent.click(screen.getByRole('button', { name: 'Moonlight' }));
    expect(dial).toHaveAttribute('aria-valuetext', '12:00 AM');
    fireEvent.click(screen.getByRole('button', { name: 'Return to sunset' }));
    expect(dial).toHaveAttribute('aria-valuetext', '6:00 PM');
    expect(screen.getAllByRole('link', { name: 'Drive the 911' })[0]).toHaveAttribute('href', '/drive');
  });

  it('moves between the four previews by keyboard and keeps private work on the page', () => {
    render(<Home />);
    for (const id of FEATURED) {
      const project = WORK.find(w => w.id === id)!;
      const tab = screen.getByRole('tab', { selected: true });
      expect(tab).toHaveAccessibleName(project.name);
      expect(screen.getByRole('link', {name:'Read the story'})).toHaveAttribute('href', project.href);
      expect(screen.getByRole('tabpanel')).toHaveAccessibleName(project.name);
      fireEvent.keyDown(tab, { key:'ArrowRight' });
    }
    expect(screen.getByRole('tab', {selected:true})).toHaveAccessibleName('AI teammate');
    for (const w of WORK.slice(4)) {
      const entry = within(document.getElementById('more-' + w.id)!);
      if (w.href) expect(entry.getByRole('link')).toHaveAttribute('href',w.href);
      else expect(entry.getByRole('button')).toHaveAttribute('aria-haspopup','dialog');
    }
  });
});
