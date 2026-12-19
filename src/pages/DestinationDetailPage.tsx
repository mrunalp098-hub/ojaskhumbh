import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Backpack,
  Clock,
  Compass,
  ExternalLink,
  Navigation,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Destination, Facility } from '../types/database';
import { getPublishedDestinationBySlug, getPublishedFacilities } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceKm,
  hasCoordinates,
  sortByDistanceFrom,
} from '../utils/geo';
import {
  formatTelHref,
  getLocalizedText,
  resolveDestinationImage,
} from '../utils/localize';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { Container } from '../components/Container';
import { MapView, type MapPlaceItem } from '../components/MapView';
import { VerificationBadge } from '../components/VerificationBadge';

export function DestinationDetailPage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [destination, setDestination] = useState<Destination | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [dest, fac] = await Promise.all([
        getPublishedDestinationBySlug(slug),
        getPublishedFacilities(),
      ]);
      setDestination(dest);
      setFacilities(fac);
    } catch {
      setError(true);
      setDestination(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const mapPlaces = useMemo<MapPlaceItem[]>(() => {
    if (!destination || !hasCoordinates(destination)) return [];
    return [
      {
        id: destination.slug,
        category: 'destination',
        name: getLocalizedText(destination.name, language, destination.slug),
        description: getLocalizedText(destination.description, language, ''),
        address: destination.address ?? null,
        latitude: destination.latitude,
        longitude: destination.longitude,
        isVerified: Boolean(destination.isVerified),
        sourceUrl: destination.sourceUrl ?? null,
      },
    ];
  }, [destination, language]);

  const nearbyFacilities = useMemo(() => {
    if (destination && hasCoordinates(destination)) {
      const withDist = sortByDistanceFrom(facilities, destination.latitude, destination.longitude);
      return { sorted: true as const, items: withDist.slice(0, 6) };
    }
    return {
      sorted: false as const,
      items: facilities.slice(0, 6).map((item) => ({ item, distanceKm: null as number | null })),
    };
  }, [destination, facilities]);

  if (loading) {
    return (
      <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
        <Container size="narrow">
          <div className="h-5 w-32 animate-pulse rounded bg-white" />
          <div className="mt-6 aspect-[16/9] animate-pulse rounded-2xl bg-white" />
          <div className="mt-8 h-10 w-2/3 animate-pulse rounded bg-white" />
          <div className="mt-4 h-20 w-full animate-pulse rounded bg-white" />
        </Container>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
        <Container size="narrow">
          <div className="rounded-2xl border border-hairline bg-white px-6 py-16 text-center">
            <p className="font-sans text-sm text-ink-muted">{t('discoverPage.errorBody')}</p>
            <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-5">
              {t('common.retry')}
            </Button>
          </div>
        </Container>
      </div>
    );
  }

  if (!destination) {
    return (
      <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
        <Container size="narrow">
          <div className="rounded-2xl border border-hairline bg-white px-6 py-16 text-center">
            <Compass aria-hidden="true" className="mx-auto h-8 w-8 text-ink-subtle" />
            <h1 className="mt-4 font-serif text-3xl font-medium text-brand-deep">
              {t('discoverPage.notFoundTitle')}
            </h1>
            <p className="mt-2 font-sans text-sm text-ink-muted">
              {t('discoverPage.notFoundBody')}
            </p>
            <Button to="/discover" variant="primary" size="md" className="mt-6">
              {t('discoverPage.backToDiscover')}
            </Button>
          </div>
        </Container>
      </div>
    );
  }

  const name = getLocalizedText(destination.name, language, destination.slug);
  const description = getLocalizedText(destination.description, language, '');
  const imageUrl = resolveDestinationImage(destination.imageUrl);
  const etiquette = getLocalizedText(
    destination.etiquette,
    language,
    t('common.informationComingSoon'),
  );
  const whatToCarry = getLocalizedText(
    destination.whatToCarry,
    language,
    t('common.informationComingSoon'),
  );
  const bestTime = getLocalizedText(
    destination.bestTime,
    language,
    t('common.informationComingSoon'),
  );
  const directionsUrl = buildGoogleMapsDirectionsUrl({
    destinationLat: destination.latitude,
    destinationLng: destination.longitude,
  });

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 font-sans text-sm font-medium text-brand-deep hover:text-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{t('discoverPage.backToDiscover')}</span>
        </Link>

        <div className="mt-6 overflow-hidden rounded-3xl border border-hairline bg-white">
          <div className="relative aspect-[16/9] w-full max-h-[460px] overflow-hidden bg-brand-deep/10">
            {imageUrl ? (
              <img src={imageUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Compass aria-hidden="true" className="h-12 w-12 text-ink-subtle/40" />
              </div>
            )}
          </div>

          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-3">
              {destination.category && (
                <span className="font-sans text-xs font-medium tracking-[0.14em] text-saffron uppercase">
                  {destination.category}
                </span>
              )}
              <VerificationBadge
                isVerified={Boolean(destination.isVerified)}
                sourceUrl={destination.sourceUrl}
              />
            </div>

            <h1 className="mt-4 font-serif text-[clamp(2rem,4vw,3.2rem)] font-medium leading-[1.12] text-brand-deep">
              {name}
            </h1>

            {description && (
              <p className="mt-5 max-w-3xl font-sans text-base sm:text-lg leading-[1.78] text-ink-muted">
                {description}
              </p>
            )}

            {destination.address && (
              <p className="mt-4 font-sans text-sm text-ink-subtle">{destination.address}</p>
            )}
          </div>
        </div>

        {/* Visitor Information */}
        <section className="mt-12">
          <h2 className="font-serif text-2xl font-medium text-brand-deep">
            {t('discoverPage.visitorInfoTitle')}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-hairline bg-white p-6">
              <div className="flex items-center gap-2.5 text-saffron">
                <Sparkles aria-hidden="true" className="h-5 w-5" />
                <h3 className="font-serif text-lg font-medium text-brand-deep">
                  {t('discoverPage.etiquetteTitle')}
                </h3>
              </div>
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink-muted">{etiquette}</p>
            </div>
            <div className="rounded-2xl border border-hairline bg-white p-6">
              <div className="flex items-center gap-2.5 text-saffron">
                <Backpack aria-hidden="true" className="h-5 w-5" />
                <h3 className="font-serif text-lg font-medium text-brand-deep">
                  {t('discoverPage.whatToCarryTitle')}
                </h3>
              </div>
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink-muted">{whatToCarry}</p>
            </div>
            <div className="rounded-2xl border border-hairline bg-white p-6">
              <div className="flex items-center gap-2.5 text-saffron">
                <Clock aria-hidden="true" className="h-5 w-5" />
                <h3 className="font-serif text-lg font-medium text-brand-deep">
                  {t('discoverPage.bestTimeTitle')}
                </h3>
              </div>
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink-muted">{bestTime}</p>
            </div>
          </div>
        </section>

        {/* Embedded Map & Directions */}
        <section className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-hairline bg-white p-6">
            <h2 className="font-serif text-2xl font-medium text-brand-deep">
              {t('discoverPage.locationTitle')}
            </h2>
            <div className="mt-4 flex-1">
              <MapView
                places={mapPlaces}
                compact={true}
                initialCenter={
                  hasCoordinates(destination)
                    ? { latitude: destination.latitude, longitude: destination.longitude }
                    : undefined
                }
                className="min-h-[260px] h-full"
              />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {directionsUrl ? (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-brand-deep px-5 py-2.5 font-sans text-sm font-medium text-white transition-colors hover:bg-brand"
                >
                  <Navigation aria-hidden="true" className="h-4 w-4" />
                  <span>{t('common.getDirections')}</span>
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                </a>
              ) : (
                <p className="font-sans text-sm text-ink-subtle">
                  {t('discoverPage.coordinatesComingSoon')}
                </p>
              )}
              <Button to="/map" variant="secondary" size="sm">
                {t('discoverPage.openMap')}
              </Button>
            </div>
          </div>

          {/* Nearby Facilities */}
          <div className="rounded-2xl border border-hairline bg-white p-6">
            <h2 className="font-serif text-2xl font-medium text-brand-deep">
              {t('discoverPage.nearbyFacilitiesTitle')}
            </h2>
            {!nearbyFacilities.sorted && (
              <p className="mt-2 font-sans text-xs text-ink-subtle">
                {t('discoverPage.nearbyFacilitiesNote')}
              </p>
            )}

            {nearbyFacilities.items.length === 0 ? (
              <p className="mt-6 font-sans text-sm text-ink-muted">
                {t('discoverPage.noFacilities')}
              </p>
            ) : (
              <ul className="mt-5 divide-y divide-hairline">
                {nearbyFacilities.items.map(({ item, distanceKm }) => {
                  const telHref = formatTelHref(item.phone);
                  return (
                    <li key={item.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ivory text-brand-deep">
                            <CategoryIcon category={item.category} className="h-4 w-4" />
                          </span>
                          <div>
                            <h3 className="font-sans text-sm font-semibold text-brand-deep">
                              {getLocalizedText(item.name, language, item.id)}
                            </h3>
                            <p className="font-sans text-xs text-ink-subtle">
                              {t(`categories.${item.category}`)}
                              {distanceKm !== null &&
                                ` · ${t('discoverPage.distanceAway', {
                                  distance: formatDistanceKm(distanceKm, language),
                                })}`}
                            </p>
                          </div>
                        </div>
                        <VerificationBadge
                          isVerified={item.isVerified}
                          sourceUrl={item.sourceUrl}
                        />
                      </div>
                      {item.phone && telHref && (
                        <a
                          href={telHref}
                          className="inline-flex w-fit items-center gap-1.5 font-sans text-xs font-medium text-brand-deep hover:text-saffron"
                        >
                          <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{item.phone}</span>
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </Container>
    </div>
  );
}
