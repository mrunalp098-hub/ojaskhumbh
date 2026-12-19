import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, ExternalLink, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EventRecord } from '../types/database';
import { getPublishedEventBySlug } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { formatDate } from '../i18n/formatters';
import { getLocalizedText, isSafeExternalUrl, toDateValue } from '../utils/localize';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { VerificationBadge } from '../components/VerificationBadge';

export function EventDetailPage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const record = await getPublishedEventBySlug(slug);
      setEvent(record);
    } catch {
      setError(true);
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
        <Container size="narrow">
          <div className="h-64 animate-pulse rounded-2xl border border-hairline bg-white" />
        </Container>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
        <Container size="narrow">
          <div className="rounded-2xl border border-hairline bg-white px-6 py-14 text-center">
            <p className="font-sans text-sm text-ink-muted">{t('eventsPage.errorBody')}</p>
            <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-5">
              {t('common.retry')}
            </Button>
          </div>
        </Container>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
        <Container size="narrow">
          <div className="rounded-2xl border border-hairline bg-white px-6 py-16 text-center">
            <Calendar aria-hidden="true" className="mx-auto h-8 w-8 text-ink-subtle" />
            <h1 className="mt-4 font-serif text-3xl font-medium text-brand-deep">
              {t('eventsPage.notFoundTitle')}
            </h1>
            <p className="mt-2 font-sans text-sm text-ink-muted">{t('eventsPage.notFoundBody')}</p>
            <Button to="/events" variant="primary" size="md" className="mt-6">
              {t('eventsPage.backToCalendar')}
            </Button>
          </div>
        </Container>
      </div>
    );
  }

  const title = getLocalizedText(event.title, language, event.slug);
  const description = getLocalizedText(event.description, language, '');
  const explanation = getLocalizedText(event.explanation, language, description);
  const instructions = getLocalizedText(
    event.visitorInstructions,
    language,
    t('common.informationComingSoon'),
  );
  const safeSource = isSafeExternalUrl(event.sourceUrl) ? event.sourceUrl : null;
  const showOfficialDate = event.isOfficial && safeSource !== null;
  const startDate = showOfficialDate ? toDateValue(event.startDate) : null;
  const endDate = showOfficialDate ? toDateValue(event.endDate) : null;

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        <Link
          to="/events"
          className="inline-flex items-center gap-2 font-sans text-sm font-medium text-brand-deep hover:text-saffron"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{t('eventsPage.backToCalendar')}</span>
        </Link>

        <article className="mt-6 rounded-3xl border border-hairline bg-white p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-sans text-xs font-semibold tracking-wider text-saffron uppercase">
              {startDate
                ? `${formatDate(startDate, language)}${
                    endDate ? ` – ${formatDate(endDate, language)}` : ''
                  }`
                : t('eventsPage.datePending')}
            </span>
            <VerificationBadge
              isVerified={Boolean(event.isVerified || showOfficialDate)}
              sourceUrl={event.sourceUrl}
            />
          </div>

          <h1 className="mt-4 font-serif text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.12] text-brand-deep">
            {title}
          </h1>

          {event.location && (
            <p className="mt-3 inline-flex items-center gap-1.5 font-sans text-sm text-ink-subtle">
              <MapPin aria-hidden="true" className="h-4 w-4" />
              <span>{event.location}</span>
            </p>
          )}

          <div className="mt-8 space-y-6 border-t border-hairline pt-6">
            <section>
              <h2 className="font-serif text-xl font-medium text-brand-deep">
                {t('eventsPage.explanation')}
              </h2>
              <p className="mt-2 font-sans text-base leading-relaxed text-ink-muted">
                {explanation || t('common.informationComingSoon')}
              </p>
            </section>

            <section>
              <h2 className="font-serif text-xl font-medium text-brand-deep">
                {t('eventsPage.visitorInstructions')}
              </h2>
              <p className="mt-2 font-sans text-base leading-relaxed text-ink-muted">
                {instructions}
              </p>
            </section>
          </div>

          {showOfficialDate && safeSource && (
            <div className="mt-8">
              <a
                href={safeSource}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-brand-deep px-5 py-2.5 font-sans text-sm font-medium text-white hover:bg-brand"
              >
                <span>{t('eventsPage.officialSource')}</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </article>
      </Container>
    </div>
  );
}
