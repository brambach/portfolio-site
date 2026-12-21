export const labels = {
  dervo: 'Dervo', psyche: 'Psyche',
  trace: 'Trace', 'ai-teammate': 'AI Teammate',
};

export const projects = {
  dervo: {
    kind: 'Mac app',
    thesis: 'Two agents on one Mac.',
    summary: 'Dervo ran Claude Code and Codex side by side across my projects. When I came back, it showed me which decisions were mine.',
    facts: ['18 beta testers', '1,500+ agent tasks', 'Retired Oct 2026'],
    plates: [
      ['Catch up', 'catch-up', 'Dervo gathered the decisions waiting for me across projects.'],
      ['Thread', 'thread', 'A Dervo thread showed the changes, checks and review notes for a task.'],
      ['Sunrise', 'sunrise', 'The Mac app sat against a dotted sunrise on the desktop.'],
    ],
    links: [['GitHub', 'https://github.com/brambach/dervo']],
  },
  psyche: {
    kind: 'AI simulation',
    thesis: 'A town that remembers.',
    summary: 'Why does one villager trust a neighbor when another doesn’t? I built Psyche so you can trace that choice to a memory from years ago.',
    facts: ['53,793 live minds', '43 mechanisms', 'Built in 13 days'],
    plates: [
      ['Coast', 'coast', 'The village sits between a pine forest and the rocky coast.'],
      ['History', 'history', 'A timeline connects a villager’s decision to earlier memories.'],
      ['Night', 'night', 'Villagers gather around a fire after dark.'],
    ],
    links: [['GitHub', 'https://github.com/brambach/psyche']],
  },
  trace: {
    kind: 'Developer tool',
    thesis: 'Tell your coding agent once.',
    summary: 'I kept giving my coding agent the same corrections. Trace finds the ones I repeat and writes them into CLAUDE.md, all on my machine.',
    facts: ['Local-first', 'Zero cloud', 'Auto CLAUDE.md'],
    plates: [
      ['Today', 'card', 'Trace marks the correction in a day of prompts.'],
      ['Fixes', 'fixes', 'Trace suggests a project rule for running tests.'],
      ['Replay', 'replay', 'A session timeline shows where a correction changed the next command.'],
    ],
    links: [['Live site', 'https://trace.brycerambach.com'], ['GitHub', 'https://github.com/brambach/trace']],
  },
  'ai-teammate': {
    kind: 'AI product',
    thesis: 'One approval, one invoice.',
    summary: 'Small business owners can ask for an invoice by text or Slack. I built it so their approval only counts for that invoice.',
    facts: ['3 days to prod', '1,000+ merged PRs', '8,400+ tests'],
    plates: [
      ['Overview', 'card', 'An invoice draft waits for approval in Slack.'],
      ['Thread', 'thread', 'A manager approves a single invoice in the original thread.'],
      ['Text', 'text', 'A business owner sets up the account over text.'],
    ],
    links: [],
  },
} satisfies Record<string, {
  kind: string;
  thesis: string;
  summary: string;
  facts: string[];
  plates: [label: string, file: string, alt: string][];
  links: [label: string, href: string][];
}>;

export type Project = keyof typeof projects;

export function platePath(id: Project, file: string) {
  return `/projects/${id === 'ai-teammate' ? 'jared' : id}/${file}.jpg`;
}
