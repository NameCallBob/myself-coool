'use client';

import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { TechList, techUsage } from '@/components/ui/TechIcon';
import { track } from '@/lib/analytics';
import { matches, type ArchiveEntry, type ArchiveState } from '../../../content/archive';
import type { Project } from '../../../content/projects';

/**
 * The catalogue.
 *
 * One list of cards, three ways to look at it: as a ledger (default, and the
 * only one a crawler needs), as the time axis, and as a colour spectrum where
 * the shape of the work shows up before any word is read. The search box and
 * the domain filters apply to the ledger and the spectrum; the timeline always
 * draws everything, because a timeline with holes in it is a different claim.
 */

type View = 'list' | 'timeline' | 'spectrum';
type Domain = Project['domain'];

export type ArchiveCopy = {
  views: Record<View, string>;
  viewLabel: string;
  search: string;
  searchPlaceholder: string;
  domains: Record<Domain, string>;
  allDomains: string;
  states: Record<ArchiveState, string>;
  /** Template with {shown} and {total} — functions cannot cross to a client component. */
  count: string;
  empty: string;
  clear: string;
  present: string;
  unrecorded: string;
  undated: string;
};

const DOMAINS: Domain[] = ['fullstack', 'backend', 'frontend', 'mobile', 'ai'];
const VIEWS: View[] = ['list', 'timeline', 'spectrum'];

function period(entry: ArchiveEntry, copy: ArchiveCopy) {
  if (!entry.from) return copy.undated;
  const to =
    entry.to === 'present' ? copy.present : entry.to === 'unrecorded' ? copy.unrecorded : entry.to;
  return entry.to === entry.from ? entry.from : `${entry.from} — ${to}`;
}

function months(entry: ArchiveEntry) {
  if (entry.start === null || entry.end === null) return 3;
  return Math.max(1, (entry.end - entry.start) / (30 * 86_400_000));
}

export function Archive({
  entries,
  copy,
  l,
  timeline,
}: {
  entries: ArchiveEntry[];
  copy: ArchiveCopy;
  l: 'zh' | 'en';
  timeline: ReactNode;
}) {
  const [view, setView] = useState<View>('list');
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<Domain | null>(null);
  const searchId = useId();

  const shown = useMemo(
    () => entries.filter((e) => (!domain || e.domain === domain) && matches(e, query, l)),
    [entries, domain, query, l]
  );
  const usage = useMemo(() => techUsage(entries, l), [entries, l]);
  const filtering = view !== 'timeline';

  const pick = (next: View) => {
    setView(next);
    track('archive_view', { view: next });
  };

  return (
    <div className="arc">
      <div className="arc-bar">
        <div role="tablist" aria-label={copy.viewLabel} className="arc-tabs">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              id={`arc-tab-${v}`}
              aria-selected={view === v}
              aria-controls="arc-panel"
              onClick={() => pick(v)}
            >
              {copy.views[v]}
            </button>
          ))}
        </div>

        {filtering && (
          <div className="arc-search">
            <label htmlFor={searchId}>{copy.search}</label>
            <input
              id={searchId}
              type="search"
              value={query}
              placeholder={copy.searchPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
          </div>
        )}
      </div>

      {filtering && (
        <div className="arc-filters">
          <button type="button" aria-pressed={domain === null} onClick={() => setDomain(null)}>
            {copy.allDomains}
          </button>
          {DOMAINS.map((d) => (
            <button
              key={d}
              type="button"
              data-domain={d}
              aria-pressed={domain === d}
              onClick={() => setDomain(domain === d ? null : d)}
            >
              <i aria-hidden="true" />
              {copy.domains[d]}
            </button>
          ))}
          <span className="arc-count" aria-live="polite">
            {copy.count.replace('{shown}', String(shown.length)).replace('{total}', String(entries.length))}
          </span>
        </div>
      )}

      <div id="arc-panel" role="tabpanel" aria-labelledby={`arc-tab-${view}`}>
        {view === 'timeline' && timeline}

        {filtering && shown.length === 0 && (
          <p className="arc-empty">
            {copy.empty}{' '}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDomain(null);
              }}
            >
              {copy.clear}
            </button>
          </p>
        )}

        {view === 'list' && shown.length > 0 && (
          <ol className="arc-list">
            {shown.map((e) => (
              <li key={e.slug}>
                <Link href={`/work/${e.slug}`} className="arc-card" data-domain={e.domain}>
                  <span className="arc-no" aria-hidden="true">
                    {String(e.no).padStart(2, '0')}
                  </span>
                  <span className="arc-body">
                    <span className="arc-title">{e.title[l]}</span>
                    <span className="arc-line">{e.oneLiner[l]}</span>
                    <TechList stack={e.stack} usage={usage} l={l} className="arc-stack" />
                  </span>
                  <span className="arc-meta">
                    <span className="arc-domain">
                      <i aria-hidden="true" />
                      {copy.domains[e.domain]}
                    </span>
                    <span className="arc-period">{period(e, copy)}</span>
                    <span className="arc-stamp" data-state={e.state}>
                      {copy.states[e.state]}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}

        {view === 'spectrum' && shown.length > 0 && (
          <ul className="arc-spectrum">
            {[...shown]
              .sort(
                (a, b) =>
                  DOMAINS.indexOf(a.domain) - DOMAINS.indexOf(b.domain) || a.no - b.no
              )
              .map((e) => {
                const w = Math.min(36, Math.max(6, months(e)));
                return (
                  <li key={e.slug} style={{ flexGrow: w, flexBasis: `${w * 7 + 90}px` }}>
                    <Link href={`/work/${e.slug}`} data-domain={e.domain}>
                      <span className="arc-tile-no">{String(e.no).padStart(2, '0')}</span>
                      <span className="arc-tile-title">{e.title[l]}</span>
                      <span className="arc-tile-meta">
                        {copy.domains[e.domain]} · {period(e, copy)}
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        )}
      </div>
    </div>
  );
}
