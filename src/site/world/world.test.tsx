import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../banned-names';
import { layout } from '../lakeside/layout';
import { Sim } from '../lakeside/sim';
import * as AV from '../avenue/copy';
import { holidayNow, openingYear, SEASON_AT } from './holiday';
import Home from './Home';
import { WORLD } from './copy';
import { fallbackTint, tintOf } from './tint';

const DASHES = /[–—]/;
const CITY = /\bs[f]\b|\bn[y]c\b|san fr[a]ncisco|new y[o]rk|manh[a]ttan|brookl[y]n|incl[i]ne|br[o]adway/i;

afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });

describe('The living world home', () => {
  it('leads with the name over the lake, the role, the line and a way to reach me', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bryce Rambach' })).toBeInTheDocument();
    expect(screen.getAllByText(AV.AVENUE.role).length).toBeGreaterThan(0);
    expect(screen.getByText(/I build AI systems and software/)).toHaveTextContent(AV.HERO.line);
    expect(screen.getByRole('img', { name: WORLD.art })).toBeInTheDocument();
    const mail = screen.getAllByRole('link').filter(a => a.getAttribute('href') === `mailto:${AV.EMAIL}`);
    expect(mail.length).toBeGreaterThan(1);
  });

  it('keeps every section: the work, the numbers, the rest of the work, about and hello', () => {
    render(<Home />);
    for (const id of AV.FEATURED) expect(document.getElementById(`work-${id}`)).not.toBeNull();
    expect(screen.getByRole('heading', { name: AV.AVENUE.numbers })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: AV.AVENUE.more })).toBeInTheDocument();
    expect(document.getElementById('about')).not.toBeNull();
    expect(document.getElementById('contact')).not.toBeNull();
    // The numbers are pictures of dots; each button says its real figure and what it counts.
    expect(screen.getByRole('button', { name: `53,793, ${AV.NUMBERS[3].k}` })).toBeInTheDocument();
  });

  it('stands on one field of dots: the words keep it quiet under them and the rules are drawn in it', () => {
    const { container } = render(<Home />);
    const home = container.querySelector('.wd-home')!;
    // Without WebGL (as here) the field stands aside and the page keeps its own dots and rules.
    expect(home).toHaveAttribute('data-field', 'off');
    expect(container.querySelector('.wd-field canvas')).not.toBeNull();
    // One lake at each end, both for a screen reader, and no canvas of their own.
    expect(screen.getByRole('img', { name: WORLD.art })).toBeInTheDocument();
    expect(container.querySelectorAll('canvas')).toHaveLength(1 + container.querySelectorAll('.wd-dp canvas').length);
    // The eyebrow, the readout, every section's name, the demos and the footer's small print keep the dots quiet.
    for (const sel of ['.wd-meta span', '.wd-hud', '#av-work', '#av-num', '#av-more', '#av-about', '#av-hello', '.av-sp-plate', '.av-fine', '.av-mail']) {
      for (const el of container.querySelectorAll(sel)) expect(Number(el.getAttribute('data-quiet')), sel).toBeGreaterThan(0.4);
    }
    // Every rule the sections had is a row of the field's dots now, and the ones you can point at light up.
    expect(container.querySelectorAll('.av-sec[data-rule]').length).toBe(container.querySelectorAll('.av-sec').length);
    expect(container.querySelectorAll('.av-board-grid li[data-rule][data-glow]')).toHaveLength(AV.NUMBERS.length);
    expect(container.querySelectorAll('.av-rows li[data-rule][data-glow]').length).toBeGreaterThan(3);
  });

  it('turns the year from a slider and a glyph per season, and switches the lights', () => {
    render(<Home />);
    const slider = screen.getByRole('slider', { name: 'Season' });
    expect(slider).toHaveAttribute('tabindex', '0');
    const dial = within(slider.parentElement!);
    for (const s of ['Spring', 'Summer', 'Autumn', 'Winter']) expect(dial.getByRole('button', { name: s })).toBeInTheDocument();
    const lights = dial.getByRole('button', { name: 'Holiday lights' });
    const was = lights.getAttribute('aria-pressed');
    act(() => lights.click());
    expect(lights.getAttribute('aria-pressed')).not.toBe(was);
    expect(sessionStorage.getItem('wd-glow')).toBe(was === 'true' ? '0' : '1');
  });

  it('uses no dashes and names no city or employer, in its words or its code', () => {
    const { container } = render(<Home />);
    const employer = [...BANNED, /\bdd\b/i, /\bcontract/i, /\bfreelanc/i];
    for (const t of [container.textContent!, ...Object.values(WORLD)]) {
      expect(t, t).not.toMatch(DASHES);
      expect(t, t).not.toMatch(CITY);
      for (const re of employer) expect(t, t).not.toMatch(re);
    }
    for (const dir of [__dirname, path.join(__dirname, '../lakeside')]) {
      for (const f of readdirSync(dir).filter(f => /\.(tsx?|css)$/.test(f) && !f.includes('.test.'))) {
        const src = readFileSync(path.join(dir, f), 'utf8');
        expect(src, f).not.toMatch(DASHES);
        // The stylesheets name the SF Mono face, which isn't a place.
        if (!f.endsWith('.css')) expect(src, f).not.toMatch(CITY);
      }
    }
  });
});

describe('The holiday', () => {
  it('keeps the lights from December to Twelfth Night, unless asked otherwise', () => {
    expect(holidayNow(new Date(2026, 11, 3), '')).toBe(true);
    expect(holidayNow(new Date(2027, 0, 6), '')).toBe(true);
    expect(holidayNow(new Date(2027, 0, 7), '')).toBe(false);
    expect(holidayNow(new Date(2026, 6, 4), '')).toBe(false);
    expect(holidayNow(new Date(2026, 6, 4), '?glow=1')).toBe(true);
    expect(holidayNow(new Date(2026, 11, 3), '?glow=0')).toBe(false);
  });

  it('opens on a winter night in the holiday and in the calendar season otherwise', () => {
    expect(openingYear(true)).toBeCloseTo(SEASON_AT.winter, 1);
    expect(Math.floor(openingYear(false, new Date(2026, 6, 4)) * 4)).toBe(1);
    expect(Math.floor(openingYear(false, new Date(2026, 9, 4)) * 4)).toBe(2);
  });

  it('brings the night and the lights in winter only, and lets a drag take the year anywhere', () => {
    const sim = new Sim(layout(1.6), SEASON_AT.winter);
    sim.holiday = true;
    sim.settle();
    expect(sim.lights).toBeGreaterThan(0.9);
    expect(sim.night).toBeGreaterThan(0.9);
    sim.target = SEASON_AT.summer;
    for (let t = 0; t < 4; t += 1 / 60) sim.step(1 / 60);
    expect(sim.season).toBe('summer');
    expect(sim.lights).toBeLessThan(0.05);
    sim.target = null;
    const at = sim.at;
    for (let t = 0; t < 1; t += 1 / 60) sim.step(1 / 60);
    expect(sim.at).toBeGreaterThan(at);
  });

  it('answers a tap on the lake, the willow and the night sky', () => {
    const L = layout(1.6), sim = new Sim(L, SEASON_AT.winter);
    sim.holiday = true;
    sim.settle();
    expect(sim.tap(L.crown[0], L.crown[1])).toBe('tree');
    expect(sim.ps.length).toBeGreaterThan(0);
    expect(sim.tap(L.aspect / 2 - 0.1, L.hz - 0.03)).toBe('water');
    expect(sim.ripples.length).toBeGreaterThan(0);
    expect(sim.tap(L.aspect / 2 - 0.1, 0.92)).toBe('sky');
    expect(sim.shootNow()[3]).toBe(1);
  });
});

describe('The tint', () => {
  it('turns the scene into colors the page can wear, warm at night', () => {
    const day = fallbackTint('summer', 0), night = fallbackTint('winter', 1);
    expect(day.season).toBe('summer');
    expect(night.light).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
    const t = tintOf({ light: [1, 1, 1], accent: [1, 1, 1], sky: [0, 0, 0], season: 'winter', night: 1 });
    const [r, , b] = t.light.match(/\d+/g)!.map(Number);
    expect(r).toBeGreaterThan(b);
  });
});
