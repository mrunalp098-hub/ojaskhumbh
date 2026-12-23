import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { NAV_ITEMS, PLATFORM_CONFIG, isRouteActive } from '../data/siteConfig';
import { BrandMark } from './BrandMark';
import { Button } from './Button';
import { Container } from './Container';
import { LanguageSelector } from './LanguageSelector';

export function Header() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = pathname === '/';
  const isSolid = !isHome || scrolled || mobileOpen;

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 48);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-200 ${
          isSolid
            ? 'border-b border-hairline bg-white'
            : 'border-b border-white/20 bg-brand'
        }`}
      >
        <Container size="wide">
          <div className="flex h-[72px] items-center justify-between gap-2 sm:gap-4 xl:gap-5">
            {/* Brand Wordmark + Configurable Institutional Logo Slot */}
            <Link
              to="/"
              className={`flex items-center gap-3 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                isSolid ? 'text-brand' : 'text-white'
              }`}
            >
              {PLATFORM_CONFIG.logoSlot.enabled && PLATFORM_CONFIG.logoSlot.imageUrl ? (
                <img
                  src={PLATFORM_CONFIG.logoSlot.imageUrl}
                  alt={PLATFORM_CONFIG.logoSlot.label}
                  className="h-8 w-8 rounded-lg border border-hairline object-contain bg-white"
                />
              ) : (
                <BrandMark size="sm" tone={isSolid ? 'onLight' : 'onDark'} />
              )}
              <span className="font-serif text-[1.2rem] sm:text-2xl font-semibold tracking-[0.03em]">
                {t('brand.name')}
              </span>
            </Link>

            {/* Desktop Primary Navigation */}
            <nav
              aria-label={t('a11y.mainNav')}
              className="hidden xl:flex min-w-0 items-center gap-3.5 2xl:gap-6"
            >
              {NAV_ITEMS.map((item) => {
                const active = isRouteActive(pathname, item.to);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`relative py-1.5 font-sans text-[12.5px] 2xl:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                      isSolid
                        ? active
                          ? 'text-brand'
                          : 'text-ink-muted hover:text-brand'
                        : active
                          ? 'text-white'
                          : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {t(item.labelKey)}
                    {active && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 -bottom-0.5 h-[2px] ${
                          isSolid ? 'bg-saffron' : 'bg-white'
                        }`}
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-1 sm:gap-2 xl:gap-2.5 shrink-0">
              <LanguageSelector tone={isSolid ? 'dark' : 'light'} align="right" />
              <div className="hidden xl:block">
                <Button
                  to="/assistance/request"
                  variant={isSolid ? 'primary' : 'primaryLight'}
                  size="sm"
                  className="px-4 2xl:px-5 py-2.5 text-[12.5px] 2xl:text-[13px]"
                >
                  {t('nav.cta')}
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-expanded={mobileOpen}
                aria-controls="mobile-navigation-drawer"
                aria-label={mobileOpen ? t('a11y.closeMenu') : t('a11y.openMenu')}
                className={`inline-flex xl:hidden h-11 w-11 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  isSolid
                    ? 'border-hairline text-brand hover:bg-ivory'
                    : 'border-white/30 text-white hover:bg-white hover:text-brand'
                }`}
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </Container>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-30 bg-ink/60 xl:hidden"
              aria-hidden="true"
            />
            <motion.nav
              id="mobile-navigation-drawer"
              aria-label={t('a11y.mobileNav')}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-x-0 top-[72px] z-40 max-h-[calc(100vh-72px)] overflow-y-auto border-b border-hairline bg-white px-5 py-6 xl:hidden"
            >
              <ul className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const active = isRouteActive(pathname, item.to);
                  return (
                    <li key={item.id}>
                      <Link
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex min-h-[48px] items-center justify-between border-b border-hairline px-2 font-serif text-lg transition-colors ${
                          active
                            ? 'text-brand font-semibold'
                            : 'text-ink hover:text-brand'
                        }`}
                      >
                        <span>{t(item.labelKey)}</span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link
                    to="/org"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[48px] items-center border-b border-hairline px-2 font-sans text-sm font-medium text-ink-muted hover:text-brand"
                  >
                    {t('institutional.orgPortal')}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/volunteer/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[48px] items-center border-b border-hairline px-2 font-sans text-sm font-medium text-ink-muted hover:text-brand"
                  >
                    {t('institutional.volunteerPortal')}
                  </Link>
                </li>
              </ul>

              <div className="mt-6 flex flex-col gap-3">
                <Button
                  to="/assistance/request"
                  variant="primary"
                  size="lg"
                  onClick={() => setMobileOpen(false)}
                  className="w-full"
                >
                  {t('nav.cta')}
                </Button>
                <p className="text-center font-sans text-xs text-ink-muted">
                  {PLATFORM_CONFIG.platformStatus}
                </p>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
