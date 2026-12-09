'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { track } from '@/lib/analytics';
import { stateAt, type IslandPlan, type Lot, type LotState } from '../../../content/island';
import type { IslandEngine } from './engine';

/**
 * Home stage: the island, its clock, and the scrubber that drives it.
 *
 * The server renders everything a reader or crawler needs — the name, the
 * stance, the date, the list of what is under way — at "now". The 3D engine
 * is fetched only once the stage is on screen and the browser is idle, then
 * replays the build from the first recorded day. If WebGL is unavailable the
 * stage stays exactly as the server rendered it; the scrubber still works.
 */

export type IslandCopy = {
  caption: string;
  replay: string;
  scrub: string;
  underway: string;
  inUse: string;
  finished: string;
  openCase: string;
  noCase: string;
  unrecorded: string;
  present: string;
  states: Record<LotState | 'role' | 'study' | 'program' | 'roleDone' | 'programDone', string>;
};

type Row = { from: number; to: number; kind: string }[];

const REPLAY_MS = 6200;

const month = (at: number) => {
  const date = new Date(at);
  return `${date.getUTCFullYear()}.${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};

function wordFor(lot: Lot, state: LotState, copy: IslandCopy) {
  if (lot.kind === 'role') return state === 'done' ? copy.states.roleDone : copy.states.role;
  if (lot.kind === 'study') return copy.states.study;
  if (lot.kind === 'program') return state === 'building' ? copy.states.program : copy.states.programDone;
  return copy.states[state];
}

export function IslandStage({
  plan,
  rows,
  copy,
  locale,
  children,
}: {
  plan: IslandPlan;
  rows: Row[];
  copy: IslandCopy;
  locale: string;
  children: ReactNode;
}) {
  const l = locale === 'en' ? 'en' : 'zh';
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<IslandEngine | null>(null);
  const playRef = useRef(0);
  const [time, setTime] = useState(plan.to);
  const [status, setStatus] = useState<'idle' | 'ready' | 'failed'>('idle');
  const [hover, setHover] = useState<{ lot: number; x: number; y: number } | null>(null);
  const [focus, setFocus] = useState<number | null>(null);

  const span = plan.to - plan.from;

  const moveTo = useCallback((at: number) => {
    const clamped = Math.min(plan.to, Math.max(plan.from, at));
    engineRef.current?.setTime(clamped);
    setTime(clamped);
  }, [plan.from, plan.to]);

  const stop = useCallback(() => {
    cancelAnimationFrame(playRef.current);
    playRef.current = 0;
  }, []);

  const replay = useCallback(() => {
    stop();
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / REPLAY_MS);
      // Ease in and out, so the first buildings are seen rising and the
      // present arrives gently rather than slamming into the end stop.
      const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      moveTo(plan.from + span * eased);
      playRef.current = t < 1 ? requestAnimationFrame(step) : 0;
    };
    playRef.current = requestAnimationFrame(step);
  }, [moveTo, plan.from, span, stop]);

  /* ── Engine: load when seen and idle ─────── */

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    let themes: MutationObserver | null = null;

    const boot = async () => {
      try {
        const { createIsland } = await import('./engine');
        if (cancelled) return;
        const engine = createIsland({
          canvas,
          plan,
          theme: theme(),
          reducedMotion: reduced,
          onHover: (lot, x, y) => {
            const rect = stage.getBoundingClientRect();
            setHover(lot === null ? null : { lot, x: x - rect.left, y: y - rect.top });
            engine.setHighlight(lot);
          },
          onPick: (lot) => {
            const entry = plan.lots[lot];
            if (!entry?.href) return;
            track('island_open', { lot: entry.id });
            router.push(entry.href);
          },
        });
        engineRef.current = engine;
        resize = new ResizeObserver(([entry]) => {
          engine.resize(entry.contentRect.width, entry.contentRect.height);
        });
        resize.observe(canvas);
        themes = new MutationObserver(() => engine.setTheme(theme()));
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        setStatus('ready');
        if (reduced) engine.setTime(plan.to);
        else {
          engine.setTime(plan.from);
          replay();
        }
      } catch {
        // No WebGL, or the chunk failed: the server-rendered stage stands.
        setStatus('failed');
      }
    };

    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 200));
      idle(() => void boot());
    });
    seen.observe(stage);

    return () => {
      cancelled = true;
      seen.disconnect();
      resize?.disconnect();
      themes?.disconnect();
      cancelAnimationFrame(playRef.current);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // The plan is static for the life of the page; booting once is the point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setHighlight(focus);
  }, [focus]);

  /* ── What the clock says ─────────────────── */

  const states = useMemo(() => plan.lots.map((lot) => stateAt(lot, time)), [plan.lots, time]);
  const underway = plan.lots
    .map((lot, index) => ({ lot, index, state: states[index] }))
    .filter(({ state }) => state === 'building' || state === 'reworking');
  const inUse = states.filter((state) => state === 'live' || state === 'maintained').length;
  const finished = states.filter((state) => state === 'done').length;

  /* ── Scrubber ────────────────────────────── */

  const trackRef = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);
  const fromPointer = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    moveTo(plan.from + ((clientX - rect.left) / rect.width) * span);
  };
  const MONTH = span / Math.max(1, Math.round(span / (30.44 * 86_400_000)));
  const onKey = (event: React.KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowLeft: -MONTH,
      ArrowDown: -MONTH,
      ArrowRight: MONTH,
      ArrowUp: MONTH,
      PageDown: -12 * MONTH,
      PageUp: 12 * MONTH,
    };
    if (event.key in steps) moveTo(time + steps[event.key]);
    else if (event.key === 'Home') moveTo(plan.from);
    else if (event.key === 'End') moveTo(plan.to);
    else return;
    event.preventDefault();
    stop();
  };

  const years: number[] = [];
  for (let year = new Date(plan.from).getUTCFullYear() + 1; Date.UTC(year, 0, 1) < plan.to; year += 1) years.push(year);
  const at = (value: number) => `${(((value - plan.from) / span) * 100).toFixed(3)}%`;

  const hovered = hover ? plan.lots[hover.lot] : null;

  return (
    <section ref={stageRef} className="isl" data-status={status} aria-labelledby="isl-name">
      <canvas ref={canvasRef} className="isl-canvas" aria-hidden="true" />

      <div className="isl-frame">
        <div className="isl-hero">{children}</div>

        <aside className="isl-hud" aria-live="off">
          <p className="isl-date">
            <span className="isl-date-value">{month(time)}</span>
            {time >= plan.to - 86_400_000 && <span className="isl-now">{copy.present}</span>}
          </p>
          <p className="isl-counts">
            <span>
              <b>{underway.length}</b> {copy.underway}
            </span>
            <span>
              <b>{inUse}</b> {copy.inUse}
            </span>
            <span>
              <b>{finished}</b> {copy.finished}
            </span>
          </p>
          <ul className="isl-list">
            {underway.map(({ lot, index, state }) => (
              <li key={lot.id}>
                {lot.href ? (
                  <Link
                    href={lot.href}
                    onMouseEnter={() => setFocus(index)}
                    onMouseLeave={() => setFocus(null)}
                    onFocus={() => setFocus(index)}
                    onBlur={() => setFocus(null)}
                    onClick={() => track('island_open', { lot: lot.id, via: 'list' })}
                  >
                    {lot.label[l]}
                  </Link>
                ) : (
                  <span onMouseEnter={() => setFocus(index)} onMouseLeave={() => setFocus(null)}>
                    {lot.label[l]}
                  </span>
                )}
                <i>{wordFor(lot, state, copy)}</i>
              </li>
            ))}
          </ul>
        </aside>

        <div className="isl-controls">
          <button
            type="button"
            className="isl-replay"
            onClick={() => {
              track('island_replay');
              replay();
            }}
            disabled={status !== 'ready'}
          >
            ↺ {copy.replay}
          </button>
          <div
            ref={trackRef}
            className="isl-track"
            role="slider"
            tabIndex={0}
            aria-label={copy.scrub}
            aria-valuemin={plan.from}
            aria-valuemax={plan.to}
            aria-valuenow={Math.round(time)}
            aria-valuetext={month(time)}
            onKeyDown={onKey}
            onPointerDown={(event) => {
              stop();
              scrubbing.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              fromPointer(event.clientX);
              track('island_scrub');
            }}
            onPointerMove={(event) => scrubbing.current && fromPointer(event.clientX)}
            onPointerUp={() => (scrubbing.current = false)}
            onPointerCancel={() => (scrubbing.current = false)}
          >
            <div className="isl-rows" aria-hidden="true">
              {rows.map((row, index) => (
                <div key={index} className="isl-row">
                  {row.map((bar) => (
                    <span
                      key={`${bar.from}-${bar.kind}`}
                      data-kind={bar.kind}
                      data-past={bar.from <= time ? 'true' : undefined}
                      style={{ left: at(bar.from), width: `calc(${at(bar.to)} - ${at(bar.from)})` }}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="isl-years" aria-hidden="true">
              {years.map((year) => (
                <span key={year} style={{ left: at(Date.UTC(year, 0, 1)) }}>
                  {year}
                </span>
              ))}
            </div>
            <span className="isl-head" style={{ left: at(time) }} aria-hidden="true" />
          </div>
        </div>

        <p className="isl-caption">{copy.caption}</p>
      </div>

      {hovered && hover && (
        <div className="isl-card" style={{ left: hover.x, top: hover.y }} role="presentation">
          <p className="isl-card-title">{hovered.label[l]}</p>
          <p className="isl-card-meta">
            {month(hovered.start)} — {hovered.ongoing ? copy.present : hovered.unrecorded ? copy.unrecorded : month(hovered.end)}
            {' · '}
            {wordFor(hovered, states[hover.lot], copy)}
          </p>
          <p className="isl-card-detail">{hovered.detail[l]}</p>
          <p className="isl-card-cta">{hovered.href ? copy.openCase : copy.noCase}</p>
        </div>
      )}
    </section>
  );
}
