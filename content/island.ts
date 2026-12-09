// Explicit .ts specifiers: this module has unit tests (see timeline.ts).
import type { Localized } from './projects.ts';
import { PROJECTS } from './projects.ts';
import { buildTimeline, type SpanKind, type TraceSpan } from './timeline.ts';
import { DAY } from './units.ts';

/**
 * The island on the home page: the same spans the trace draws, laid out as
 * buildings on a plot grid.
 *
 * What the model is allowed to say is decided here, not in the renderer:
 *  - a building rises while its span runs, so the time-lapse is the timeline;
 *  - its height is the build's recorded duration, never a guessed "size";
 *  - a span whose end is not written down gets a fixed, modest height and is
 *    flagged, so the renderer can say "end not recorded" instead of drawing a
 *    tower that implies years of work;
 *  - a rework is not a new building — it is extra floors on the original,
 *    raised during the rework window.
 */

export type Archetype =
  | 'campus'
  | 'office'
  | 'pavilion'
  | 'backend'
  | 'fullstack'
  | 'frontend'
  | 'mobile'
  | 'ai';

export type Lot = {
  id: string;
  kind: SpanKind;
  archetype: Archetype;
  label: Localized;
  detail: Localized;
  href?: string;
  /** Recorded dates, for the labels. */
  start: number;
  end: number;
  /** When construction visibly finishes — never shorter than MIN_BUILD. */
  builtBy: number;
  floors: number;
  /** Plot coordinates on the grid, centred on 0. */
  gx: number;
  gz: number;
  ongoing: boolean;
  maintained: boolean;
  live: boolean;
  unrecorded: boolean;
  reworks: { start: number; builtBy: number; floors: number }[];
};

export type IslandPlan = {
  from: number;
  to: number;
  grid: number;
  lots: Lot[];
};

/**
 * A one-day job still needs a few frames to be seen rising; this only affects
 * the animation, the label keeps the real dates.
 */
const MIN_BUILD = 45 * DAY;
const MONTH = 30.44 * DAY;

/** Two floors of footing, then one floor per two months of recorded work. */
export function floorsFor(span: Pick<TraceSpan, 'start' | 'end' | 'unrecorded'>): number {
  if (span.unrecorded) return 4;
  const months = (span.end - span.start) / MONTH;
  return Math.max(2, Math.min(12, 2 + Math.round(months / 2)));
}

function archetypeOf(span: TraceSpan): Archetype {
  if (span.kind === 'study') return 'campus';
  if (span.kind === 'role') return 'office';
  if (span.kind === 'program') return 'pavilion';
  const slug = span.id.split(':')[1];
  const project = PROJECTS.find((entry) => entry.slug === slug);
  return project?.domain ?? 'fullstack';
}

/**
 * Plot order: a square spiral out from the centre, earliest first — the
 * island is settled from the middle outwards, the way it actually happened.
 */
export function spiral(count: number): { gx: number; gz: number }[] {
  const cells: { gx: number; gz: number }[] = [{ gx: 0, gz: 0 }];
  let x = 0;
  let z = 0;
  let leg = 1;
  const steps: [number, number][] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  let dir = 0;
  while (cells.length < count) {
    for (let repeat = 0; repeat < 2 && cells.length < count; repeat += 1) {
      for (let step = 0; step < leg && cells.length < count; step += 1) {
        x += steps[dir][0];
        z += steps[dir][1];
        cells.push({ gx: x, gz: z });
      }
      dir = (dir + 1) % 4;
    }
    leg += 1;
  }
  return cells;
}

export function islandPlan(now: number): IslandPlan {
  const spans = buildTimeline(now);
  const dated = spans.filter((span) => Number.isFinite(span.start));
  const from = Math.min(...dated.map((span) => span.start));
  const to = now;

  const primary = spans.filter((span) => span.kind !== 'rework');
  const cells = spiral(primary.length);

  const lots: Lot[] = primary.map((span, index) => {
    // The degree has no recorded start ("— PRESENT"); on the island it is
    // simply already standing when the clock starts.
    const start = Number.isFinite(span.start) ? span.start : from;
    const shown = span.unrecorded ? start + 6 * MONTH : span.end;
    return {
      id: span.id,
      kind: span.kind,
      archetype: archetypeOf(span),
      label: span.label,
      detail: span.detail,
      href: span.href,
      start,
      end: span.end,
      builtBy: Math.max(Math.min(shown, now), start + MIN_BUILD),
      floors: span.kind === 'study' ? 3 : floorsFor({ ...span, start }),
      gx: cells[index].gx,
      gz: cells[index].gz,
      ongoing: span.ongoing,
      maintained: Boolean(span.maintained),
      live: Boolean(span.live),
      unrecorded: Boolean(span.unrecorded),
      reworks: [],
    };
  });

  for (const span of spans.filter((entry) => entry.kind === 'rework')) {
    const slug = span.id.split(':')[1];
    const host = lots.find((lot) => lot.id === `project:${slug}`);
    if (!host) continue;
    const shown = span.unrecorded ? span.start + 4 * MONTH : span.end;
    host.reworks.push({
      start: span.start,
      builtBy: Math.max(Math.min(shown, now), span.start + MIN_BUILD),
      floors: 2,
    });
  }

  const reach = Math.max(...cells.map((cell) => Math.max(Math.abs(cell.gx), Math.abs(cell.gz))));
  return { from, to, grid: reach * 2 + 1, lots };
}

/** What a lot is doing at a given instant, in the words the HUD uses. */
export type LotState = 'planned' | 'building' | 'reworking' | 'maintained' | 'live' | 'done';

export function stateAt(lot: Lot, at: number): LotState {
  if (at < lot.start) return 'planned';
  if (lot.reworks.some((rework) => at >= rework.start && at < rework.builtBy)) return 'reworking';
  // Still being worked on today: it never reaches "finished" on this island.
  if (lot.ongoing || at < lot.builtBy) return 'building';
  if (lot.maintained) return 'maintained';
  if (lot.live) return 'live';
  return 'done';
}
