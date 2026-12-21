import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ProfileJsonLd } from '@/lib/jsonld';
import { alternatesFor, ogFor, robotsFor } from '@/lib/seo';
import { CONTACT_EMAIL, GITHUB_URL } from '../../../../content/site';
import { EXPERIENCE } from '../../../../content/experience';
import { PROJECTS } from '../../../../content/projects';
import { Avatar } from '@/components/ui/Avatar';
import { TechList } from '@/components/ui/TechIcon';
import { Reveal } from '@/components/motion/Reveal';
import '@/styles/about.css';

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

type Service = { title: string; points: string[]; tech: string };

/**
 * About — hero, what I do, selected projects, experience, contact.
 * Projects are the ones flagged `featured` that have a screenshot to show.
 */
export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'about' });
  const l = locale === 'zh-TW' ? 'zh' : 'en';
  const services = t.raw('services') as Service[];

  const featured = PROJECTS.filter((p) => p.featured && p.screenshots && p.screenshots.length > 0).slice(0, 5);

  return (
    <div className="ab">
      <ProfileJsonLd locale={locale} />

      <header className="ab-hero">
        <div className="ab-hero-text">
          <p className="ab-kicker">{t('kicker')}</p>
          <h1 className="ab-name">{t('headline')}</h1>
          <p className="ab-lead">{t('lead')}</p>
          <p className="ab-status">
            <span className="ab-dot" aria-hidden />
            {t('status')}
          </p>
          <div className="ab-actions">
            <a className="ab-btn ab-btn-primary" href="#ab-contact">
              {t('contactTitle')}
            </a>
            <Link className="ab-btn" href="/">
              {t('ctaWork')} →
            </Link>
          </div>
        </div>
        <Avatar title={t('avatarAlt')} size={200} className="ab-avatar" />
      </header>

      <section className="ab-section" aria-labelledby="ab-services">
        <h2 id="ab-services" className="ab-h2">
          <span>01</span> {t('servicesTitle')}
        </h2>
        <div className="ab-cards">
          {services.map((s, i) => (
            <Reveal key={s.title} delay={i * 80}>
              <article className="ab-card">
                <h3>{s.title}</h3>
                <ul>
                  {s.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <p className="ab-card-tech">{s.tech}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="ab-section" aria-labelledby="ab-projects">
        <h2 id="ab-projects" className="ab-h2">
          <span>02</span> {t('projectsTitle')}
        </h2>
        <p className="ab-sub">{t('projectsLede')}</p>
        <div className="ab-projects">
          {featured.map((p) => {
            const shot = p.screenshots![0];
            return (
              <Reveal key={p.slug}>
                <article className="ab-project">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shot.src} alt={shot.alt[l]} loading="lazy" className="ab-shot" />
                  <div className="ab-project-body">
                    <h3>{p.title[l]}</h3>
                    <p>{p.oneLiner[l]}</p>
                    <TechList stack={p.stack.slice(0, 6)} l={l} className="ab-tags" />
                    <div className="ab-project-links">
                      {p.caseStudy && (
                        <Link className="ab-btn ab-btn-primary" href={`/work/${p.slug}`}>
                          {t('viewCase')} →
                        </Link>
                      )}
                      {p.links?.live && (
                        <a className="ab-btn" href={p.links.live} rel="noopener noreferrer">
                          {t('viewLive')} ↗
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
        <Link className="ab-more" href="/">
          {t('allProjects')}
        </Link>
      </section>

      <section className="ab-section" aria-labelledby="ab-exp">
        <h2 id="ab-exp" className="ab-h2">
          <span>03</span> {t('experienceTitle')}
        </h2>
        <ol className="ab-timeline">
          {EXPERIENCE.map((e) => (
            <li key={e.period + e.role.en}>
              <p className="ab-period">{e.period}</p>
              <h3>{e.role[l]}</h3>
              <p className="ab-org">{e.org[l]}</p>
              <p className="ab-desc">{e.summary[l]}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="ab-contact" className="ab-section ab-contact" aria-labelledby="ab-contact-h">
        <h2 id="ab-contact-h" className="ab-h2">
          <span>04</span> {t('contactTitle')}
        </h2>
        <p className="ab-sub">{t('contactBody')}</p>
        <div className="ab-actions">
          <a className="ab-btn ab-btn-primary" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          <a className="ab-btn" href={GITHUB_URL} rel="noopener noreferrer">
            {t('ctaGithub')} ↗
          </a>
        </div>
      </section>
    </div>
  );
}
