import type { Localized, Project } from './projects.ts';
import { PROJECTS } from './projects.ts';
import { PROJECT_PERIODS } from './periods.ts';
import { endOf, startOf } from './timeline.ts';

/**
 * The home page's catalogue: one card per case study.
 *
 * Numbers are accession numbers — assigned in the order the work began, so
 * No. 01 is the oldest. Undated work sorts last and is marked as such; the
 * catalogue does not guess a date to give it a place.
 */

export type ArchiveState = 'building' | 'maintained' | 'live' | 'done' | 'unrecorded' | 'undated';

export type ArchiveEntry = {
  slug: string;
  no: number;
  title: Localized;
  oneLiner: Localized;
  scope: Localized;
  stack: string[];
  domain: Project['domain'];
  /** 'YYYY.MM' style, or null when the case study states no date. */
  from: string | null;
  to: string | 'present' | 'unrecorded' | null;
  start: number | null;
  end: number | null;
  state: ArchiveState;
  hasCase: boolean;
};

const label = (value: string) => value.split('-').join('.');

export function archiveEntries(now: number): ArchiveEntry[] {
  const rows = PROJECTS.map((project) => {
    const period = PROJECT_PERIODS[project.slug];
    let state: ArchiveState = 'undated';
    if (period) {
      if (period.maintained) state = 'maintained';
      else if (period.live) state = 'live';
      else if (period.end === 'present') state = 'building';
      else if (period.end === 'unrecorded') state = 'unrecorded';
      else state = 'done';
    }
    const start = period ? startOf(period.start) : null;
    const end = !period
      ? null
      : period.end === 'present'
        ? now
        : period.end === 'unrecorded'
          ? start
          : endOf(period.end);
    return { project, period, state, start, end };
  });

  rows.sort((a, b) => {
    if (a.start === null && b.start === null) return 0;
    if (a.start === null) return 1;
    if (b.start === null) return -1;
    return a.start - b.start;
  });

  return rows.map(({ project, period, state, start, end }, index) => ({
    slug: project.slug,
    no: index + 1,
    title: project.title,
    oneLiner: project.oneLiner,
    scope: project.scope,
    stack: project.stack,
    domain: project.domain,
    from: period ? label(period.start) : null,
    to: period ? (period.end === 'present' || period.end === 'unrecorded' ? period.end : label(period.end)) : null,
    start,
    end,
    state,
    hasCase: Boolean(project.caseStudy),
  }));
}

/** Case-insensitive match over everything a visitor can read on the card. */
export function matches(entry: ArchiveEntry, query: string, l: 'zh' | 'en'): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [entry.title[l], entry.oneLiner[l], entry.scope[l], entry.stack.join(' '), entry.domain]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}
