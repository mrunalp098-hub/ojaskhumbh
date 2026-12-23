import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_VALID_ROUTES,
  DESTINATION_ITEMS,
  EXPERIENCE_ITEMS,
  FOOTER_COLUMNS,
  IMAGES,
  NAV_ITEMS,
  PLAN_STAGES,
  getBaseRoute,
  isRouteActive,
  resolveTranslationKey,
} from '../data/siteConfig';
import {
  LANGUAGES,
  LANGUAGE_CODES,
  collectTranslationKeys,
  filterLanguages,
  findMissingTranslationKeys,
  normalizeLanguageCode,
} from '../i18n/languages';
import { formatDate, formatNumber, formatTwoDigitIndex, formatYear } from '../i18n/formatters';

const EXPECTED_CODES = [
  'en',
  'fr',
  'de',
  'es',
  'it',
  'pt',
  'nl',
  'ru',
  'uk',
  'pl',
  'el',
  'sv',
  'no',
  'da',
  'fi',
  'cs',
  'ro',
  'hu',
  'tr',
  'hr',
  'sr',
  'bg',
];

function loadLocale(code: string): Record<string, unknown> {
  const filePath = path.resolve(process.cwd(), `src/locales/${code}/translation.json`);
  assert.ok(fs.existsSync(filePath), `Missing translation file for ${code}: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Record<string, unknown>;
}

const englishDict = loadLocale('en');

test('language registry contains exactly the 22 required languages with no hi/mr', () => {
  assert.equal(LANGUAGE_CODES.length, 22);
  assert.equal(LANGUAGES.length, 22);
  assert.deepEqual([...LANGUAGE_CODES], EXPECTED_CODES);
  assert.ok(!(LANGUAGE_CODES as readonly string[]).includes('hi'));
  assert.ok(!(LANGUAGE_CODES as readonly string[]).includes('mr'));

  const localeDirs = fs
    .readdirSync(path.resolve(process.cwd(), 'src/locales'))
    .filter((entry) => fs.statSync(path.resolve(process.cwd(), 'src/locales', entry)).isDirectory())
    .sort();
  assert.deepEqual(localeDirs, [...EXPECTED_CODES].sort());
});

test('all 22 locale files have zero missing or empty keys compared to English', () => {
  const enKeys = collectTranslationKeys(englishDict);
  assert.ok(enKeys.length > 100, `Expected full translation dictionary, got ${enKeys.length} keys`);

  for (const code of LANGUAGE_CODES) {
    const dict = loadLocale(code);
    const missing = findMissingTranslationKeys(englishDict, dict);
    assert.deepEqual(
      missing,
      [],
      `Locale "${code}" is missing or has empty keys: ${missing.join(', ')}`,
    );
  }
});

test('required proper nouns remain unchanged across all 22 locales', () => {
  const checks: Array<[string, string]> = [
    ['brand.name', 'OjasKumbh 360'],
    ['hero.label', 'Nashik'],
    ['hero.label', 'Trimbakeshwar'],
    ['hero.description', 'Simhastha Kumbh'],
    ['discover.items.ramkund.name', 'Ramkund'],
    ['discover.items.trimbakeshwar.name', 'Trimbakeshwar'],
    ['discover.items.panchavati.name', 'Panchavati'],
    ['discover.items.kushavarta.name', 'Kushavarta Kund'],
    ['discover.items.godavari.name', 'Godavari'],
    ['experience.items.akhadas.title', 'Akhadas'],
    ['footer.columns.support.links.ojasAi', 'OJAS AI'],
  ];

  for (const code of LANGUAGE_CODES) {
    const dict = loadLocale(code);
    for (const [key, expectedSubstring] of checks) {
      const value = resolveTranslationKey(dict, key);
      assert.ok(
        value && value.includes(expectedSubstring),
        `Locale "${code}" key "${key}" should preserve "${expectedSubstring}", got "${value}"`,
      );
    }
  }
});

test('every nav item has a valid route and non-empty translation key', () => {
  assert.equal(NAV_ITEMS.length, 7);
  for (const item of NAV_ITEMS) {
    assert.ok(ALL_VALID_ROUTES.includes(getBaseRoute(item.to)), `Invalid route: ${item.to}`);
    assert.ok(resolveTranslationKey(englishDict, item.labelKey), `Missing key: ${item.labelKey}`);
  }
});

test('every experience, destination, and plan stage resolves all translation keys and valid routes', () => {
  assert.equal(EXPERIENCE_ITEMS.length, 3);
  for (const item of EXPERIENCE_ITEMS) {
    assert.ok(ALL_VALID_ROUTES.includes(getBaseRoute(item.to)));
    for (const key of [item.indexKey, item.labelKey, item.titleKey, item.descriptionKey, item.imageAltKey]) {
      assert.ok(resolveTranslationKey(englishDict, key), `Missing experience key: ${key}`);
    }
  }

  assert.equal(DESTINATION_ITEMS.length, 5);
  const destinationImages = new Set<string>();
  for (const dest of DESTINATION_ITEMS) {
    assert.ok(ALL_VALID_ROUTES.includes(getBaseRoute(dest.to)));
    assert.ok(!destinationImages.has(dest.image), `Duplicate destination card image: ${dest.image}`);
    destinationImages.add(dest.image);
    for (const key of [dest.nameKey, dest.locationKey, dest.descriptionKey, dest.imageAltKey]) {
      assert.ok(resolveTranslationKey(englishDict, key), `Missing destination key: ${key}`);
    }
  }

  assert.equal(PLAN_STAGES.length, 4);
  for (const stage of PLAN_STAGES) {
    assert.ok(ALL_VALID_ROUTES.includes(getBaseRoute(stage.to)));
    for (const key of [stage.numberKey, stage.titleKey, stage.descriptionKey]) {
      assert.ok(resolveTranslationKey(englishDict, key), `Missing plan key: ${key}`);
    }
  }
});

test('every footer link targets a valid route and resolves translation keys', () => {
  assert.equal(FOOTER_COLUMNS.length, 4);
  for (const col of FOOTER_COLUMNS) {
    assert.ok(resolveTranslationKey(englishDict, col.titleKey), `Missing column key: ${col.titleKey}`);
    assert.equal(col.links.length, 4);
    for (const link of col.links) {
      assert.ok(ALL_VALID_ROUTES.includes(getBaseRoute(link.to)), `Invalid footer route: ${link.to}`);
      assert.ok(resolveTranslationKey(englishDict, link.labelKey), `Missing footer key: ${link.labelKey}`);
    }
  }
});

test('language search and normalization helpers handle native names, diacritics, and locale aliases', () => {
  assert.equal(filterLanguages('').length, 22);
  assert.deepEqual(filterLanguages('greek').map((l) => l.code), ['el']);
  assert.deepEqual(filterLanguages('Deutsch').map((l) => l.code), ['de']);
  assert.deepEqual(filterLanguages('ces').map((l) => l.code), ['cs']);
  assert.deepEqual(filterLanguages('turk').map((l) => l.code), ['tr']);
  assert.deepEqual(filterLanguages('српски').map((l) => l.code), ['sr']);
  assert.deepEqual(filterLanguages('nonexistent-xyz'), []);

  assert.equal(normalizeLanguageCode('fr-CA'), 'fr');
  assert.equal(normalizeLanguageCode('nb-NO'), 'no');
  assert.equal(normalizeLanguageCode('nn'), 'no');
  assert.equal(normalizeLanguageCode('hi-IN'), 'en');
  assert.equal(normalizeLanguageCode('xx'), 'en');
  assert.equal(normalizeLanguageCode(null), 'en');
});

test('Intl formatters return non-empty locale-aware outputs across all 22 languages', () => {
  for (const code of LANGUAGE_CODES) {
    assert.ok(formatYear(2026, code).length >= 4);
    assert.ok(formatTwoDigitIndex(1, code).length >= 2);
    assert.ok(formatNumber(1234.5, code).length >= 4);
    assert.ok(formatDate('2027-07-15', code).length >= 4);
  }
});

test('all referenced generated image files exist on disk', () => {
  for (const [name, imgPath] of Object.entries(IMAGES)) {
    const rel = imgPath.replace(/^\//, '');
    const directPath = path.resolve(process.cwd(), rel);
    const publicPath = path.resolve(process.cwd(), 'public', rel);
    assert.ok(
      fs.existsSync(directPath) || fs.existsSync(publicPath),
      `Missing image asset for ${name}: ${directPath} (or ${publicPath})`,
    );
  }
});

test('route matching helpers work accurately', () => {
  assert.equal(getBaseRoute('/discover#ramkund'), '/discover');
  assert.equal(getBaseRoute('/'), '/');
  assert.equal(isRouteActive('/', '/'), true);
  assert.equal(isRouteActive('/discover', '/'), false);
  assert.equal(isRouteActive('/discover', '/discover'), true);
  assert.equal(isRouteActive('/plan-your-visit', '/plan-your-visit#stay'), true);
});
