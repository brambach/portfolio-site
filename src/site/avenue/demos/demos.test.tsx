import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BANNED } from '../../../banned-names';
import Dervo from './Dervo';
import Psyche from './Psyche';
import Teammate from './Teammate';
import Trace from './Trace';

/* The demos land at once in tests (kit.ts), so each step can be checked as soon as it's pressed. */

describe('The AI teammate demo', () => {
  it('asks first, reads the reply, binds it to this invoice and gives thirty seconds to take it back', () => {
    render(<Teammate />);
    expect(screen.getByText(/The Hayes wedding cake invoice is ready/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'yeah but make it due Friday' }));
    expect(screen.getByText('Due Friday. Queued to send in 30 seconds.')).toBeInTheDocument();
    expect(screen.getByLabelText('Read as yes, with an edit')).toBeInTheDocument();
    expect(screen.getByText('30s to take it back')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Take it back/ }));
    expect(screen.getByText('Canceled before sending. Nothing went out.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start over/ }));
    expect(screen.getByRole('button', { name: 'yeah send it' })).toBeEnabled();
  });

  it('shows a send only after the entire cancellation window', () => {
    vi.useFakeTimers();
    try {
      render(<Teammate />);
      fireEvent.click(screen.getByRole('button',{name:'yeah send it'}));
      expect(screen.queryByText(/Sent to Dana/)).toBeNull();
      act(()=>{vi.advanceTimersByTime(29000)});
      expect(screen.getByText('1s to take it back')).toBeInTheDocument();
      act(()=>{vi.advanceTimersByTime(1000)});
      expect(screen.getByText('Sent to Dana Hayes. Due on delivery.')).toBeInTheDocument();
      expect(screen.queryByRole('button',{name:/Take it back/})).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it('sends nothing on a no', () => {
    render(<Teammate />);
    fireEvent.click(screen.getByRole('button', { name: 'hold off for now' }));
    expect(screen.getByText('OK, holding it. Nothing went out.')).toBeInTheDocument();
    expect(screen.getByText('nothing sent')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Take it back/ })).toBeNull();
  });

  it('shows the same thread as a text thread or in Slack', () => {
    render(<Teammate />);
    fireEvent.click(screen.getByRole('button', { name: 'Slack' }));
    expect(screen.getByRole('button', { name: 'Slack' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('# honeycomb')).toBeInTheDocument();
    expect(screen.getByText(/The Hayes wedding cake invoice is ready/)).toBeInTheDocument();
  });
});

describe('The Psyche demo', () => {
  it('walks one choice back to a belief formed 21 years earlier, and forward again', () => {
    render(<Psyche />);
    expect(screen.getByText('Tell the whole story')).toBeInTheDocument();
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: /Walk it back/ }));
    expect(screen.getByText('“When food runs short, people look after their own”')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^5 of 5/ })).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByRole('button', { name: 'Forward in time' }));
    expect(screen.getByText('“Finn has been good to Colm”')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^2 of 5/ }));
    expect(screen.getByText('Reproach')).toBeInTheDocument();
  });
});

describe('The Dervo demo', () => {
  it('lands on the end of the night: handed to Codex, with an honest report', () => {
    render(<Dervo />);
    const slider = screen.getByRole('slider', { name: 'Time' });
    expect(slider).toHaveAttribute('aria-valuenow', '5');
    expect(slider.getAttribute('aria-valuetext')).toMatch(/Didn’t get to test keyboard navigation/);
    expect(screen.getByLabelText('Running on Codex')).toBeInTheDocument();
    expect(within(screen.getByRole('complementary', { name: 'Threads' })).getByText('Connector search')).toBeInTheDocument();
  });
});

describe('The Trace demo', () => {
  it('counts the correction across three sessions and writes the line, locally or as a PR', () => {
    render(<Trace />);
    expect(screen.getByText('Trace drafted a fix')).toBeInTheDocument();
    expect(screen.getByText(/You said it/).textContent).toMatch(/3 times in 3 sessions/);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('It held. The next session ran the right command.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Read again/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Open PR' }));
    expect(screen.getByText(/CLAUDE.md: How to run tests/)).toBeVisible();
  });
});

describe('The demos’ words', () => {
  it('use no dashes and name no employer and no city', () => {
    const { container } = render(<><Teammate /><Psyche /><Dervo /><Trace /></>);
    const text = container.textContent!;
    expect(text).not.toMatch(/[–—]/);
    for (const re of [...BANNED, /\bcontract/i, /\bfreelanc/i]) expect(text).not.toMatch(re);
    expect(text).not.toMatch(/\bs[f]\b|\bn[y]c\b|san fr[a]ncisco|new y[o]rk/i);
  });
});
