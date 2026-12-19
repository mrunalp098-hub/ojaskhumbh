import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FOOTER_COLUMNS } from '../data/siteConfig';
import { useLanguage } from '../i18n';
import { Container } from './Container';
import { LanguageSelector } from './LanguageSelector';

const SOCIAL_ITEMS = [
  {
    id: 'instagram',
    labelKey: 'footer.social.instagram',
    to: '/about#contact',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    id: 'youtube',
    labelKey: 'footer.social.youtube',
    to: '/about#contact',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
      </svg>
    ),
  },
  {
    id: 'x',
    labelKey: 'footer.social.x',
    to: '/about#contact',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
        <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
      </svg>
    ),
  },
  {
    id: 'linkedin',
    labelKey: 'footer.social.linkedin',
    to: '/about#contact',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
];

export function Footer() {
  const { t } = useTranslation();
  const { formatYear } = useLanguage();

  return (
    <footer className="bg-brand-deep text-white">
      <Container className="py-16 sm:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 lg:pr-8">
            <Link
              to="/"
              className="inline-block font-serif text-2xl sm:text-[1.75rem] font-semibold tracking-[0.04em] text-white"
            >
              {t('brand.name')}
            </Link>
            <p className="mt-2 font-serif text-sm italic text-gold-light">
              {t('footer.tagline')}
            </p>
            <p className="mt-5 max-w-sm font-sans text-sm leading-[1.7] text-white/75">
              {t('footer.description')}
            </p>

            {/* Social Icons */}
            <div
              className="mt-7 flex items-center gap-3"
              aria-label={t('a11y.socialLinks')}
            >
              {SOCIAL_ITEMS.map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  aria-label={t(item.labelKey)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors duration-200 hover:border-gold-light hover:bg-white/10 hover:text-white"
                >
                  {item.icon}
                </Link>
              ))}
            </div>
          </div>

          {/* 4 Link Columns */}
          <nav
            aria-label={t('a11y.footerNav')}
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 lg:col-span-8"
          >
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.id} className="min-w-0">
                <h3 className="font-sans text-xs font-medium tracking-[0.14em] text-gold-light uppercase break-words">
                  {t(column.titleKey)}
                </h3>
                <ul className="mt-5 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.labelKey}>
                      <Link
                        to={link.to}
                        className="font-sans text-sm text-white/80 transition-colors duration-200 hover:text-white break-words"
                      >
                        {t(link.labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Legal & Language Row */}
        <div className="mt-14 flex flex-col gap-5 border-t border-white/15 pt-8 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <p className="font-sans text-xs text-white/65">
              {t('footer.legal.copyright', { year: formatYear(2026) })}
            </p>
            <div className="flex flex-wrap items-center gap-6 text-xs text-white/75">
              <Link to="/privacy" className="transition-colors hover:text-white">
                {t('footer.legal.privacy')}
              </Link>
              <Link to="/terms" className="transition-colors hover:text-white">
                {t('footer.legal.terms')}
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-sans text-xs text-white/65">
              {t('footer.languageLabel')}
            </span>
            <LanguageSelector variant="footer" tone="light" align="right" />
          </div>
        </div>
      </Container>
    </footer>
  );
}
