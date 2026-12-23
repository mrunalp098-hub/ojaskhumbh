import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CONSENT_STORAGE_KEY } from '../components/ConsentBanner';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';

const COOKIE_SECTIONS = ['essential', 'optional', 'manage'] as const;

export function CookieNoticePage() {
  const { t } = useTranslation();
  const [savedNotice, setSavedNotice] = useState(false);

  const handleReset = () => {
    try {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      setSavedNotice(true);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section className="bg-ivory py-24 sm:py-32">
      <Container size="narrow" className="space-y-12">
        <SectionHeading
          as="h1"
          eyebrow={t('legal.cookies.eyebrow')}
          title={t('legal.cookies.title')}
          subtitle={t('legal.cookies.updated')}
        />

        <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-5 py-4 text-sm leading-relaxed text-amber-950">
          <p className="font-medium">{t('legal.placeholderNoticeTitle')}</p>
          <p className="mt-1">{t('legal.controllerPlaceholder')}</p>
        </div>

        <p className="text-base leading-[1.8] text-ink-muted">{t('legal.cookies.intro')}</p>

        <div className="space-y-10">
          {COOKIE_SECTIONS.map((section) => (
            <article key={section} className="border-t border-hairline pt-7">
              <h2 className="font-serif text-2xl font-medium text-brand-deep">
                {t(`legal.cookies.sections.${section}.title`)}
              </h2>
              <p className="mt-3 text-sm leading-[1.85] text-ink-muted sm:text-[15px]">
                {t(`legal.cookies.sections.${section}.body`)}
              </p>
            </article>
          ))}
        </div>

        <div className="rounded-lg border border-hairline bg-white p-6">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-full border border-brand/30 bg-white px-5 py-2.5 text-sm font-medium text-brand transition-colors hover:bg-brand/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            {t('legal.cookies.resetButton')}
          </button>
          {savedNotice && (
            <p role="status" className="mt-3 text-xs font-medium text-emerald-800">
              {t('legal.cookies.resetDone')}
            </p>
          )}
        </div>
      </Container>
    </section>
  );
}
