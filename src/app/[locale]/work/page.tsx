import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowUpRight, Lock } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Reveal } from '@/components/motion/Reveal';
import { alternatesFor, ogFor, robotsFor } from '@/lib/seo';
import { PROJECTS } from '../../../../content/projects';
import type { Project } from '../../../../content/projects';
import { displaySerif } from '@/lib/fonts';

type Props = { params: Promise<{ locale: string }> };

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

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** 一張圖 + 一個專案名。沒有截圖的內部專案用藍圖方格佔位,不放假圖。 */
function ProjectGrid({ projects, loc }: { projects: Project[]; loc: 'zh' | 'en' }) {
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((p, i) => {
        const cover = p.screenshots?.[0];
        return (
          <li key={p.slug}>
            <Reveal delay={(i % 3) * 60}>
              <Link href={`/work/${p.slug}`} className="group block">
                <div className="relative aspect-[16/10] overflow-hidden border border-line-2 bg-surface">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element -- static export, images.unoptimized
                    <img
                      src={`${BASE}${cover.src}`}
                      alt={cover.alt[loc]}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div
                      aria-hidden
                      className="flex h-full w-full items-center justify-center font-mono text-5xl text-faint"
                      style={{
                        backgroundImage:
                          'linear-gradient(var(--line-2) 1px, transparent 1px), linear-gradient(90deg, var(--line-2) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                      }}
                    >
                      <Lock size={28} strokeWidth={1.25} />
                    </div>
                  )}
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-lg font-semibold md:text-xl">{p.title[loc]}</h3>
                  <ArrowUpRight
                    size={18}
                    strokeWidth={1.5}
                    className="shrink-0 text-faint transition-colors group-hover:text-accent"
                  />
                </div>
              </Link>
            </Reveal>
          </li>
        );
      })}
    </ul>
  );
}

export default async function WorkPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'work' });
  const loc = locale === 'zh-TW' ? 'zh' : 'en';

  const publicProjects = PROJECTS.filter((p) => p.visibility === 'public');
  const internalProjects = PROJECTS.filter((p) => p.visibility === 'internal');

  return (
    <div className={`relative z-10 mx-auto max-w-[1200px] px-5 pt-24 pb-16 md:px-6 md:pt-32 md:pb-32 ${displaySerif.variable}`}>
      <h1 className="font-serif text-[clamp(1.875rem,7vw,3.25rem)] font-semibold tracking-tight">
        {t('title')}
      </h1>

      <section aria-label={t('publicLabel')} className="mt-10 md:mt-16">
        <h2 className="mb-6 font-mono text-[13px] tracking-[0.12em] text-faint">{t('publicLabel')}</h2>
        <ProjectGrid projects={publicProjects} loc={loc} />
      </section>

      <section aria-label={t('internalLabel')} className="mt-16 md:mt-24">
        <h2 className="mb-6 font-mono text-[13px] tracking-[0.12em] text-faint">{t('internalLabel')}</h2>
        <ProjectGrid projects={internalProjects} loc={loc} />
      </section>
    </div>
  );
}
