import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowUpRight, Lock } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Reveal } from '@/components/motion/Reveal';
import { DomainBadge } from '@/components/ui/DomainBadge';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SectionOpener, sectionId } from '@/components/ui/SectionOpener';
import { alternatesFor, ogFor, robotsFor } from '@/lib/seo';
import { PROJECTS } from '../../../../content/projects';
import type { Project } from '../../../../content/projects';
import { displaySerif } from '@/lib/fonts';
import { SpanTrack, SpanTrackLabel } from '@/components/trace/SpanTrack';
import { buildTimeline, timeExtent } from '../../../../content/timeline';
import '@/styles/track.css';

type Props = { params: Promise<{ locale: string }> };

/** A static export has no request: "now" is the moment the site was built. */
const BUILT_AT = Date.now();

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'work' });
  const m = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: t('title'),
    description: m('work'),
    openGraph: ogFor(locale, { title: t('title'), description: m('work'), path: '/work' }),
    alternates: alternatesFor(locale, '/work'),
    robots: robotsFor('/work'),
  };
}

function ProjectRows({
  projects,
  loc,
  extent,
  now,
}: {
  projects: Project[];
  loc: 'zh' | 'en';
  extent: { from: number; to: number };
  now: number;
}) {
  return (
    <div>
      <div className="hidden grid-cols-[64px_1fr_240px_40px] gap-6 border-b border-line-2 pb-3 font-mono text-[13px] tracking-[0.12em] text-faint md:grid">
        <span>NO.</span>
        <span>PROJECT</span>
        <span>SCOPE</span>
        <span aria-hidden />
      </div>
      {projects.map((p, i) => (
        <Reveal key={p.slug} delay={i * 40}>
          <Link
            href={`/work/${p.slug}`}
            className="group grid grid-cols-1 gap-2 border-b border-line-2 py-5 md:py-7 transition-colors duration-200 hover:bg-surface md:grid-cols-[64px_1fr_240px_40px] md:items-center md:gap-6"
          >
            <span className="tabular font-mono text-xs text-accent">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div>
              <h3 className="flex flex-wrap items-center gap-3 font-serif text-lg font-semibold transition-transform duration-200 group-hover:translate-x-1 md:text-2xl">
                {p.title[loc]}
                <DomainBadge domain={p.domain} />
              </h3>
              <p className="mt-1 max-w-[56ch] text-sm text-muted">{p.oneLiner[loc]}</p>
              {/* The same axis the home page draws, at row scale — so this
                  index reads as a zoom of that chart rather than a new list. */}
              <span className="mt-3 flex max-w-[56ch] items-center gap-3">
                <span className="flex-1">
                  <SpanTrack slug={p.slug} extent={extent} now={now} l={loc} />
                </span>
                <SpanTrackLabel slug={p.slug} l={loc} />
              </span>
            </div>
            <span className="font-mono text-xs tracking-[0.06em] text-muted">{p.scope[loc]}</span>
            <ArrowUpRight
              size={18}
              strokeWidth={1.5}
              className="hidden text-faint opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:block"
            />
          </Link>
        </Reveal>
      ))}
    </div>
  );
}

export default async function WorkPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'work' });
  const loc = locale === 'zh-TW' ? 'zh' : 'en';

  const publicProjects = PROJECTS.filter((p) => p.visibility === 'public');
  const internalProjects = PROJECTS.filter((p) => p.visibility === 'internal');
  const extent = timeExtent(buildTimeline(BUILT_AT));

  return (
    <div className={`relative z-10 mx-auto max-w-[1200px] px-5 pt-24 pb-16 md:px-6 md:pt-32 md:pb-32 ${displaySerif.variable}`}>
      <SectionHeading no="00" label="PROJECT EXPERIENCE" />
      <h1 className="mt-5 font-serif text-[clamp(1.875rem,7vw,3.25rem)] font-semibold tracking-tight">
        {t('title')}
      </h1>
      <p className="mt-6 max-w-[46ch] text-base text-muted md:text-lg">{t('description')}</p>

      {/* 公開專案 */}
      <section aria-labelledby={sectionId('01')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
        <Reveal>
          <SectionOpener no="01" label="PUBLIC" title={t('publicLabel')} />
          <p className="mt-3 max-w-[52ch] text-sm text-muted">{t('publicNote')}</p>
        </Reveal>
        <div className="mt-6 md:mt-10">
          <ProjectRows projects={publicProjects} loc={loc} extent={extent} now={BUILT_AT} />
        </div>
      </section>

      {/* 公司內部專案 */}
      <section aria-labelledby={sectionId('02')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
        <Reveal>
          <SectionOpener
            no="02"
            label="INTERNAL"
            title={
              <span className="flex items-center gap-3">
                {t('internalLabel')}
                <Lock size={18} strokeWidth={1.5} className="text-faint" aria-hidden />
              </span>
            }
          />
          <p className="mt-3 max-w-[52ch] text-sm text-muted">{t('internalNote')}</p>
        </Reveal>
        <div className="mt-6 md:mt-10">
          <ProjectRows projects={internalProjects} loc={loc} extent={extent} now={BUILT_AT} />
        </div>
      </section>
    </div>
  );
}
