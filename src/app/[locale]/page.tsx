import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { TraceWaterfall } from '@/components/trace/TraceWaterfall';
import { Figures } from '@/components/home/Figures';
import { Archive, type ArchiveCopy } from '@/components/archive/Archive';
import { Avatar } from '@/components/ui/Avatar';
import { CONTACT_EMAIL, GITHUB_URL, PHILOSOPHY } from '../../../content/site';
import { archiveEntries } from '../../../content/archive';
import { figuresFor } from '../../../content/figures';
import '@/styles/trace.css';
import '@/styles/home.css';
import '@/styles/archive.css';

type Props = { params: Promise<{ locale: string }> };

/**
 * Home — the catalogue.
 *
 * No opening speech: the page is the index of everything built, with the
 * person on the left as the card that heads it. The same entries can be read
 * as a ledger, a time axis or a colour spectrum. Every date comes from the
 * case study it links to (content/periods.ts), and every count on the side
 * card is computed from the entries, so the page cannot disagree with itself.
 */

/** A static export has no request: "now" is the moment the site was built. */
const BUILT_AT = Date.now();

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const h = await getTranslations({ locale, namespace: 'home' });
  const about = await getTranslations({ locale, namespace: 'about' });
  const l = locale === 'en' ? 'en' : 'zh';

  const entries = archiveEntries(BUILT_AT);
  const figures = figuresFor(BUILT_AT);
  const live = entries.filter((e) => e.state === 'live' || e.state === 'maintained').length;
  const maintained = entries.filter((e) => e.state === 'maintained').length;

  const arc = (key: string) => h(`archive.${key}`);
  const keys = <K extends string>(group: string, list: readonly K[]) =>
    Object.fromEntries(list.map((k) => [k, arc(`${group}.${k}`)])) as Record<K, string>;
  const copy: ArchiveCopy = {
    viewLabel: arc('viewLabel'),
    views: keys('views', ['list', 'timeline', 'spectrum'] as const),
    search: arc('search'),
    searchPlaceholder: arc('searchPlaceholder'),
    allDomains: arc('allDomains'),
    domains: keys('domains', ['fullstack', 'backend', 'frontend', 'mobile', 'ai'] as const),
    states: keys('states', ['building', 'maintained', 'live', 'done', 'unrecorded', 'undated'] as const),
    count: arc('count'),
    empty: arc('empty'),
    clear: arc('clear'),
    present: arc('present'),
    unrecorded: arc('unrecorded'),
    undated: arc('undated'),
  };

  const liveSites = [
    { label: 'manience.com', href: 'https://manience.com', since: h('liveStorefront') },
    { label: 'aaic.nkust.edu.tw', href: 'https://aaic.nkust.edu.tw', since: h('liveAlumni') },
    {
      label: 'equipment-borrowing.binbinbob.work',
      href: 'https://equipment-borrowing.binbinbob.work',
      since: h('liveBorrow'),
    },
  ];

  return (
    <div className="hm">
      <header className="hm-top">
        <p className="hm-kicker">
          {h('kicker')} · {entries.length}
        </p>
        <h1 className="hm-wordmark">{h('name')}</h1>
        <div className="hm-intro">
          <p className="hm-stance">{h('stance')}</p>
          <Avatar size={112} title={about('avatarAlt')} className="hm-avatar" />
          <dl className="hm-tally">
            <div>
              <dt>{h('sideCount')}</dt>
              <dd>{entries.length}</dd>
            </div>
            <div>
              <dt>{h('sideLive')}</dt>
              <dd>{live}</dd>
            </div>
            <div>
              <dt>{h('sideMaintained')}</dt>
              <dd>{maintained}</dd>
            </div>
          </dl>
        </div>
        <nav className="hm-links" aria-label={h('kicker')}>
          <Link href="/about">{h('sideAbout')} →</Link>
          <Link href="/island">{h('sideIsland')} →</Link>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          <a href={GITHUB_URL} rel="noopener noreferrer">
            github.com/NameCallBob
          </a>
        </nav>
      </header>

      <div className="home-main">
        <section aria-labelledby="archive-heading">
          <h2 id="archive-heading" className="home-h2">
            {h('archiveTitle')}
          </h2>
          <p className="home-lede">{h('archiveLede')}</p>
          <Archive
            entries={entries}
            copy={copy}
            l={l}
            timeline={
              <div className="home-timeline">
                <p className="home-lede">{h('traceLede')}</p>
                <TraceWaterfall locale={locale} />
                <Figures figures={figures} l={l} />
                <p className="home-figure-note">{h('traceSource')}</p>
              </div>
            }
          />
        </section>

        <section className="home-section" aria-labelledby="rules-heading">
          <h2 id="rules-heading" className="home-h2">
            {h('rulesTitle')}
          </h2>
          <p className="home-lede">{h('rulesLede')}</p>
          <div className="home-principles">
            {PHILOSOPHY.map((rule, index) => (
              <p key={rule.en} className="home-principle">
                <span>{String(index + 1).padStart(2, '0')}</span>
                {rule[l]}
              </p>
            ))}
          </div>
        </section>

        <section className="home-section" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="home-h2">
            {h('contactTitle')}
          </h2>
          <div className="home-live">
            {liveSites.map((entry) => (
              <span key={entry.href}>
                <a href={entry.href} rel="noopener noreferrer">
                  {entry.label}
                </a>
                {'  '}
                {entry.since}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
