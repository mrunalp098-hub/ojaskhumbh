import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsDirectionsUrl,
  calculateHaversineKm,
  clusterMarkers,
  formatDistanceKm,
  hasCoordinates,
  isValidCoordinatePair,
  sortByDistanceFrom,
} from './geo';
import {
  formatTelHref,
  getLocalizedText,
  isSafeExternalUrl,
  resolveDestinationImage,
  toDateValue,
} from './localize';
import { SEED_SAMPLE_FACILITIES } from '../lib/seedData';
import { FacilityCategory } from '../types/database';

test('coordinate validation rejects null, NaN, and out-of-range coordinates', () => {
  assert.equal(isValidCoordinatePair(19.9975, 73.7898), true);
  assert.equal(isValidCoordinatePair(null, 73.7898), false);
  assert.equal(isValidCoordinatePair(19.9975, undefined), false);
  assert.equal(isValidCoordinatePair(95, 73.7898), false);
  assert.equal(isValidCoordinatePair(19.9975, 190), false);
  assert.equal(isValidCoordinatePair(NaN, 73.7898), false);
  assert.equal(hasCoordinates({ latitude: null, longitude: null }), false);
  assert.equal(hasCoordinates({ latitude: 20, longitude: 73.5 }), true);
});

test('Haversine distance and sorting order places by proximity accurately', () => {
  const zero = calculateHaversineKm(20.0, 73.78, 20.0, 73.78);
  assert.equal(zero, 0);

  // Approx distance between Nashik city center and Trimbakeshwar (~26-30 km)
  const km = calculateHaversineKm(19.9975, 73.7898, 19.9322, 73.5307);
  assert.ok(km > 24 && km < 32, `Expected ~28 km, got ${km}`);

  const places = [
    { id: 'missing', latitude: null, longitude: null },
    { id: 'far', latitude: 19.93, longitude: 73.53 },
    { id: 'near', latitude: 20.0, longitude: 73.79 },
  ];
  const sorted = sortByDistanceFrom(places, 20.0, 73.785);
  assert.deepEqual(sorted.map((s) => s.item.id), ['near', 'far']);

  const within5km = sortByDistanceFrom(places, 20.0, 73.785, 5);
  assert.deepEqual(within5km.map((s) => s.item.id), ['near']);

  assert.ok(formatDistanceKm(0.45, 'en').includes('m'));
  assert.ok(formatDistanceKm(3.2, 'en').includes('km'));
});

test('Google Maps directions URL uses valid coordinates only and supports travel modes', () => {
  assert.equal(
    buildGoogleMapsDirectionsUrl({ destinationLat: null, destinationLng: null }),
    null,
  );
  const url = buildGoogleMapsDirectionsUrl({
    destinationLat: 19.9322,
    destinationLng: 73.5307,
    originLat: 19.9975,
    originLng: 73.7898,
    travelMode: 'walking',
  });
  assert.ok(url && url.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(url.includes('destination=19.9322%2C73.5307'));
  assert.ok(url.includes('origin=19.9975%2C73.7898'));
  assert.ok(url.includes('travelmode=walking'));
});

test('marker clustering groups nearby markers when count exceeds threshold', () => {
  const many = Array.from({ length: 24 }, (_, idx) => ({
    id: `m-${idx}`,
    latitude: 20.0 + idx * 0.0005,
    longitude: 73.78 + idx * 0.0005,
  }));
  const clustered = clusterMarkers(many, 10.5, 20);
  assert.ok(clustered.length < many.length);
  assert.ok(clustered.some((node) => node.isCluster));

  const zoomedIn = clusterMarkers(many, 16, 20);
  assert.equal(zoomedIn.length, many.length);
  assert.ok(zoomedIn.every((node) => !node.isCluster));
});

test('localization and safe URL helpers enforce English fallback and https-only links', () => {
  assert.equal(getLocalizedText({ en: 'English', fr: 'Français' }, 'fr'), 'Français');
  assert.equal(getLocalizedText({ en: 'English', fr: 'Français' }, 'de'), 'English');
  assert.equal(getLocalizedText({}, 'de', 'Fallback'), 'Fallback');
  assert.equal(getLocalizedText(null, 'en', 'Empty'), 'Empty');

  assert.equal(isSafeExternalUrl('https://example.org/official'), true);
  assert.equal(isSafeExternalUrl('http://example.org/insecure'), false);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,evil'), false);

  assert.equal(formatTelHref('+91 (253) 555-0100'), 'tel:+912535550100');
  assert.equal(formatTelHref('invalid'), null);

  assert.equal(resolveDestinationImage('/src/assets/images/hero_godavari_dawn_1797678615641.jpg'), '/src/assets/images/hero_godavari_dawn_1797678615641.jpg');
  assert.equal(resolveDestinationImage('javascript:alert(1)'), null);
  assert.ok(toDateValue('2027-07-15T00:00:00Z') instanceof Date);
  assert.equal(toDateValue('not-a-date'), null);
});

test('sample seeded facilities are clearly flagged unverified with no fake phones or coordinates', () => {
  assert.ok(SEED_SAMPLE_FACILITIES.length >= 3 && SEED_SAMPLE_FACILITIES.length <= 5);
  const validCategories = new Set(Object.values(FacilityCategory));
  for (const facility of SEED_SAMPLE_FACILITIES) {
    assert.ok(validCategories.has(facility.category));
    assert.equal(facility.isVerified, false);
    assert.equal(facility.phone, null);
    assert.equal(facility.latitude, null);
    assert.equal(facility.longitude, null);
    assert.equal(facility.sourceUrl, null);
    assert.ok(facility.name.en.toLowerCase().includes('sample'));
  }
});
