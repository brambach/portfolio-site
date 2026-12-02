import { ABOUT, EMAIL, FOOTER, HERO, NAME, NOW } from '../cobalt/copy';
import { BLOCK, SOCIAL } from '../block/copy';

/* Every word the avenue look adds. The about, the email, the line and the links still come from the cobalt and block
   copy, so every look says the same things. Same rules: sentence case, no dashes, no city, no employer, Bryce's voice
   (the voice repo's check.py --prose passes on these), and the AI teammate stays unnamed. */

export { ABOUT, EMAIL, FOOTER, HERO, NAME, NOW, SOCIAL };

export const AVENUE = {
  role: BLOCK.role,
  first: 'Bryce',
  last: 'Rambach',
  open: 'Looking for a founding or product engineer role',
  art: 'A fine street grid drawn in thin ink lines, long blocks between the avenues, with one older street cutting across it on a diagonal.',
  nav: [
    { label: 'Work', href: '#work' },
    { label: 'About', href: '#about' },
    { label: 'Contact', href: '#contact' },
  ],
  work: 'Selected work',
  more: 'More work',
  numbers: 'By the numbers',
  off: 'Off the clock',
  hello: 'Say hello',
  copy: 'Copy email',
  copied: 'Copied',
  sign: FOOTER.sign,
  read: 'Read the story',
  back: 'All work',
  next: 'Next project',
  top: 'Back to the top',
  words: 'In my words',
};

/** The work the home shows big, in order. The rest is in the list under it. */
export const FEATURED = ['ai-teammate', 'psyche', 'dervo', 'trace'] as const;

/** The big numbers, each from a project's own page, with the story behind it in a line from that page. */
export const NUMBERS = [
  { n: 1000, plus: true, k: 'merged pull requests in 23 days on the AI teammate', href: '/projects/ai-teammate',
    note: 'I ran many AI coding agents in parallel, and CI made sure a fix couldn’t change the test that grades it.' },
  { n: 8400, plus: true, k: 'passing tests on it, up from 626', href: '/projects/ai-teammate',
    note: 'Every fix came with a new test, and that test had to fail before the fix went in.' },
  { n: 3, unit: 'days', k: 'from kickoff to its first production deploy', href: '/projects/ai-teammate',
    note: 'I inherited a Slack bot that had never been deployed. Pilot businesses were due to start in week two.' },
  { n: 53793, k: 'minds alive at once in one Psyche world', href: '/projects/psyche',
    note: 'Towns nobody is watching run on plain rules and a free offline mock, so growing the realm cost $0.' },
  { n: 1500, plus: true, k: 'agent tasks run through Dervo in beta', href: '/projects/dervo',
    note: 'The beta opened to a waitlist in September 2026, and 18 beta testers signed on.' },
  { n: 20, k: 'trails dryline makes a call on every morning', href: '/projects/dryline',
    note: 'Each reason links to its source, and every muddy trail gets the day it should dry out.' },
];

/** The off the clock line, split into the things themselves, each with a small drawing. */
export const OFF = [
  { k: 'run', label: 'dawn miles' },
  { k: 'tennis', label: 'clay tennis' },
  { k: 'coffee', label: 'coffee' },
  { k: 'car', label: 'the green 911' },
  { k: 'board', label: 'a little snowboarding' },
] as const;
