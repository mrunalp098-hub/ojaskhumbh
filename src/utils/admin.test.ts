import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { AppRole } from '../types/database.ts';
import {
  aggregateByDay,
  aggregateCounts,
  buildCsvContent,
  canChangeOrRemoveAdmin,
  computeTranslationStats,
  escapeCsvCell,
  flattenTranslationObject,
  getMissingLanguages,
  isStaffRole,
  isVerifiedBootstrapAdmin,
  isWithinDateRange,
  parseFacilitiesCsv,
  toSlug,
} from './adminUtils.ts';

describe('adminUtils CSV safety & generation', () => {
  it('neutralizes spreadsheet formula injection prefixes', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
    assert.equal(escapeCsvCell('-1+1'), "'-1+1");
    assert.equal(escapeCsvCell('@evil'), "'@evil");
    assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
    assert.equal(escapeCsvCell(null), '');
  });

  it('builds valid CRLF CSV content', () => {
    const csv = buildCsvContent(['Name', 'Formula'], [['Asha', '=1+1']]);
    assert.equal(csv, "Name,Formula\r\nAsha,'=1+1");
  });
});

describe('adminUtils facilities CSV bulk import parser', () => {
  it('validates valid and invalid rows properly', () => {
    const sample = [
      'id,category,name_en,description_en,latitude,longitude,address,phone,is_verified,source_url,is_published',
      'hosp-1,hospital,District Hospital,Main hospital,19.9975,73.7898,Nashik,+91 253 2576106,true,https://nashik.gov.in,true',
      'bad-cat,spaceship,Unknown,Bad category,19.99,73.78,Nashik,,false,,false',
      'bad-coord,police,Station,Bad coords,120,73.78,Nashik,,false,,false',
      'unverified-src,police,Station Two,Missing source url,19.99,73.78,Nashik,,true,,true',
    ].join('\n');

    const rows = parseFacilitiesCsv(sample);
    assert.equal(rows.length, 4);
    assert.equal(rows[0].errors.length, 0);
    assert.equal(rows[0].latitude, 19.9975);
    assert.equal(rows[0].isVerified, true);

    assert.ok(rows[1].errors.some((e) => e.includes('Invalid category')));
    assert.ok(rows[2].errors.some((e) => e.includes('Latitude')));
    assert.ok(rows[3].errors.some((e) => e.includes('source_url is required')));
  });
});

describe('adminUtils localization helpers', () => {
  it('identifies missing languages across the 22 supported codes', () => {
    const missing = getMissingLanguages({ en: 'Hello', fr: 'Bonjour', de: '   ' });
    assert.ok(!missing.includes('en'));
    assert.ok(!missing.includes('fr'));
    assert.ok(missing.includes('de'));
    assert.equal(missing.length, 20);
  });

  it('flattens nested dictionaries and computes translation stats with overrides', () => {
    const enFlat = flattenTranslationObject({ nav: { home: 'Home', about: 'About' }, common: { ok: 'OK' } });
    const frFlat = flattenTranslationObject({ nav: { home: 'Accueil' } });
    const stats = computeTranslationStats('fr', enFlat, frFlat, new Set(['common.ok']));
    assert.equal(stats.totalKeys, 3);
    assert.equal(stats.translatedKeys, 2);
    assert.deepEqual(stats.missingKeys, ['nav.about']);
    assert.equal(stats.percentage, 67);
  });
});

describe('adminUtils roles & security guards', () => {
  it('blocks removing or demoting the last admin account', () => {
    const roles = [
      { userId: 'u1', role: AppRole.ADMIN },
      { userId: 'u2', role: AppRole.MODERATOR },
    ];
    assert.equal(canChangeOrRemoveAdmin(roles, 'u1', AppRole.MODERATOR).allowed, false);
    assert.equal(canChangeOrRemoveAdmin(roles, 'u1', null).allowed, false);
    assert.equal(canChangeOrRemoveAdmin(roles, 'u1', AppRole.ADMIN).allowed, true);
    assert.equal(canChangeOrRemoveAdmin(roles, 'u2', null).allowed, true);

    const twoAdmins = [...roles, { userId: 'u3', role: AppRole.ADMIN }];
    assert.equal(canChangeOrRemoveAdmin(twoAdmins, 'u1', AppRole.MODERATOR).allowed, true);
  });

  it('checks staff roles and verified bootstrap email strictly', () => {
    assert.equal(isStaffRole(AppRole.ADMIN), true);
    assert.equal(isStaffRole(AppRole.MODERATOR), true);
    assert.equal(isStaffRole(AppRole.USER), false);

    assert.equal(isVerifiedBootstrapAdmin('mrunalpawar073@gmail.com', true), true);
    assert.equal(isVerifiedBootstrapAdmin('mrunalpawar073@gmail.com', false), false);
    assert.equal(isVerifiedBootstrapAdmin('other@example.com', true), false);
  });
});

describe('adminUtils analytics & formatting helpers', () => {
  it('aggregates daily series, categorical counts, date range, and slugs', () => {
    const byDay = aggregateByDay(['2026-10-01T10:00:00Z', '2026-10-01T14:00:00Z', '2026-10-02T09:00:00Z']);
    assert.deepEqual(byDay, [
      { label: '2026-10-01', count: 2 },
      { label: '2026-10-02', count: 1 },
    ]);

    const counts = aggregateCounts(['college', 'corporate', 'college', '']);
    assert.equal(counts[0].label, 'college');
    assert.equal(counts[0].count, 2);
    assert.ok(counts.some((c) => c.label === 'Unspecified'));

    assert.equal(isWithinDateRange('2026-10-05T12:00:00Z', '2026-10-01', '2026-10-10'), true);
    assert.equal(isWithinDateRange('2026-09-30T12:00:00Z', '2026-10-01', '2026-10-10'), false);

    assert.equal(toSlug('Ram Kund & Trimbakeshwar!'), 'ram-kund-trimbakeshwar');
  });
});

describe('admin codebase static safety checks', () => {
  it('contains zero service_role, dangerouslySetInnerHTML, window.alert, or window.confirm', () => {
    const dirs = ['src/pages/admin', 'src/components/admin'];
    const forbidden = ['service_role', 'dangerouslySetInnerHTML', 'window.alert', 'window.confirm', 'window.open'];

    for (const dir of dirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'));
      for (const file of files) {
        const content = fs.readFileSync(path.join(dir, file), 'utf8');
        for (const token of forbidden) {
          assert.ok(
            !content.includes(token),
            `Forbidden token "${token}" found in ${dir}/${file}`,
          );
        }
      }
    }
  });
});
