import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, ExternalLink, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EventRecord } from '../types/database';
import { getPublishedEvents } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { formatDate } from '../i18n/formatters';
import { getLocalizedText, isSafeExternalUrl, toDateValue } from '../utils/localize';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import { VerificationBadge } from '../components/VerificationBadge';

export function EventsPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const items = await getPublishedEvents();
      setEvents(items);
    } catch {
      setError(true);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasOfficialEvents = events.some((ev) => ev.isOfficial && isSafeExternalUrl(ev.sourceUrl));

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        <SectionHeading
          as="h1"
          eyebrow={t('eventsPage.eyebrow')}
          title={t('eventsPage.title')}
          subtitle={t('eventsPage.subtitle')}
        />

        <div className="mt-12 border-t border-hairline pt-10">
          {loading ? (
            <div className="space-y-6">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-36 animate-pulse rounded-2xl border border-hairline bg-white" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-hairline bg-white px-6 py-14 text-center">
              <p className="font-sans text-sm text-ink-muted">{t('eventsPage.errorBody')}</p>
              <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-5">
                {t('common.retry')}
              </Button>
            </div>
          ) : events.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-hairline bg-white/85 px-6 py-16 text-center">
              <Calendar aria-hidden="true" className="h-8 w-8 text-saffron" />
              <p className="mt-4 max-w-md font-serif text-xl font-medium text-brand-deep">
                {t('eventsPage.officialPlaceholder')}
              </p>
            </div>
          ) : (
            <>
              {!hasOfficialEvents && (
                <div
                  role="note"
                  className="mb-8 flex items-center gap-3 rounded-xl border border-gold/40 bg-white px-4 py-3 text-sm text-brand-deep"
                >
                  <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-saffron" />
                  <p className="font-sans text-sm">{t('eventsPage.officialPlaceholder')}</p>
                </div>
              )}

              <ol className="relative space-y-8 border-l border-gold/50 pl-6 sm:pl-8">
                {events.map((ev) => {
                  const title = getLocalizedText(ev.title, language, ev.slug);
                  const description = getLocalizedText(ev.description, language, '');
                  const safeSource = isSafeExternalUrl(ev.sourceUrl) ? ev.sourceUrl : null;
                  const showOfficialDate = ev.isOfficial && safeSource !== null;
                  const startDate = showOfficialDate ? toDateValue(ev.startDate) : null;

                  return (
                    <li key={ev.slug} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute top-6 -left-[31px] h-3.5 w-3.5 rounded-full border-2 border-ivory bg-saffron sm:-left-[39px]"
                      />
                      <article className="rounded-2xl border border-hairline bg-white p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-sans text-xs font-semibold tracking-wider text-saffron uppercase">
                            {startDate
                              ? formatDate(startDate, language)
                              : t('eventsPage.datePending')}
                          </span>
                          <VerificationBadge
                            isVerified={Boolean(ev.isVerified || showOfficialDate)}
                            sourceUrl={ev.sourceUrl}
                          />
                        </div>

                        <h2 className="mt-3 font-serif text-2xl font-medium text-brand-deep">
                          {title}
                        </h2>

                        {ev.location && (
                          <p className="mt-1.5 inline-flex items-center gap-1.5 font-sans text-xs text-ink-subtle">
                            <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>{ev.location}</span>
                          </p>
                        )}

                        {description && (
                          <p className="mt-3 font-sans text-sm leading-relaxed text-ink-muted">
                            {description}
                          </p>
                        )}

                        <div className="mt-5 flex flex-wrap items-center gap-4">
                          <Link
                            to={`/events/${ev.slug}`}
                            className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold tracking-wider text-brand-deep uppercase hover:text-saffron"
                          >
                            <span>{t('eventsPage.exploreEvent')}</span>
                            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                          </Link>
                          {showOfficialDate && safeSource && (
                            <a
                              href={safeSource}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-sans text-xs text-ink-subtle underline underline-offset-2 hover:text-saffron"
                            >
                              <span>{t('eventsPage.officialSource')}</span>
                              <ExternalLink aria-hidden="true" className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      </Container>
    </div>
  );
}
