import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SectionOpener, sectionId } from '@/components/ui/SectionOpener';
import { ProfileJsonLd } from '@/lib/jsonld';
import { alternatesFor, ogFor, robotsFor } from '@/lib/seo';
import { CONTACT_EMAIL, GITHUB_URL } from '../../../../content/site';
import { SKILLS_CORE, SKILLS_USED } from '../../../../content/skills';
import { EXPERIENCE } from '../../../../content/experience';
import { Avatar } from '@/components/ui/Avatar';
import { displaySerif } from '@/lib/fonts';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'about' });
  const m = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: t('title'),
    description: m('about'),
    openGraph: ogFor(locale, { title: t('title'), description: m('about'), path: '/about' }),
    alternates: alternatesFor(locale, '/about'),
    robots: robotsFor('/about'),
  };
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'about' });
  const ts = await getTranslations({ locale, namespace: 'sections' });
  const loc = locale === 'zh-TW' ? 'zh' : 'en';

  return (
    <div className={`relative z-10 mx-auto max-w-[760px] px-5 pt-28 pb-20 md:px-6 md:pb-32 ${displaySerif.variable}`}>
      <ProfileJsonLd locale={locale} />
      <SectionHeading no="01" label="ABOUT" />
      <h1 className="sr-only">{t('title')}</h1>

      <div className="mt-8 flex flex-col items-start gap-6 md:flex-row md:items-center md:gap-10">
        <Avatar title={t('avatarAlt')} size={96} className="shrink-0 text-fg md:h-32 md:w-32" />
        <div>
          <p className="font-serif text-lg leading-relaxed font-medium md:text-2xl">{t('p1')}</p>
          <p className="mt-4 font-mono text-sm text-muted">{t('status')}</p>
        </div>
      </div>

      <section aria-labelledby={sectionId('02')} className="mt-14 border-t border-line-2 pt-10 md:mt-20 md:pt-12">
        <SectionOpener no="02" label="EXPERIENCE" name={ts('experience')} />
        <ul className="mt-8 space-y-8">
          {EXPERIENCE.map((e) => (
            <li key={e.period + e.role.en} className="grid grid-cols-1 gap-1 md:grid-cols-[170px_1fr] md:gap-8">
              <p className="font-mono text-xs tracking-[0.1em] text-faint">{e.period}</p>
              <div>
                <h3 className="font-serif text-base font-semibold md:text-lg">
                  {e.role[loc]}
                  <span className="font-sans text-base font-medium text-muted"> — {e.org[loc]}</span>
                </h3>
                <p className="mt-1 text-sm text-muted md:text-base">{e.summary[loc]}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={sectionId('03')} className="mt-14 border-t border-line-2 pt-10 md:mt-20 md:pt-12">
        <SectionOpener no="03" label="SKILLS" name={ts('skills')} />
        <dl className="mt-8 space-y-6">
          <div className="grid grid-cols-1 gap-1 md:grid-cols-[170px_1fr] md:gap-8">
            <dt className="font-mono text-xs tracking-[0.1em] text-faint">{t('skillsCore')}</dt>
            <dd className="font-serif text-base font-semibold md:text-lg">{SKILLS_CORE.join(' · ')}</dd>
          </div>
          <div className="grid grid-cols-1 gap-1 md:grid-cols-[170px_1fr] md:gap-8">
            <dt className="font-mono text-xs tracking-[0.1em] text-faint">{t('skillsUsed')}</dt>
            <dd className="text-sm text-muted md:text-base">{SKILLS_USED.join(' · ')}</dd>
          </div>
        </dl>
      </section>

      <p className="mt-14 flex flex-wrap md:mt-20 gap-x-8 gap-y-2 border-t border-line-2 pt-8 font-mono text-sm">
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <a href={GITHUB_URL} rel="noopener noreferrer">
          github.com/NameCallBob
        </a>
      </p>
    </div>
  );
}
