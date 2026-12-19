import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GA_ID } from '@/lib/analytics';
import { CONTACT_EMAIL, GITHUB_URL } from '../../../content/site';

export function Footer() {
  const t = useTranslations('footer');
  const nav = useTranslations('nav');

  return (
    <footer className="relative z-10 border-t-[3px] border-fg">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 py-8 md:flex-row md:py-12 md:items-center md:justify-between md:px-6">
        <div>
          <p className="text-sm text-muted md:text-base">{t('statement')}</p>
          {GA_ID && <p className="mt-2 text-xs text-faint">{t('analytics')}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-sm tracking-[0.08em] text-muted">
          <Link href="/tools" className="transition-colors duration-200 hover:text-fg">
            {nav('tools')}
          </Link>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="transition-colors duration-200 hover:text-fg"
          >
            {CONTACT_EMAIL.toUpperCase()}
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors duration-200 hover:text-fg"
          >
            GITHUB ↗
          </a>
          <span className="text-faint">© {new Date().getFullYear()} BINBIN</span>
        </div>
      </div>
    </footer>
  );
}
