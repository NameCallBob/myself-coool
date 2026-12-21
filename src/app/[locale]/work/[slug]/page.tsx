import { TechList, techUsage } from '@/components/ui/TechIcon';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Reveal } from '@/components/motion/Reveal';
import { DomainBadge } from '@/components/ui/DomainBadge';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SectionOpener, sectionId } from '@/components/ui/SectionOpener';
import { CaseStudyJsonLd } from '@/lib/jsonld';
import { alternatesFor, ogFor, robotsFor } from '@/lib/seo';
import { PROJECTS } from '../../../../../content/projects';
import type { Localized } from '../../../../../content/projects';
import { displaySerif } from '@/lib/fonts';

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  return PROJECTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const project = PROJECTS.find((p) => p.slug === slug);
  if (!project) return {};
  const loc = locale === 'zh-TW' ? 'zh' : 'en';
  return {
    title: project.title[loc],
    description: project.oneLiner[loc],
    openGraph: ogFor(locale, {
      title: project.title[loc],
      description: project.oneLiner[loc],
      path: `/work/${slug}`,
    }),
    alternates: alternatesFor(locale, `/work/${slug}`),
    robots: robotsFor(`/work/${slug}`),
  };
}

function Paragraphs({
  items,
  loc,
  lede = false,
}: {
  items: Localized[];
  loc: 'zh' | 'en';
  /** Magazine lede: the first paragraph opens large in serif with a drop cap */
  lede?: boolean;
}) {
  return (
    <div className="mt-6 max-w-[65ch] space-y-5 md:mt-8 md:space-y-6">
      {items.map((p, i) => (
        <p
          key={p.en.slice(0, 40)}
          className={
            lede && i === 0
              ? 'drop-cap font-serif text-base leading-relaxed text-fg md:text-xl'
              : 'text-base leading-relaxed text-fg md:text-lg'
          }
        >
          {p[loc]}
        </p>
      ))}
    </div>
  );
}

export default async function CaseStudyPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const project = PROJECTS.find((p) => p.slug === slug);
  if (!project) notFound();

  const t = await getTranslations({ locale, namespace: 'common' });
  const tc = await getTranslations({ locale, namespace: 'case' });
  const ts = await getTranslations({ locale, namespace: 'sections' });
  const loc = locale === 'zh-TW' ? 'zh' : 'en';
  const index = PROJECTS.indexOf(project);
  const next = PROJECTS[(index + 1) % PROJECTS.length];
  const cs = project.caseStudy;

  return (
    <div className={`relative z-10 mx-auto max-w-[1200px] px-5 pt-24 pb-16 md:px-6 md:pt-32 md:pb-32 ${displaySerif.variable}`}>
      <CaseStudyJsonLd project={project} locale={locale} />
      <SectionHeading no={String(index + 1).padStart(2, '0')} label="WORK / CASE STUDY" />
      <h1 className="mt-6 max-w-[20ch] font-serif text-[clamp(1.75rem,6.5vw,3rem)] leading-[1.25] font-semibold tracking-tight">
        {project.title[loc]}
      </h1>
      <p className="mt-6 max-w-[52ch] text-[0.9375rem] text-muted md:text-lg">{project.oneLiner[loc]}</p>

      {/* Meta row */}
      <dl className="mt-8 grid grid-cols-1 gap-4 border-y border-line-2 py-5 font-mono text-xs md:mt-12 md:grid-cols-4 md:gap-6">
        <div>
          <dt className="tracking-[0.12em] text-faint">TYPE</dt>
          <dd className="mt-2">
            <DomainBadge domain={project.domain} />
          </dd>
        </div>
        <div>
          <dt className="tracking-[0.12em] text-faint">SCOPE</dt>
          <dd className="mt-2 text-fg">{project.scope[loc]}</dd>
        </div>
        <div>
          <dt className="tracking-[0.12em] text-faint">STACK</dt>
          <dd className="mt-2 text-fg">
            <TechList stack={project.stack} usage={techUsage(PROJECTS, loc)} l={loc} />
          </dd>
        </div>
        <div>
          <dt className="tracking-[0.12em] text-faint">LINKS</dt>
          <dd className="mt-2 text-fg">
            {project.links ? (
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                {(
                  [
                    ['LIVE', project.links.live],
                    ['APP STORE', project.links.appStore],
                    ['GOOGLE PLAY', project.links.googlePlay],
                  ] as const
                ).map(([label, href]) =>
                  href ? (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent transition-opacity hover:opacity-80"
                    >
                      {label} <ArrowUpRight size={12} strokeWidth={1.5} />
                    </a>
                  ) : null
                )}
              </span>
            ) : (
              <span className="text-muted">{tc('internal')}</span>
            )}
          </dd>
        </div>
      </dl>

      {!cs && (
        <p className="mt-10 max-w-[46ch] font-mono text-sm leading-relaxed text-muted">
          {t('underConstruction')}
        </p>
      )}

      {cs && (
        <div>
          <section aria-labelledby={sectionId('01')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="01" label="PROBLEM" name={ts('problem')} />
              <Paragraphs items={cs.problem} loc={loc} lede />
            </Reveal>
          </section>

          <section aria-labelledby={sectionId('02')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="02" label="CONSTRAINTS" name={ts('constraints')} />
              <ul className="mt-8 max-w-[65ch] space-y-4">
                {cs.constraints.map((c) => (
                  <li
                    key={c.en.slice(0, 40)}
                    className="border-l-2 border-accent pl-5 font-mono text-sm leading-relaxed text-muted"
                  >
                    {c[loc]}
                  </li>
                ))}
              </ul>
            </Reveal>
          </section>

          <section aria-labelledby={sectionId('03')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="03" label="ARCHITECTURE" name={ts('caseArchitecture')} />
              <Paragraphs items={cs.architecture} loc={loc} />
            </Reveal>
          </section>

          <section aria-labelledby={sectionId('04')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="04" label="RESPONSIBILITIES" name={ts('responsibilities')} />
              <Paragraphs items={cs.responsibilities} loc={loc} />
            </Reveal>
          </section>

          <section aria-labelledby={sectionId('05')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="05" label="CHALLENGES → SOLUTIONS" name={ts('challenges')} />
            </Reveal>
            <div className="mt-8 space-y-10 md:mt-10 md:space-y-12">
              {cs.challenges.map((ch, i) => (
                <Reveal key={ch.c.en.slice(0, 40)} delay={i * 40}>
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-12">
                    <div>
                      <p className="font-mono text-[13px] tracking-[0.12em] text-faint">
                        CHALLENGE
                      </p>
                      <p className="mt-3 text-base leading-relaxed font-medium md:text-lg">
                        {ch.c[loc]}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[13px] tracking-[0.12em] text-accent">
                        SOLUTION
                      </p>
                      <p className="mt-3 text-base leading-relaxed text-muted">{ch.s[loc]}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          <section aria-labelledby={sectionId('06')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="06" label="SYSTEM FACTS" name={ts('facts')} />
            </Reveal>
            <div className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-4">
              {cs.facts.map((f, i) => (
                <Reveal key={f.label.en} delay={i * 40}>
                  <p className="tabular font-serif text-3xl font-semibold tracking-tight text-accent md:text-5xl">
                    {f.value}
                  </p>
                  <p className="mt-2 font-mono text-xs tracking-[0.08em] text-muted">
                    {f.label[loc]}
                  </p>
                </Reveal>
              ))}
            </div>
          </section>

          <section aria-labelledby={sectionId('07')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
            <Reveal>
              <SectionOpener no="07" label="LESSONS" name={ts('lessons')} />
              <div className="mt-10 max-w-[46rem] space-y-12 md:ml-[200px]">
                {cs.lessons.map((l) => (
                  <div key={l.en.slice(0, 40)}>
                    <span aria-hidden className="block h-px w-10 bg-accent" />
                    <p className="pull-quote mt-4">{l[loc]}</p>
                  </div>
                ))}
              </div>
            </Reveal>
          </section>
        </div>
      )}

      {/* Screens — 一律 mock/合成資料 */}
      {project.screenshots && project.screenshots.length > 0 && (
        <section aria-labelledby={sectionId('08')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
          <Reveal>
            <SectionOpener no="08" label="SCREENS" name={ts('screens')} />
            <p className="mt-4 font-mono text-xs tracking-[0.06em] text-faint">
              {tc('mockNote')}
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
            {project.screenshots.map((s, i) => (
              <Reveal key={s.src} delay={i * 40} className={i === 0 ? 'md:col-span-2' : ''}>
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.src}
                    alt={s.alt[loc]}
                    loading="lazy"
                    width={1440}
                    height={900}
                    className="h-auto w-full rounded-[6px] border border-line-2"
                  />
                  <figcaption className="mt-3 break-words font-mono text-[13px] tracking-[0.06em] text-muted">
                    {s.caption[loc]}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Architecture diagrams — derived from the real codebase */}
      {project.diagrams && project.diagrams.length > 0 && (
        <section aria-labelledby={sectionId('09')} className="tick mt-12 border-t border-line-2 pt-10 md:mt-20 md:pt-14">
          <Reveal>
            <SectionOpener no="09" label="ARCHITECTURE DIAGRAMS" name={ts('diagrams')} />
            <p className="mt-4 font-mono text-xs tracking-[0.06em] text-faint">
              {tc('diagramNote')}
            </p>
          </Reveal>
          <div className="mt-10 flex flex-col gap-10">
            {project.diagrams.map((d, i) => (
              <Reveal key={d.src} delay={i * 40} className="min-w-0">
                <figure className="min-w-0">
                  <a
                    href={d.src}
                    target="_blank"
                    rel="noreferrer"
                    className="block max-w-full overflow-x-auto rounded-[6px] border border-line-2 bg-white p-2 md:p-4"
                    title={tc('diagramOpenFull')}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={d.src}
                      alt={d.alt[loc]}
                      loading="lazy"
                      className="h-auto w-full min-w-[1100px]"
                    />
                  </a>
                  <figcaption className="mt-3 break-words font-mono text-[13px] tracking-[0.06em] text-muted">
                    {d.caption[loc]}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Next case study */}
      <Link
        href={`/work/${next.slug}`}
        className="group mt-14 flex items-center md:mt-24 justify-between border-t border-line-2 pt-10"
      >
        <div>
          <p className="font-mono text-[13px] tracking-[0.12em] text-faint">NEXT</p>
          <p className="mt-2 font-serif text-2xl font-semibold transition-transform duration-200 group-hover:translate-x-1 md:text-3xl">
            {next.title[loc]}
          </p>
        </div>
        <ArrowUpRight
          size={24}
          strokeWidth={1.5}
          className="text-faint transition-colors duration-200 group-hover:text-accent"
        />
      </Link>
    </div>
  );
}
