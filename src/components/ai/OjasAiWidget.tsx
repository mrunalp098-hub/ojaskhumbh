import { Suspense, lazy, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Loader2, Sparkles } from 'lucide-react';

const LazyOjasAiChat = lazy(() =>
  import('./OjasAiChat').then((mod) => ({ default: mod.OjasAiChat })),
);

/**
 * Floating OJAS AI assistant widget shown in the bottom-right corner across pages
 * (hidden on the dedicated /ai page). Lazily loads chat code only when opened.
 */
export function OjasAiWidget() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);

  const isAiPage = pathname === '/ai' || pathname.startsWith('/ai/');

  useEffect(() => {
    if (!open) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open]);

  if (isAiPage) return null;

  return (
    <div className="fixed right-4 bottom-20 z-40 sm:right-6 sm:bottom-6">
      <AnimatePresence>
        {open && (
          <motion.div
            key="ojas-ai-drawer"
            role="dialog"
            aria-modal="false"
            aria-label={t('ai.panelTitle')}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
            className="h-[min(600px,calc(100dvh-7rem))] w-[min(395px,calc(100vw-2rem))]"
          >
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center rounded-lg border border-hairline bg-white">
                  <Loader2 className="h-6 w-6 animate-spin text-brand" aria-label={t('common.loading')} />
                </div>
              }
            >
              <LazyOjasAiChat mode="widget" onClose={() => setOpen(false)} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-label={t('ai.fabLabel')}
          className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-brand-deep px-4 py-3 text-sm font-medium text-white transition-transform hover:-translate-y-0.5 hover:bg-brand focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-saffron"
        >
          <Sparkles className="h-4 w-4 text-gold-light" aria-hidden="true" />
          <span className="hidden sm:inline">{t('ai.fabLabel')}</span>
        </button>
      )}
    </div>
  );
}
