import { getTranslations, setRequestLocale } from 'next-intl/server';
import { displaySerif } from '@/lib/fonts';
import { islandPlan } from '../../../../content/island';
import { buildTimeline, packRows } from '../../../../content/timeline';
import { IslandStage, type IslandCopy } from '@/components/island/IslandStage';
import '@/styles/island.css';
import '@/styles/home.css';

type Props = { params: Promise<{ locale: string }> };

/** A static export has no request: "now" is the moment the site was built. */
const BUILT_AT = Date.now();

// The same work as the catalogue, built up block by block. It is a way to
// look at the data, not a second argument, so it stays out of the index.
export const metadata = { robots: { index: false, follow: true } };

export default async function IslandPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const h = await getTranslations({ locale, namespace: 'home' });

  const spans = buildTimeline(BUILT_AT);
  const plan = islandPlan(BUILT_AT);
  const rows = packRows(spans, 20 * 86_400_000).map((row) =>
    row.map((span) => ({
      from: Number.isFinite(span.start) ? span.start : plan.from,
      to: span.end,
      kind: span.kind,
    }))
  );
  const island = (key: string) => h(`island.${key}`);
  const copy: IslandCopy = {
    caption: island('caption'),
    replay: island('replay'),
    scrub: island('scrub'),
    underway: island('underway'),
    inUse: island('inUse'),
    finished: island('finished'),
    openCase: island('openCase'),
    noCase: island('noCase'),
    unrecorded: island('unrecorded'),
    present: island('present'),
    states: Object.fromEntries(
      ['planned', 'building', 'reworking', 'maintained', 'live', 'done', 'role', 'roleDone', 'study', 'program', 'programDone'].map(
        (key) => [key, island(`states.${key}`)]
      )
    ) as IslandCopy['states'],
  };

  return (
    <div className={displaySerif.variable}>
      <IslandStage plan={plan} rows={rows} copy={copy} locale={locale}>
        <p className="home-kicker">{h('islandKicker')}</p>
        <h1 id="isl-name" className="home-name">
          {h('name')}
        </h1>
        <p className="home-stance">{h('stance')}</p>
      </IslandStage>
    </div>
  );
}
