import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FOOTER_COLUMNS, PLATFORM_CONFIG } from '../data/siteConfig';
import { useLanguage } from '../i18n';
import { BrandMark } from './BrandMark';
import { Container } from './Container';
import { LanguageSelector } from './LanguageSelector';

export function Footer() {
  const { t } = useTranslation();
  const { formatYear } = useLanguage();

  return (
    <footer className="border-t border-hairline bg-brand text-white">
      <Container className="py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand & Institutional Positioning Column */}
          <div className="lg:col-span-4 lg:pr-8">
            <div className="flex items-center gap-3">
              {PLATFORM_CONFIG.logoSlot.enabled && PLATFORM_CONFIG.logoSlot.imageUrl ? (
                <img
                  src={PLATFORM_CONFIG.logoSlot.imageUrl}
                  alt={PLATFORM_CONFIG.logoSlot.label}
                  className="h-10 w-10 rounded-lg border border-white/30 bg-white object-contain"
                />
              ) : (
                <BrandMark size="lg" tone="onDark" />
              )}
              <Link
                to="/"
                className="inline-block font-serif text-2xl sm:text-[1.75rem] font-semibold tracking-[0.03em] text-white"
              >
                {t('brand.name')}
              </Link>
            </div>

            <p className="mt-3 inline-block rounded-lg border border-white/25 bg-brand px-3 py-1 font-sans text-xs font-medium text-white">
              {PLATFORM_CONFIG.platformStatus}
            </p>

            <p className="mt-4 font-serif text-sm italic text-ivory">
              {t('footer.tagline')}
            </p>
            <p className="mt-3 max-w-sm font-sans text-sm leading-[1.7] text-white/85">
              {t('footer.description')}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                to="/org/register"
                className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-medium text-white hover:bg-white hover:text-brand"
              >
                {t('institutional.registerOrg')}
              </Link>
              <Link
                to="/volunteer/onboarding"
                className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-medium text-white hover:bg-white hover:text-brand"
              >
                {t('institutional.volunteerPortal')}
              </Link>
            </div>
          </div>

          {/* 4 Link Columns */}
          <nav
            aria-label={t('a11y.footerNav')}
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 lg:col-span-8"
          >
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.id} className="min-w-0">
                <h3 className="font-sans text-xs font-semibold tracking-[0.12em] text-ivory uppercase break-words">
                  {t(column.titleKey)}
                </h3>
                <ul className="mt-4 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.labelKey}>
                      <Link
                        to={link.to}
                        className="font-sans text-sm text-white/85 transition-colors hover:text-white hover:underline break-words"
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
        <div className="mt-14 flex flex-col gap-5 border-t border-white/20 pt-8 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <p className="font-sans text-xs text-white/80">
              {t('footer.legal.copyright', { year: formatYear(2026) })}
            </p>
            <div className="flex flex-wrap items-center gap-6 text-xs text-white/90">
              <Link to="/privacy" className="hover:underline">
                {t('footer.legal.privacy')}
              </Link>
              <Link to="/terms" className="hover:underline">
                {t('footer.legal.terms')}
              </Link>
              <Link to="/cookies" className="hover:underline">
                {t('footer.legal.cookies')}
              </Link>
              <Link to="/about#safeguarding" className="hover:underline">
                {t('safeguarding.title')}
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-sans text-xs text-white/80">
              {t('footer.languageLabel')}
            </span>
            <LanguageSelector variant="footer" tone="light" align="right" />
          </div>
        </div>
      </Container>
    </footer>
  );
}
