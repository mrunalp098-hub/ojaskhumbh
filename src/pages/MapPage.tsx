import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Car,
  Crosshair,
  ExternalLink,
  Footprints,
  List,
  Loader2,
  Map as MapIcon,
  Navigation,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FacilityCategory, type Destination, type Facility } from '../types/database';
import { getPublishedDestinations, getPublishedFacilities } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import {
  buildGoogleMapsDirectionsUrl,
  calculateHaversineKm,
  formatDistanceKm,
  hasCoordinates,
  type CoordinatePair,
  type TravelMode,
} from '../utils/geo';
import { formatTelHref, getLocalizedText } from '../utils/localize';
import { Button } from '../components/Button';
import {
  ALL_FACILITY_CATEGORIES,
  CATEGORY_META,
  CategoryIcon,
  type MapMarkerCategory,
} from '../components/CategoryIcon';
import { Container } from '../components/Container';
import { MapView, type MapPlaceItem } from '../components/MapView';
import { SectionHeading } from '../components/SectionHeading';
import { VerificationBadge } from '../components/VerificationBadge';

const RADIUS_OPTIONS = [1, 5, 10, 25] as const;

export function MapPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [searchParams] = useSearchParams();

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Set<MapMarkerCategory>>(() => {
    const initial = searchParams.get('category');
    if (initial && (initial === 'destination' || Object.values(FacilityCategory).includes(initial as FacilityCategory))) {
      return new Set<MapMarkerCategory>([initial as MapMarkerCategory]);
    }
    return new Set<MapMarkerCategory>();
  });

  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');
  const [selectedPlace, setSelectedPlace] = useState<MapPlaceItem | null>(null);

  const [userLocation, setUserLocation] = useState<CoordinatePair | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);

  const [routeTargetId, setRouteTargetId] = useState('');
  const [travelMode, setTravelMode] = useState<TravelMode>('driving');

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [dests, facs] = await Promise.all([
        getPublishedDestinations(),
        getPublishedFacilities(),
      ]);
      setDestinations(dests);
      setFacilities(facs);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const allPlaces = useMemo<MapPlaceItem[]>(() => {
    const destItems: MapPlaceItem[] = destinations.map((dest) => ({
      id: `dest-${dest.slug}`,
      category: 'destination',
      name: getLocalizedText(dest.name, language, dest.slug),
      description: getLocalizedText(dest.description, language, ''),
      address: dest.address ?? null,
      phone: null,
      latitude: dest.latitude ?? null,
      longitude: dest.longitude ?? null,
      isVerified: Boolean(dest.isVerified),
      sourceUrl: dest.sourceUrl ?? null,
      detailPath: `/discover/${dest.slug}`,
    }));

    const facItems: MapPlaceItem[] = facilities.map((fac) => ({
      id: `fac-${fac.id}`,
      category: fac.category,
      name: getLocalizedText(fac.name, language, fac.id),
      description: getLocalizedText(fac.description, language, ''),
      address: fac.address ?? null,
      phone: fac.phone ?? null,
      latitude: fac.latitude ?? null,
      longitude: fac.longitude ?? null,
      isVerified: Boolean(fac.isVerified),
      sourceUrl: fac.sourceUrl ?? null,
      detailPath: null,
    }));

    return [...destItems, ...facItems];
  }, [destinations, facilities, language]);

  const filteredPlaces = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return allPlaces
      .filter((place) => {
        if (selectedCategories.size > 0 && !selectedCategories.has(place.category)) {
          return false;
        }
        if (needle) {
          const hay = `${place.name} ${place.description} ${place.address ?? ''}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        if (userLocation && radiusKm !== null) {
          if (!hasCoordinates(place)) return false;
          const dist = calculateHaversineKm(
            userLocation.latitude,
            userLocation.longitude,
            place.latitude,
            place.longitude,
          );
          if (dist > radiusKm) return false;
        }
        return true;
      })
      .map((place) => ({
        place,
        distanceKm:
          userLocation && hasCoordinates(place)
            ? calculateHaversineKm(
                userLocation.latitude,
                userLocation.longitude,
                place.latitude,
                place.longitude,
              )
            : null,
      }))
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        return a.place.name.localeCompare(b.place.name);
      });
  }, [allPlaces, searchQuery, selectedCategories, userLocation, radiusKm]);

  const mappedOnly = useMemo(
    () => filteredPlaces.filter((entry) => hasCoordinates(entry.place)).map((e) => e.place),
    [filteredPlaces],
  );

  const routeOptions = useMemo(
    () => allPlaces.filter((place) => hasCoordinates(place)),
    [allPlaces],
  );

  const activeRoutePlace = routeOptions.find((item) => item.id === routeTargetId) ?? null;
  const routeDirectionsUrl = activeRoutePlace
    ? buildGoogleMapsDirectionsUrl({
        destinationLat: activeRoutePlace.latitude,
        destinationLng: activeRoutePlace.longitude,
        originLat: userLocation?.latitude,
        originLng: userLocation?.longitude,
        travelMode,
      })
    : null;

  const toggleCategory = (category: MapMarkerCategory) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const handleUseMyLocation = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(t('map.locationUnsupported'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setLocationError(t('map.locationDenied'));
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const allCategoryChips: readonly MapMarkerCategory[] = ['destination', ...ALL_FACILITY_CATEGORIES];

  const renderPlaceList = () => {
    if (loading) {
      return (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-24 animate-pulse rounded-xl border border-hairline bg-ivory" />
          ))}
        </div>
      );
    }
    if (error) {
      return (
        <div className="rounded-xl border border-hairline bg-ivory p-6 text-center">
          <p className="font-sans text-sm text-ink-muted">{t('map.errorBody')}</p>
          <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-4">
            {t('common.retry')}
          </Button>
        </div>
      );
    }
    if (filteredPlaces.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-hairline bg-ivory/70 p-6 text-center">
          <p className="font-sans text-sm font-medium text-brand-deep">{t('map.emptyTitle')}</p>
          <p className="mt-1 font-sans text-xs text-ink-muted">{t('map.emptyBody')}</p>
          {(searchQuery || selectedCategories.size > 0 || radiusKm !== null) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategories(new Set());
                setRadiusKm(null);
              }}
              className="mt-3 font-sans text-xs font-semibold text-saffron underline underline-offset-2"
            >
              {t('common.clearFilters')}
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {filteredPlaces.map(({ place, distanceKm }) => {
          const meta = CATEGORY_META[place.category] ?? CATEGORY_META.information_centre;
          const telHref = formatTelHref(place.phone);
          const directionsUrl = buildGoogleMapsDirectionsUrl({
            destinationLat: place.latitude,
            destinationLng: place.longitude,
            originLat: userLocation?.latitude,
            originLng: userLocation?.longitude,
            travelMode,
          });
          const isSelected = selectedPlace?.id === place.id;

          return (
            <article
              key={place.id}
              onClick={() => setSelectedPlace(place)}
              className={`cursor-pointer rounded-xl border bg-white p-4 transition-colors ${
                isSelected ? 'border-saffron ring-1 ring-saffron/30' : 'border-hairline hover:border-gold'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.bgClass} ${meta.textClass}`}
                  >
                    <CategoryIcon category={place.category} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words font-sans text-sm font-semibold text-brand-deep">
                      {place.name}
                    </h3>
                    <p className="font-sans text-xs text-ink-subtle">
                      {t(`categories.${place.category}`)}
                      {distanceKm !== null && ` · ${formatDistanceKm(distanceKm, language)}`}
                    </p>
                  </div>
                </div>
                <VerificationBadge isVerified={place.isVerified} sourceUrl={place.sourceUrl} />
              </div>

              {place.description && (
                <p className="mt-2 font-sans text-xs leading-relaxed text-ink-muted line-clamp-2">
                  {place.description}
                </p>
              )}

              {place.address && (
                <p className="mt-1.5 font-sans text-xs text-ink-subtle">{place.address}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {place.phone && telHref && (
                  <a
                    href={telHref}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-ivory px-2.5 py-1 font-sans text-xs font-medium text-brand-deep hover:border-gold"
                  >
                    <Phone aria-hidden="true" className="h-3 w-3" />
                    <span>{place.phone}</span>
                  </a>
                )}
                {directionsUrl ? (
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-deep px-3 py-1 font-sans text-xs font-medium text-white hover:bg-brand"
                  >
                    <Navigation aria-hidden="true" className="h-3 w-3" />
                    <span>{t('common.getDirections')}</span>
                  </a>
                ) : (
                  <span className="font-sans text-[11px] text-ink-subtle">
                    {t('map.noCoordsNote')}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bg-ivory pt-24 pb-16 sm:pt-32 sm:pb-24">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow={t('map.eyebrow')}
          title={t('map.title')}
          subtitle={t('map.subtitle')}
        />

        {/* Crowd disclaimer banner */}
        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-xl border border-gold/40 bg-white px-4 py-3 text-sm text-brand-deep"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-saffron" />
          <p className="font-sans text-xs sm:text-sm leading-relaxed">{t('map.crowdBanner')}</p>
        </div>

        {/* Search + Location + Mobile View Toggle */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-subtle"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('map.searchPlaceholder')}
              aria-label={t('map.searchPlaceholder')}
              className="w-full rounded-full border border-hairline bg-white py-2.5 pr-9 pl-10 font-sans text-sm text-brand-deep placeholder:text-ink-subtle focus:border-saffron focus:outline-none focus:ring-2 focus:ring-saffron/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t('common.clearFilters')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-subtle hover:text-brand-deep"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-4 py-2 font-sans text-xs font-semibold text-brand-deep transition-colors hover:border-gold disabled:opacity-60"
            >
              {locating ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crosshair aria-hidden="true" className="h-3.5 w-3.5 text-saffron" />
              )}
              <span>{locating ? t('map.locating') : t('map.useMyLocation')}</span>
            </button>

            <div className="inline-flex rounded-full border border-hairline bg-white p-0.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileView('map')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-sans text-xs font-medium ${
                  mobileView === 'map' ? 'bg-brand-deep text-white' : 'text-ink-muted'
                }`}
              >
                <MapIcon aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{t('map.viewMap')}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-sans text-xs font-medium ${
                  mobileView === 'list' ? 'bg-brand-deep text-white' : 'text-ink-muted'
                }`}
              >
                <List aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{t('map.viewList')}</span>
              </button>
            </div>
          </div>
        </div>

        {locationError && (
          <p role="alert" className="mt-2 font-sans text-xs text-red-700">
            {locationError}
          </p>
        )}

        {/* Radius Filter (visible after user shares location) */}
        {userLocation && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="font-sans text-xs font-semibold text-brand-deep">
              {t('map.nearbyTitle')} · {t('map.radiusLabel')}:
            </span>
            <button
              type="button"
              onClick={() => setRadiusKm(null)}
              className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition-colors ${
                radiusKm === null
                  ? 'bg-brand-deep text-white'
                  : 'border border-hairline bg-white text-ink-muted hover:border-gold'
              }`}
            >
              {t('map.radiusAll')}
            </button>
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition-colors ${
                  radiusKm === km
                    ? 'bg-brand-deep text-white'
                    : 'border border-hairline bg-white text-ink-muted hover:border-gold'
                }`}
              >
                {t('map.radiusKm', { km })}
              </button>
            ))}
          </div>
        )}

        {/* Multi-select category filter chips — horizontally scrollable on narrow viewports */}
        <div
          role="group"
          aria-label={t('map.filtersLabel')}
          className="mt-4 flex gap-2 overflow-x-auto pb-2 lg:flex-wrap lg:overflow-visible"
        >
          {allCategoryChips.map((category) => {
            const active = selectedCategories.has(category);
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(category)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-brand-deep bg-brand-deep text-white'
                    : 'border-hairline bg-white text-brand-deep hover:border-gold'
                }`}
              >
                <CategoryIcon category={category} className="h-3.5 w-3.5" />
                <span>{t(`categories.${category}`)}</span>
              </button>
            );
          })}
          {selectedCategories.size > 0 && (
            <button
              type="button"
              onClick={() => setSelectedCategories(new Set())}
              className="shrink-0 rounded-full px-3 py-1.5 font-sans text-xs font-semibold text-saffron underline underline-offset-2"
            >
              {t('common.clearFilters')}
            </button>
          )}
        </div>

        {/* Route Planning Strip */}
        <div className="mt-4 rounded-2xl border border-hairline bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <span className="shrink-0 font-sans text-xs font-semibold tracking-wider text-brand-deep uppercase">
              {t('map.routeTitle')}
            </span>
            <select
              value={routeTargetId}
              onChange={(e) => setRouteTargetId(e.target.value)}
              aria-label={t('map.routePlaceholder')}
              className="flex-1 rounded-full border border-hairline bg-ivory px-4 py-2 font-sans text-xs sm:text-sm text-brand-deep focus:border-saffron focus:outline-none"
            >
              <option value="">{t('map.routePlaceholder')}</option>
              {routeOptions.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTravelMode('driving')}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 font-sans text-xs font-medium ${
                  travelMode === 'driving'
                    ? 'border-brand-deep bg-brand-deep text-white'
                    : 'border-hairline bg-white text-ink-muted'
                }`}
              >
                <Car aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{t('map.driving')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTravelMode('walking')}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 font-sans text-xs font-medium ${
                  travelMode === 'walking'
                    ? 'border-brand-deep bg-brand-deep text-white'
                    : 'border-hairline bg-white text-ink-muted'
                }`}
              >
                <Footprints aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{t('map.walking')}</span>
              </button>
              {routeDirectionsUrl ? (
                <a
                  href={routeDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-saffron px-4 py-1.5 font-sans text-xs font-semibold text-white hover:bg-saffron/90"
                >
                  <Navigation aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{t('map.openDirections')}</span>
                  <ExternalLink aria-hidden="true" className="h-3 w-3" />
                </a>
              ) : (
                <span className="basis-full font-sans text-xs text-ink-subtle md:basis-auto">
                  {t('map.routeNoCoords')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Main Split Layout: Desktop Sidebar + Map | Mobile Toggle */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside
            className={`lg:col-span-4 lg:block lg:max-h-[620px] lg:overflow-y-auto lg:pr-1 ${
              mobileView === 'list' ? 'block' : 'hidden'
            }`}
          >
            {renderPlaceList()}
          </aside>

          <div
            className={`lg:col-span-8 lg:block ${
              mobileView === 'map' ? 'block' : 'hidden'
            }`}
          >
            <MapView
              places={mappedOnly}
              selectedId={selectedPlace?.id ?? null}
              onSelectPlace={setSelectedPlace}
              userLocation={userLocation}
              travelMode={travelMode}
              className="h-[480px] sm:h-[580px] lg:h-[620px]"
            />
          </div>
        </div>
      </Container>
    </div>
  );
}
