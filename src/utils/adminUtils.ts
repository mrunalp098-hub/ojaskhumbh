import { LANGUAGE_CODES, type LanguageCode } from '../i18n/languages.ts';
import {
  AppRole,
  FacilityCategory,
  type LocalizedTextMap,
  type UserRole,
} from '../types/database.ts';

export const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity auto-logout

export const ADMIN_BOOTSTRAP_EMAIL = 'mrunalpawar073@gmail.com';

export function isStaffRole(role: AppRole): boolean {
  return role === AppRole.ADMIN || role === AppRole.MODERATOR;
}

export function isVerifiedBootstrapAdmin(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL);
}

/**
 * Neutralizes spreadsheet formula injection characters before RFC 4180 CSV quoting.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildCsvContent(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ParsedFacilityCsvRow {
  rowNumber: number;
  id: string;
  category: string;
  nameEn: string;
  descriptionEn: string;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  phone: string | null;
  isVerified: boolean;
  sourceUrl: string | null;
  isPublished: boolean;
  errors: string[];
}

const VALID_FACILITY_CATEGORIES = new Set<string>(Object.values(FacilityCategory));

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseOptionalBool(val: string | undefined): boolean {
  const normalized = (val ?? '').trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

function parseOptionalCoord(val: string | undefined, min: number, max: number): { value: number | null; invalid: boolean } {
  const clean = (val ?? '').trim();
  if (!clean) return { value: null, invalid: false };
  const num = Number(clean);
  if (!Number.isFinite(num) || num < min || num > max) {
    return { value: null, invalid: true };
  }
  return { value: num, invalid: false };
}

/**
 * Parses and validates facility CSV rows prior to bulk import.
 * Expected columns: id,category,name_en,description_en,latitude,longitude,address,phone,is_verified,source_url,is_published
 */
export function parseFacilitiesCsv(csvText: string): ParsedFacilityCsvRow[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length <= 1) return [];

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const idx = (name: string) => header.indexOf(name);

  const rows: ParsedFacilityCsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const get = (name: string): string => {
      const colIndex = idx(name);
      return colIndex >= 0 ? (cols[colIndex] ?? '').trim() : '';
    };

    const errors: string[] = [];
    const id = get('id');
    const category = get('category').toLowerCase();
    const nameEn = get('name_en') || get('name');
    const descriptionEn = get('description_en') || get('description');
    const latParsed = parseOptionalCoord(get('latitude'), -90, 90);
    const lngParsed = parseOptionalCoord(get('longitude'), -180, 180);
    const address = get('address') || null;
    const phone = get('phone') || null;
    const isVerified = parseOptionalBool(get('is_verified'));
    const sourceUrl = get('source_url') || null;
    const isPublished = parseOptionalBool(get('is_published'));

    if (!id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      errors.push('Invalid ID (use letters, digits, _ or -).');
    }
    if (!VALID_FACILITY_CATEGORIES.has(category)) {
      errors.push(`Invalid category "${category}".`);
    }
    if (!nameEn) errors.push('Missing English name (name_en).');
    if (!descriptionEn) errors.push('Missing English description (description_en).');
    if (latParsed.invalid) errors.push('Latitude must be between -90 and 90.');
    if (lngParsed.invalid) errors.push('Longitude must be between -180 and 180.');
    if (phone && !/^\+?[0-9\s\-()]{7,20}$/.test(phone)) {
      errors.push('Invalid phone format.');
    }
    if (sourceUrl && !/^https:\/\/[^\s]+$/.test(sourceUrl)) {
      errors.push('Source URL must start with https://.');
    }
    if (isVerified && !sourceUrl) {
      errors.push('source_url is required when is_verified is true.');
    }

    rows.push({
      rowNumber: i + 1,
      id,
      category,
      nameEn,
      descriptionEn,
      latitude: latParsed.value,
      longitude: lngParsed.value,
      address,
      phone,
      isVerified,
      sourceUrl,
      isPublished,
      errors,
    });
  }

  return rows;
}

/**
 * Returns the list of supported language codes missing a non-empty translation in the map.
 */
export function getMissingLanguages(map: LocalizedTextMap | undefined | null): LanguageCode[] {
  return LANGUAGE_CODES.filter((code) => {
    const val = map?.[code];
    return typeof val !== 'string' || val.trim().length === 0;
  });
}

/**
 * Flattens nested JSON translation dictionaries into dot-delimited leaf key/value pairs.
 */
export function flattenTranslationObject(
  obj: Record<string, unknown>,
  prefix = '',
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[nextKey] = value;
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenTranslationObject(value as Record<string, unknown>, nextKey));
    }
  }
  return result;
}

export interface LanguageCompletionStats {
  language: LanguageCode;
  totalKeys: number;
  translatedKeys: number;
  missingKeys: string[];
  percentage: number;
}

export function computeTranslationStats(
  language: LanguageCode,
  englishFlat: Record<string, string>,
  targetFlat: Record<string, string>,
  overrideKeys: ReadonlySet<string> = new Set(),
): LanguageCompletionStats {
  const allKeys = Object.keys(englishFlat);
  const missingKeys: string[] = [];

  for (const key of allKeys) {
    const hasBundled = typeof targetFlat[key] === 'string' && targetFlat[key].trim().length > 0;
    const hasOverride = overrideKeys.has(key);
    if (!hasBundled && !hasOverride) {
      missingKeys.push(key);
    }
  }

  const totalKeys = allKeys.length;
  const translatedKeys = totalKeys - missingKeys.length;
  const percentage = totalKeys === 0 ? 100 : Math.round((translatedKeys / totalKeys) * 100);

  return { language, totalKeys, translatedKeys, missingKeys, percentage };
}

/**
 * Prevents removing or demoting the last remaining admin account.
 */
export function canChangeOrRemoveAdmin(
  allRoles: readonly Pick<UserRole, 'userId' | 'role'>[],
  targetUserId: string,
  nextRole: AppRole | null,
): { allowed: boolean; reason?: string } {
  const target = allRoles.find((r) => r.userId === targetUserId);
  if (!target || target.role !== AppRole.ADMIN) {
    return { allowed: true };
  }
  if (nextRole === AppRole.ADMIN) {
    return { allowed: true };
  }
  const adminCount = allRoles.filter((r) => r.role === AppRole.ADMIN).length;
  if (adminCount <= 1) {
    return {
      allowed: false,
      reason: 'Cannot remove or demote the last remaining administrator.',
    };
  }
  return { allowed: true };
}

export function toDateMs(val: unknown): number | null {
  if (!val) return null;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (val instanceof Date) return val.getTime();
  return null;
}

export function formatShortDate(val: unknown): string {
  const ms = toDateMs(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(val: unknown): string {
  const ms = toDateMs(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface SeriesPoint {
  label: string;
  count: number;
}

export function aggregateByDay(timestamps: readonly unknown[]): SeriesPoint[] {
  const counts = new Map<string, number>();
  for (const ts of timestamps) {
    const ms = toDateMs(ts);
    if (!ms) continue;
    const day = new Date(ms).toISOString().slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, count]) => ({ label, count }));
}

export function aggregateCounts(values: readonly string[]): SeriesPoint[] {
  const counts = new Map<string, number>();
  for (const v of values) {
    const key = v.trim() || 'Unspecified';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count }));
}

export function isWithinDateRange(
  ts: unknown,
  fromDate: string,
  toDate: string,
): boolean {
  if (!fromDate && !toDate) return true;
  const ms = toDateMs(ts);
  if (ms === null) return false;
  if (fromDate) {
    const startMs = Date.parse(`${fromDate}T00:00:00.000Z`);
    if (!Number.isNaN(startMs) && ms < startMs) return false;
  }
  if (toDate) {
    const endMs = Date.parse(`${toDate}T23:59:59.999Z`);
    if (!Number.isNaN(endMs) && ms > endMs) return false;
  }
  return true;
}

export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}
