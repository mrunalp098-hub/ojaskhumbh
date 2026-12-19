import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Compass, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Destination } from '../types/database';
import { getPublishedDestinations } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { getLocalizedText, resolveDestinationImage } from '../utils/localize';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { VerificationBadge } from '../components/VerificationBadge';

export function DiscoverPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const items = await getPublishedDestinations();
      setDestinations(items);
    } catch {
      setError(true);
      setDestinations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <Reveal>
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              as="h1"
              eyebrow={t('discoverPage.eyebrow')}
              title={t('discoverPage.title')}
              subtitle={t('discoverPage.subtitle')}
            />
            <div className="flex flex-wrap gap-3">
              <Button to="/map" variant="primary" size="md">
                <MapPin aria-hidden="true" className="h-4 w-4" />
                <span>{t('discoverPage.openMap')}</span>
              </Button>
              <Button to="/events" variant="secondary" size="md">
                <Calendar aria-hidden="true" className="h-4 w-4" />
                <span>{t('discoverPage.viewCalendar')}</span>
              </Button>
            </div>
          </div>
        </Reveal>

        <div className="mt-14 border-t border-hairline pt-12">
          {loading ? (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-2xl border border-hairline bg-white"
                >
                  <div className="aspect-[4/3] animate-pulse bg-ivory" />
                  <div className="space-y-3 p-6">
                    <div className="h-4 w-24 animate-pulse rounded bg-ivory" />
                    <div className="h-6 w-2/3 animate-pulse rounded bg-ivory" />
                    <div className="h-4 w-full animate-pulse rounded bg-ivory" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-hairline bg-white px-6 py-14 text-center">
              <p className="font-sans text-sm text-ink-muted">{t('discoverPage.errorBody')}</p>
              <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-5">
                {t('common.retry')}
              </Button>
            </div>
          ) : destinations.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-hairline bg-white/80 px-6 py-16 text-center">
              <Compass aria-hidden="true" className="h-8 w-8 text-ink-subtle" />
              <h2 className="mt-4 font-serif text-2xl font-medium text-brand-deep">
                {t('discoverPage.emptyTitle')}
              </h2>
              <p className="mt-2 max-w-md font-sans text-sm leading-relaxed text-ink-muted">
                {t('discoverPage.emptyBody')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {destinations.map((dest) => {
                const name = getLocalizedText(dest.name, language, dest.slug);
                const description = getLocalizedText(dest.description, language, '');
                const imageUrl = resolveDestinationImage(dest.imageUrl);

                return (
                  <Link
                    key={dest.slug}
                    to={`/discover/${dest.slug}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-white transition-all duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-deep/5">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Compass aria-hidden="true" className="h-10 w-10 text-ink-subtle/50" />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {dest.category && (
                          <span className="font-sans text-xs font-medium tracking-[0.12em] text-saffron uppercase">
                            {dest.category}
                          </span>
                        )}
                        <VerificationBadge
                          isVerified={Boolean(dest.isVerified)}
                          sourceUrl={dest.sourceUrl}
                        />
                      </div>

                      <h2 className="mt-3 font-serif text-2xl font-medium text-brand-deep group-hover:text-brand">
                        {name}
                      </h2>

                      {description && (
                        <p className="mt-2.5 flex-1 font-sans text-sm leading-[1.7] text-ink-muted line-clamp-3">
                          {description}
                        </p>
                      )}

                      <div className="mt-5 flex items-center gap-2 font-sans text-xs font-semibold tracking-wider text-brand-deep uppercase group-hover:text-saffron">
                        <span>{t('discoverPage.exploreDestination')}</span>
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}
