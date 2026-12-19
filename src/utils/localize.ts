import type { LanguageCode } from '../i18n/languages';
import type { LocalizedTextMap } from '../types/database';

/**
 * Resolves a localized Firestore map value into the active language, falling back to English
 * and finally the first non-empty entry or the supplied fallback string.
 */
export function getLocalizedText(
  map: LocalizedTextMap | null | undefined,
  language: LanguageCode | string,
  fallback = '',
): string {
  if (!map || typeof map !== 'object') return fallback;

  const localized = (map as Record<string, unknown>)[language];
  if (typeof localized === 'string' && localized.trim().length > 0) {
    return localized;
  }

  if (typeof map.en === 'string' && map.en.trim().length > 0) {
    return map.en;
  }

  for (const value of Object.values(map)) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value;
    }
  }

  return fallback;
}

/**
 * Ensures external URLs strictly use https:// to prevent javascript:/data: XSS vectors.
 */
export function isSafeExternalUrl(url?: string | null): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length < 9 || trimmed.length > 1000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Produces a safe tel: href stripping unexpected characters.
 */
export function formatTelHref(phone?: string | null): string | null {
  if (typeof phone !== 'string') return null;
  const sanitized = phone.replace(/[^\d+]/g, '');
  return sanitized.length >= 3 ? `tel:${sanitized}` : null;
}

/**
 * Converts a Firestore Timestamp-like object, Date, ISO string, or number into a Date, or null.
 */
export function toDateValue(input: unknown): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input === 'object' && input !== null && 'toDate' in input && typeof (input as { toDate: unknown }).toDate === 'function') {
    const date = (input as { toDate: () => Date }).toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  }
  if (typeof input === 'string' || typeof input === 'number') {
    const date = new Date(input);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

/**
 * Resolves a destination image URL stored in Firestore, keeping relative local asset paths
 * intact or accepting safe https:// URLs.
 */
export function resolveDestinationImage(imageUrl?: string | null): string | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  return isSafeExternalUrl(trimmed) ? trimmed : null;
}
