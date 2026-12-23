import { useMemo, useState } from 'react';
import Map, { Marker, NavigationControl, Popup } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Compass, ExternalLink, MapPin, Navigation, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CATEGORY_META, CategoryIcon, type MapMarkerCategory } from './CategoryIcon';
import { VerificationBadge } from './VerificationBadge';
import {
  NASHIK_TRIMBAK_VIEWPORT,
  buildGoogleMapsDirectionsUrl,
  clusterMarkers,
  hasCoordinates,
  type CoordinatePair,
  type TravelMode,
} from '../utils/geo';
import { formatTelHref } from '../utils/localize';

export interface MapPlaceItem {
  id: string;
  category: MapMarkerCategory;
  name: string;
  description: string;
  address?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isVerified: boolean;
  sourceUrl?: string | null;
  detailPath?: string | null;
}

export interface MapViewProps {
  places: readonly MapPlaceItem[];
  selectedId?: string | null;
  onSelectPlace?: (place: MapPlaceItem | null) => void;
  userLocation?: CoordinatePair | null;
  travelMode?: TravelMode;
  compact?: boolean;
  initialCenter?: CoordinatePair;
  initialZoom?: number;
  className?: string;
}

const PUBLIC_MAPBOX_TOKEN = (() => {
  const raw = (import.meta.env.VITE_MAPBOX_TOKEN ?? '').trim();
  // Accept only real public Mapbox tokens (pk.*); reject secret (sk.*) or placeholder values.
  if (!raw || !raw.startsWith('pk.') || raw.length < 20) return '';
  return raw;
})();

export function isMapConfigured(): boolean {
  return PUBLIC_MAPBOX_TOKEN.length > 0;
}

export function MapView({
  places,
  selectedId = null,
  onSelectPlace,
  userLocation = null,
  travelMode = 'driving',
  compact = false,
  initialCenter,
  initialZoom,
  className = '',
}: MapViewProps) {
  const { t } = useTranslation();
  const [viewState, setViewState] = useState({
    latitude: initialCenter?.latitude ?? NASHIK_TRIMBAK_VIEWPORT.latitude,
    longitude: initialCenter?.longitude ?? NASHIK_TRIMBAK_VIEWPORT.longitude,
    zoom: initialZoom ?? (compact ? 13 : NASHIK_TRIMBAK_VIEWPORT.zoom),
  });
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);

  const activeId = selectedId ?? internalSelectedId;
  const setActivePlace = (place: MapPlaceItem | null) => {
    setInternalSelectedId(place?.id ?? null);
    onSelectPlace?.(place);
  };

  const locatedPlaces = useMemo(
    () => places.filter((item) => hasCoordinates(item)),
    [places],
  );

  const clusters = useMemo(
    () => clusterMarkers(locatedPlaces, viewState.zoom, 20),
    [locatedPlaces, viewState.zoom],
  );

  const selectedPlace = useMemo(
    () => locatedPlaces.find((item) => item.id === activeId) ?? null,
    [locatedPlaces, activeId],
  );

  if (!PUBLIC_MAPBOX_TOKEN) {
    return (
      <div
        role="region"
        aria-label={t('map.notConfiguredTitle')}
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-hairline bg-white px-6 py-10 text-center ${
          compact ? 'min-h-[220px]' : 'h-auto min-h-[260px] py-12'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand-deep">
          <MapPin aria-hidden="true" className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-serif text-xl font-medium text-brand-deep">
          {t('map.notConfiguredTitle')}
        </h3>
        <p className="mt-2 max-w-md font-sans text-sm leading-relaxed text-ink-muted">
          {t('map.notConfiguredBody')}
        </p>
        {compact && initialCenter && (
          <a
            href={
              buildGoogleMapsDirectionsUrl({
                destinationLat: initialCenter.latitude,
                destinationLng: initialCenter.longitude,
                travelMode,
              }) ?? undefined
            }
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-hairline bg-ivory px-4 py-2 font-sans text-xs font-medium text-brand-deep transition-colors hover:border-gold hover:text-saffron"
          >
            <Navigation aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{t('common.getDirections')}</span>
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        )}
      </div>
    );
  }

  if (compact && locatedPlaces.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-hairline bg-white/90 px-6 py-10 text-center ${className}`}
      >
        <Compass aria-hidden="true" className="h-6 w-6 text-ink-subtle" />
        <p className="mt-3 font-sans text-sm text-ink-muted">{t('map.coordinatesComingSoon')}</p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-lg border border-hairline bg-ivory ${className}`}>
      <Map
        {...viewState}
        onMove={(evt) => setViewState(evt.viewState)}
        mapboxAccessToken={PUBLIC_MAPBOX_TOKEN}
        mapStyle="mapbox://styles/mapbox/light-v11"
        style={{ width: '100%', height: '100%' }}
        attributionControl={true}
      >
        <NavigationControl position="top-right" showCompass={!compact} />

        {userLocation && (
          <Marker latitude={userLocation.latitude} longitude={userLocation.longitude} anchor="center">
            <div
              title={t('map.yourLocation')}
              className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-saffron"
            >
              <span className="h-2 w-2 rounded-full bg-white" />
            </div>
          </Marker>
        )}

        {clusters.map((node) => {
          if (node.isCluster) {
            return (
              <Marker
                key={node.id}
                latitude={node.latitude}
                longitude={node.longitude}
                anchor="center"
              >
                <button
                  type="button"
                  onClick={() =>
                    setViewState((prev) => ({
                      ...prev,
                      latitude: node.latitude,
                      longitude: node.longitude,
                      zoom: Math.min(prev.zoom + 2, 16),
                    }))
                  }
                  aria-label={t('map.clusterLabel', { count: node.items.length })}
                  className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-brand-deep font-sans text-xs font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
                >
                  {node.items.length}
                </button>
              </Marker>
            );
          }

          const place = node.items[0];
          const meta = CATEGORY_META[place.category] ?? CATEGORY_META.information_centre;
          const isSelected = place.id === activeId;

          return (
            <Marker
              key={place.id}
              latitude={node.latitude}
              longitude={node.longitude}
              anchor="bottom"
            >
              <button
                type="button"
                onClick={() => setActivePlace(place)}
                aria-label={place.name}
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-white transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
                  isSelected ? 'scale-115 ring-2 ring-saffron' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: meta.pinColor }}
              >
                <CategoryIcon category={place.category} className="h-4 w-4" />
              </button>
            </Marker>
          );
        })}

        {selectedPlace && !compact && (
          <Popup
            latitude={selectedPlace.latitude as number}
            longitude={selectedPlace.longitude as number}
            anchor="top"
            closeOnClick={false}
            onClose={() => setActivePlace(null)}
            maxWidth="300px"
          >
            <div className="space-y-2 p-1 text-left">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-sans text-[11px] font-semibold tracking-wider text-saffron uppercase">
                  {t(`categories.${selectedPlace.category}`)}
                </span>
                <VerificationBadge
                  isVerified={selectedPlace.isVerified}
                  sourceUrl={selectedPlace.sourceUrl}
                />
              </div>
              <h4 className="font-serif text-base font-medium leading-snug text-brand-deep">
                {selectedPlace.name}
              </h4>
              {selectedPlace.description && (
                <p className="font-sans text-xs leading-relaxed text-ink-muted">
                  {selectedPlace.description}
                </p>
              )}
              {selectedPlace.address && (
                <p className="font-sans text-xs text-ink-subtle">{selectedPlace.address}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedPlace.phone && formatTelHref(selectedPlace.phone) && (
                  <a
                    href={formatTelHref(selectedPlace.phone) ?? undefined}
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-ivory px-2.5 py-1 font-sans text-xs font-medium text-brand-deep hover:border-gold"
                  >
                    <Phone aria-hidden="true" className="h-3 w-3" />
                    <span>{selectedPlace.phone}</span>
                  </a>
                )}
                <a
                  href={
                    buildGoogleMapsDirectionsUrl({
                      destinationLat: selectedPlace.latitude,
                      destinationLng: selectedPlace.longitude,
                      originLat: userLocation?.latitude,
                      originLng: userLocation?.longitude,
                      travelMode,
                    }) ?? undefined
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-brand-deep px-3 py-1 font-sans text-xs font-medium text-white hover:bg-brand"
                >
                  <Navigation aria-hidden="true" className="h-3 w-3" />
                  <span>{t('common.getDirections')}</span>
                </a>
              </div>
            </div>
          </Popup>
        )}
      </Map>
    </div>
  );
}
