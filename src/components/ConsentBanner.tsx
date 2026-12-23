import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const CONSENT_STORAGE_KEY = 'ojas360_storage_consent';

type ConsentChoice = 'accepted' | 'declined' | null;

function readConsent(): ConsentChoice {
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return val === 'accepted' || val === 'declined' ? val : null;
  } catch {
    return null;
  }
}

/**
 * Lightweight consent notice shown ONLY for optional / non-essential browser storage.
 * Essential security, authentication, language preference, and session chat storage are unaffected.
 */
export function ConsentBanner() {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<ConsentChoice>(() =>
    typeof window === 'undefined' ? 'accepted' : readConsent(),
  );

  useEffect(() => {
    if (choice === 'accepted' || choice === 'declined') {
      try {
        window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }
  }, [choice]);

  if (choice !== null) return null;

  return (
    <aside
      role="region"
      aria-label={t('cookies.bannerLabel')}
      className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-2xl rounded-lg border border-hairline bg-white p-4 sm:right-auto sm:bottom-6 sm:left-6 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <p className="text-xs leading-relaxed text-ink-muted sm:text-[13px]">
          {t('cookies.bannerText')}{' '}
          <Link
            to="/cookies"
            className="font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:text-saffron"
          >
            {t('cookies.learnMore')}
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setChoice('declined')}
            className="rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-ivory-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            {t('cookies.decline')}
          </button>
          <button
            type="button"
            onClick={() => setChoice('accepted')}
            className="rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            {t('cookies.accept')}
          </button>
        </div>
      </div>
    </aside>
  );
}
