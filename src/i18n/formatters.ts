import { normalizeLanguageCode } from './languages';

/**
 * Maps short language codes to canonical Intl BCP-47 locales when helpful.
 */
function toIntlLocale(language?: string): string {
  const code = normalizeLanguageCode(language);
  const map: Record<string, string> = {
    no: 'nb-NO',
    sr: 'sr-Cyrl-RS',
  };
  return map[code] ?? code;
}

export function formatNumber(
  value: number,
  language?: string,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(toIntlLocale(language), options).format(value);
}

export function formatYear(year: number, language?: string): string {
  return new Intl.NumberFormat(toIntlLocale(language), {
    useGrouping: false,
  }).format(year);
}

export function formatTwoDigitIndex(index: number, language?: string): string {
  return new Intl.NumberFormat(toIntlLocale(language), {
    useGrouping: false,
    minimumIntegerDigits: 2,
  }).format(index);
}

export function formatDate(
  date: Date | number | string,
  language?: string,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  },
): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(toIntlLocale(language), options).format(parsed);
}
