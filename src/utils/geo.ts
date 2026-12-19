import { formatNumber } from '../i18n/formatters';

export type TravelMode = 'driving' | 'walking';

export interface CoordinatePair {
  latitude: number;
  longitude: number;
}

export interface LocatedItem {
  latitude?: number | null;
  longitude?: number | null;
}

export interface WithDistance<T> {
  item: T;
  distanceKm: number;
}

/**
 * Default camera framing centered between Nashik and Trimbakeshwar.
 * Used purely for initial map viewport framing — never assigned as a place's coordinate.
 */
export const NASHIK_TRIMBAK_VIEWPORT = {
  latitude: 19.965,
  longitude: 73.665,
  zoom: 10.5,
} as const;

const EARTH_RADIUS_KM = 6371;

export function isValidCoordinatePair(
  latitude?: number | null,
  longitude?: number | null,
): latitude is number {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Returns true only when both latitude and longitude are finite numbers within valid bounds.
 */
export function hasCoordinates(item: LocatedItem): item is { latitude: number; longitude: number } {
  return isValidCoordinatePair(item.latitude, item.longitude);
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers between two geographic coordinates.
 */
export function calculateHaversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Filters items with valid coordinates, computes distance from origin, and sorts ascending.
 */
export function sortByDistanceFrom<T extends LocatedItem>(
  items: readonly T[],
  originLat: number,
  originLng: number,
  maxRadiusKm?: number | null,
): Array<WithDistance<T>> {
  if (!isValidCoordinatePair(originLat, originLng)) return [];
  const results: Array<WithDistance<T>> = [];

  for (const item of items) {
    if (!hasCoordinates(item)) continue;
    const distanceKm = calculateHaversineKm(originLat, originLng, item.latitude, item.longitude);
    if (typeof maxRadiusKm === 'number' && maxRadiusKm > 0 && distanceKm > maxRadiusKm) {
      continue;
    }
    results.push({ item, distanceKm });
  }

  results.sort((a, b) => a.distanceKm - b.distanceKm);
  return results;
}

/**
 * Builds an external Google Maps directions URL using verified coordinates only.
 * Returns null if destination coordinates are missing or invalid.
 */
export function buildGoogleMapsDirectionsUrl(options: {
  destinationLat?: number | null;
  destinationLng?: number | null;
  originLat?: number | null;
  originLng?: number | null;
  travelMode?: TravelMode;
}): string | null {
  const { destinationLat, destinationLng, originLat, originLng, travelMode = 'driving' } = options;
  if (!isValidCoordinatePair(destinationLat, destinationLng)) return null;

  const params = new URLSearchParams({
    api: '1',
    destination: `${destinationLat},${destinationLng}`,
    travelmode: travelMode,
  });

  if (isValidCoordinatePair(originLat, originLng)) {
    params.set('origin', `${originLat},${originLng}`);
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Formats distance cleanly using Intl.NumberFormat in the active locale.
 */
export function formatDistanceKm(distanceKm: number, language?: string): string {
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return `${formatNumber(meters, language, { maximumFractionDigits: 0 })} m`;
  }
  return `${formatNumber(distanceKm, language, { maximumFractionDigits: 1 })} km`;
}

export interface ClusterNode<T> {
  id: string;
  latitude: number;
  longitude: number;
  items: T[];
  isCluster: boolean;
}

/**
 * Lightweight grid-based marker clustering for performance when many markers exist on the map.
 */
export function clusterMarkers<T extends LocatedItem & { id: string }>(
  items: readonly T[],
  zoom: number,
  threshold = 20,
): Array<ClusterNode<T>> {
  const validItems = items.filter((item): item is T & { latitude: number; longitude: number } =>
    hasCoordinates(item),
  );

  if (validItems.length < threshold || zoom >= 14.5) {
    return validItems.map((item) => ({
      id: item.id,
      latitude: item.latitude,
      longitude: item.longitude,
      items: [item],
      isCluster: false,
    }));
  }

  const cellSize = 0.08 / Math.pow(2, Math.max(0, zoom - 10));
  const buckets = new Map<string, Array<T & { latitude: number; longitude: number }>>();

  for (const item of validItems) {
    const gx = Math.floor(item.longitude / cellSize);
    const gy = Math.floor(item.latitude / cellSize);
    const key = `${gx}:${gy}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  const clusters: Array<ClusterNode<T>> = [];
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.length === 1) {
      clusters.push({
        id: bucket[0].id,
        latitude: bucket[0].latitude,
        longitude: bucket[0].longitude,
        items: bucket,
        isCluster: false,
      });
      continue;
    }
    const avgLat = bucket.reduce((sum, item) => sum + item.latitude, 0) / bucket.length;
    const avgLng = bucket.reduce((sum, item) => sum + item.longitude, 0) / bucket.length;
    clusters.push({
      id: `cluster-${key}`,
      latitude: avgLat,
      longitude: avgLng,
      items: bucket,
      isCluster: true,
    });
  }
  return clusters;
}
