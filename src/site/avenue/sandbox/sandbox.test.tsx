import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../../banned-names';
import { springCss, SPRINGS } from '../spring';
import { streets, nearest } from '../grid';
import { bezier, brief, curveCode, springCode, springStats } from './curves';
import Sandbox from './Sandbox';

afterEach(() => vi.restoreAllMocks());

describe('The sandbox sums', () => {
  it('trace a cubic-bezier the way CSS does', () => {
    const ease = bezier([0.25, 0.1, 0.25, 1]);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.8024, 3);
    const lin = bezier([0, 0, 1, 1]);
    for (const t of [0.1, 0.37, 0.8]) expect(lin(t)).toBeCloseTo(t, 5);
  });

  it('read a spring the same way the page writes it', () => {
    const d = springStats(SPRINGS.detent);
    expect(d.ms).toBe(springCss(SPRINGS.detent).ms);
    expect(d.over).toBeGreaterThan(0.06);
    expect(d.over).toBeLessThan(0.09);
    expect(springStats(SPRINGS.glide).over).toBeLessThan(0.001);
  });

  it('write the motion out for CSS and for Framer Motion', () => {
    expect(springCode(SPRINGS.snappy, 'framer')).toBe('transition={{ type: "spring", stiffness: 520, damping: 40, mass: 1 }}');
    expect(springCode(SPRINGS.snappy, 'css')).toMatch(/^transition: transform \d+ms linear\(0, .*, 1\);$/);
    expect(curveCode([0.16, 1, 0.3, 1], 800, 'css')).toBe('transition: transform 800ms cubic-bezier(0.16, 1, 0.3, 1);');
    expect(curveCode([0.16, 1, 0.3, 1], 800, 'framer')).toBe('transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}');
    const css = springCode(SPRINGS.detent, 'css');
    expect(brief(css)).toMatch(/linear\(0, [\d.]+, [\d.]+, [\d.]+, … [\d.]+, 1\);$/);
    expect(brief(css).length).toBeLessThan(css.length);
  });

  it('find the street corner nearest a point', () => {
    const g = streets(1440, 48);
    const c = nearest(g, g.first + g.span * 2 + 9, g.y0 + g.street * 3 - 4);
    expect(c).toMatchObject({ i: 2, j: 3 });
    expect(c.x).toBeCloseTo(g.first + g.span * 2, 6);
    expect(nearest(g, 300, -40).j).toBe(0);
  });
});

describe('The motion sandbox', () => {
  it('starts on the site’s detent spring and swaps to another of its springs', () => {
    render(<Sandbox open onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'detent' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Framer Motion' }));
    expect(screen.getByText(/stiffness: 900, damping: 38, mass: 1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'glide' }));
    expect(screen.getByRole('button', { name: 'glide' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/stiffness: 70, damping: 17, mass: 1/)).toBeInTheDocument();
  });

  it('turns a knob from the keyboard, off any of the presets', () => {
    render(<Sandbox open onClose={() => {}} />);
    const stiff = screen.getByRole('slider', { name: 'Stiffness' });
    fireEvent.keyDown(stiff, { key: 'ArrowRight' });
    expect(stiff).toHaveAttribute('aria-valuenow', '910');
    fireEvent.keyDown(stiff, { key: 'ArrowLeft', shiftKey: true });
    expect(stiff).toHaveAttribute('aria-valuenow', '810');
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Mass' }), { key: 'End' });
    expect(screen.getByRole('slider', { name: 'Mass' })).toHaveAttribute('aria-valuenow', '4');
    const chips = within(screen.getByRole('group', { name: 'This site’s springs' })).getAllByRole('button');
    for (const c of chips) expect(c).toHaveAttribute('aria-pressed', 'false');
  });

  it('edits a curve by its handles and copies the whole thing', async () => {
    const write = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    render(<Sandbox open onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Curve' }));
    expect(screen.getByRole('button', { name: 'expo-out' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('transition: transform 800ms cubic-bezier(0.16, 1, 0.3, 1);')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: /^First handle/ }), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('button', { name: /^Second handle/ }), { key: 'ArrowUp', shiftKey: true });
    expect(screen.getByText('transition: transform 800ms cubic-bezier(0.17, 1, 0.3, 1.1);')).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy' })); });
    expect(write).toHaveBeenCalledWith('transition: transform 800ms cubic-bezier(0.17, 1, 0.3, 1.1);');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    // A spring's easing is shown short and copied whole.
    fireEvent.click(screen.getByRole('button', { name: 'Spring' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Cop/ })); });
    const last = (write.mock.calls.at(-1) as unknown as [string])[0];
    expect(last).toBe(springCode(SPRINGS.detent, 'css'));
    expect(last).not.toMatch(/…/);
    // Role queries over the whole graph are slow in jsdom, more so with every test file running at once.
  }, 15000);

  it('uses no dashes and names no employer', () => {
    const { container } = render(<Sandbox open onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Curve' }));
    const text = container.textContent!;
    expect(text).not.toMatch(/[–—]/);
    for (const re of BANNED) expect(text).not.toMatch(re);
  });
});
