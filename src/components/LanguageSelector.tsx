import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { filterLanguages, useLanguage, type LanguageCode } from '../i18n';

interface LanguageSelectorProps {
  variant?: 'header' | 'footer';
  tone?: 'light' | 'dark';
  align?: 'left' | 'right';
  className?: string;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 639px)').matches;
  });

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const handleChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  return isMobile;
}

export function LanguageSelector({
  variant = 'header',
  tone = 'dark',
  align = 'right',
  className = '',
}: LanguageSelectorProps) {
  const { t } = useTranslation();
  const { language, currentLanguage, languages, changeLanguage } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const isMobile = useIsMobileViewport();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const listboxId = useId();
  const titleId = useId();

  const filteredLanguages = useMemo(
    () => filterLanguages(query, languages),
    [query, languages],
  );

  // Reset search and highlight current language whenever the menu opens
  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }

    const currentIdx = languages.findIndex((item) => item.code === language);
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);

    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, language, languages]);

  // Keep activeIndex in bounds when the filtered list changes
  useEffect(() => {
    if (!open) return;
    if (filteredLanguages.length === 0) {
      setActiveIndex(-1);
      return;
    }
    if (activeIndex < 0 || activeIndex >= filteredLanguages.length) {
      setActiveIndex(0);
    }
  }, [filteredLanguages, activeIndex, open]);

  // Keep the keyboard-focused option scrolled into view
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = optionRefs.current[activeIndex];
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  // Close on outside click and Escape (global fallback), lock body scroll on mobile sheet
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (isMobile) return;
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleWindowKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    const previousOverflow = isMobile ? document.body.style.overflow : '';
    if (isMobile) {
      document.body.style.overflow = 'hidden';
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleWindowKeyDown);

    return () => {
      if (isMobile) {
        document.body.style.overflow = previousOverflow;
      }
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [open, isMobile]);

  function handleClose() {
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handleSelect(code: LanguageCode) {
    void changeLanguage(code);
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handlePanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const count = filteredLanguages.length;
    if (event.key === 'Escape') {
      event.preventDefault();
      handleClose();
      return;
    }

    if (count === 0) return;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + count) % count);
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(count - 1);
        break;
      case 'Enter': {
        const target = event.target as HTMLElement;
        if (target.tagName === 'BUTTON' && target.dataset.clearSearch === 'true') {
          return;
        }
        if (activeIndex >= 0 && activeIndex < count) {
          event.preventDefault();
          handleSelect(filteredLanguages[activeIndex].code);
        }
        break;
      }
      default:
        break;
    }
  }

  const isLight = tone === 'light';
  const isFooter = variant === 'footer';
  const activeOptionId =
    open && activeIndex >= 0 && filteredLanguages[activeIndex]
      ? `${listboxId}-opt-${filteredLanguages[activeIndex].code}`
      : undefined;

  const triggerClasses = isFooter
    ? 'inline-flex items-center justify-between gap-2.5 min-w-0 max-w-full rounded-full border border-white/25 bg-white/8 px-4 py-2 text-xs sm:text-[13px] font-medium text-white transition-colors duration-200 hover:border-gold-light hover:bg-white/14 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light'
    : `inline-flex items-center gap-1.5 min-w-0 max-w-[144px] sm:max-w-[172px] rounded-full px-2.5 sm:px-3 py-2 text-xs sm:text-[13px] font-medium transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
        isLight
          ? 'text-white/95 hover:text-white hover:bg-white/12 focus-visible:outline-gold-light'
          : 'text-ink hover:text-brand hover:bg-brand/6 focus-visible:outline-saffron'
      }`;

  const panelInner = (
    <div onKeyDown={handlePanelKeyDown} className="flex flex-col max-h-full min-h-0">
      {/* Header & Search */}
      <div className="shrink-0 px-3.5 pt-3.5 pb-3 border-b border-hairline/80">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <p
            id={titleId}
            className="font-sans text-[11px] font-medium tracking-[0.12em] text-ink-subtle uppercase"
          >
            {t('language.menuTitle')}
          </p>
          {isMobile && (
            <button
              type="button"
              onClick={handleClose}
              aria-label={t('language.closeLabel')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-ivory-warm hover:text-brand-deep transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-label={t('language.searchLabel')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder={t('language.searchPlaceholder')}
            className="w-full rounded-lg border border-hairline bg-ivory/70 py-2 pl-9 pr-8 font-sans text-sm text-ink placeholder:text-ink-subtle/80 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15 transition-colors"
          />
          {query && (
            <button
              type="button"
              data-clear-search="true"
              onClick={() => {
                setQuery('');
                setActiveIndex(0);
                searchInputRef.current?.focus();
              }}
              aria-label={t('language.clearSearch')}
              className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-subtle hover:bg-ivory-warm hover:text-ink transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Language List */}
      <ul
        id={listboxId}
        role="listbox"
        aria-label={t('a11y.languageList')}
        className={`flex-1 overflow-y-auto overscroll-contain p-2 space-y-0.5 ${
          isMobile ? 'max-h-[58svh]' : 'max-h-[19rem]'
        }`}
      >
        {filteredLanguages.length > 0 ? (
          filteredLanguages.map((lang, index) => {
            const isSelected = lang.code === language;
            const isActive = index === activeIndex;
            return (
              <li key={lang.code} role="presentation">
                <button
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  id={`${listboxId}-opt-${lang.code}`}
                  type="button"
                  role="option"
                  lang={lang.code}
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleSelect(lang.code)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-brand/8 text-brand-deep'
                      : isActive
                        ? 'bg-ivory-warm text-brand-deep'
                        : 'text-ink hover:bg-ivory-warm'
                  }`}
                >
                  <span className="min-w-0 flex flex-col">
                    <span className="truncate font-sans text-sm font-medium leading-snug">
                      {lang.nativeName}
                    </span>
                    {lang.englishName !== lang.nativeName && (
                      <span className="truncate font-sans text-[11px] font-normal text-ink-subtle">
                        {lang.englishName}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <span
                      className="inline-flex shrink-0 items-center text-saffron"
                      aria-label={t('a11y.selectedLanguage')}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                </button>
              </li>
            );
          })
        ) : (
          <li className="px-3 py-6 text-center font-sans text-sm text-ink-subtle">
            {t('language.noResults')}
          </li>
        )}
      </ul>
    </div>
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={`${t('a11y.languageSelector')}: ${currentLanguage.nativeName}`}
        className={triggerClasses}
      >
        <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span lang={currentLanguage.code} className="truncate">
          {currentLanguage.nativeName}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isMobile
        ? typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {open && (
                <div className="fixed inset-0 z-50 flex items-end">
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
                    transition={{ duration: shouldReduceMotion ? 0.05 : 0.2 }}
                    onClick={handleClose}
                    className="fixed inset-0 bg-brand-deep/55"
                    aria-hidden="true"
                  />
                  <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={titleId}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 28 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
                    transition={{
                      duration: shouldReduceMotion ? 0.05 : 0.26,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="relative z-10 w-full max-h-[82svh] overflow-hidden rounded-t-2xl border-t border-hairline bg-white text-ink shadow-2xl pb-[max(0.5rem,env(safe-area-inset-bottom))]"
                  >
                    <div className="flex justify-center pt-2.5" aria-hidden="true">
                      <span className="h-1 w-10 rounded-full bg-hairline" />
                    </div>
                    {panelInner}
                  </motion.div>
                </div>
              )}
            </AnimatePresence>,
            document.body,
          )
        : (
          <AnimatePresence>
            {open && (
              <motion.div
                role="dialog"
                aria-labelledby={titleId}
                initial={
                  shouldReduceMotion
                    ? false
                    : { opacity: 0, y: isFooter ? 8 : -8, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: isFooter ? 6 : -6, scale: 0.98 }
                }
                transition={{
                  duration: shouldReduceMotion ? 0.05 : 0.18,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`absolute z-50 w-72 overflow-hidden rounded-xl border border-hairline bg-white text-ink shadow-[0_22px_50px_-18px_rgba(41,19,77,0.28)] ${
                  isFooter ? 'bottom-full mb-2.5' : 'top-full mt-2'
                } ${align === 'right' ? 'right-0' : 'left-0'}`}
              >
                {panelInner}
              </motion.div>
            )}
          </AnimatePresence>
        )}
    </div>
  );
}
