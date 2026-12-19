import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { NAV_ITEMS, isRouteActive } from '../data/siteConfig';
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
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ease-out ${
          isSolid
            ? 'bg-ivory/95 backdrop-blur-md border-b border-hairline shadow-[0_6px_24px_-18px_rgba(41,19,77,0.2)]'
            : 'bg-gradient-to-b from-brand-deep/55 via-brand-deep/20 to-transparent border-b border-transparent'
        }`}
      >
        <Container size="wide">
          <div className="flex h-[72px] items-center justify-between gap-2 sm:gap-4 xl:gap-5">
            {/* Brand Wordmark */}
            <Link
              to="/"
              className={`font-serif text-[1.25rem] sm:text-2xl font-semibold tracking-[0.04em] whitespace-nowrap shrink-0 transition-colors duration-200 ${
                isSolid ? 'text-brand-deep' : 'text-white'
              }`}
            >
              {t('brand.name')}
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
                    className={`relative py-1.5 font-sans text-[12.5px] 2xl:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-200 ${
                      isSolid
                        ? active
                          ? 'text-brand-deep'
                          : 'text-ink-muted hover:text-brand-deep'
                        : active
                          ? 'text-white'
                          : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {t(item.labelKey)}
                    {active && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full ${
                          isSolid ? 'bg-saffron' : 'bg-gold-light'
                        }`}
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Actions (Single LanguageSelector across desktop & mobile) */}
            <div className="flex items-center gap-1 sm:gap-2 xl:gap-2.5 shrink-0">
              <LanguageSelector tone={isSolid ? 'dark' : 'light'} align="right" />
              <div className="hidden xl:block">
                <Button
                  to="/plan-your-visit"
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
                className={`inline-flex xl:hidden h-11 w-11 items-center justify-center rounded-full transition-colors cursor-pointer ${
                  isSolid
                    ? 'text-brand-deep hover:bg-brand/8'
                    : 'text-white hover:bg-white/15'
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
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-30 bg-brand-deep/45 backdrop-blur-xs xl:hidden"
              aria-hidden="true"
            />
            <motion.nav
              id="mobile-navigation-drawer"
              aria-label={t('a11y.mobileNav')}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-0 top-[72px] z-40 max-h-[calc(100vh-72px)] overflow-y-auto border-b border-hairline bg-ivory px-5 py-6 shadow-xl xl:hidden"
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
                        className={`flex min-h-[48px] items-center justify-between border-b border-hairline/60 px-2 font-serif text-lg transition-colors ${
                          active
                            ? 'text-saffron font-medium'
                            : 'text-brand-deep hover:text-saffron'
                        }`}
                      >
                        <span>{t(item.labelKey)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 flex flex-col gap-3">
                <Button
                  to="/plan-your-visit"
                  variant="primary"
                  size="lg"
                  onClick={() => setMobileOpen(false)}
                  className="w-full"
                >
                  {t('nav.cta')}
                </Button>
                <p className="text-center font-sans text-xs text-ink-subtle">
                  {t('brand.tagline')}
                </p>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
