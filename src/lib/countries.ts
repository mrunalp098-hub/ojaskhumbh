import type { LanguageCode } from '../i18n/languages';

const ISO_COUNTRY_CODES = [
  'IN', 'US', 'GB', 'FR', 'DE', 'ES', 'IT', 'PT', 'NL', 'BE', 'CH', 'AT',
  'RU', 'UA', 'PL', 'GR', 'SE', 'NO', 'DK', 'FI', 'CZ', 'RO', 'HU', 'TR',
  'HR', 'RS', 'BG', 'IE', 'SK', 'SI', 'LT', 'LV', 'EE', 'CY', 'MT', 'LU',
  'IS', 'AL', 'BA', 'MK', 'ME', 'MD', 'BY', 'CA', 'AU', 'NZ', 'JP', 'KR',
  'SG', 'MY', 'TH', 'ID', 'VN', 'PH', 'NP', 'LK', 'BD', 'AE', 'SA', 'OM',
  'QA', 'KW', 'BH', 'IL', 'EG', 'ZA', 'KE', 'NG', 'MA', 'BR', 'MX', 'AR',
  'CL', 'CO', 'PE', 'CN', 'HK', 'TW',
] as const;

export interface CountryOption {
  code: string;
  name: string;
  englishName: string;
}

const LOCALE_MAP: Partial<Record<LanguageCode, string>> = {
  no: 'nb-NO',
  sr: 'sr-Cyrl-RS',
};

function foldSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

/**
 * Generates a locale-aware list of countries using Intl.DisplayNames
 * so every language displays country names natively without duplicating arrays.
 */
export function getCountryOptions(language: LanguageCode): CountryOption[] {
  const intlLocale = LOCALE_MAP[language] ?? language;
  let localizedNames: Intl.DisplayNames | null = null;
  let englishNames: Intl.DisplayNames | null = null;

  try {
    localizedNames = new Intl.DisplayNames([intlLocale, 'en'], { type: 'region' });
    englishNames = new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    localizedNames = null;
    englishNames = null;
  }

  return ISO_COUNTRY_CODES.map((code) => {
    const englishName = englishNames?.of(code) ?? code;
    const name = localizedNames?.of(code) ?? englishName;
    return { code, name, englishName };
  }).sort((a, b) => a.name.localeCompare(b.name, intlLocale));
}

export function filterCountries(
  query: string,
  countries: readonly CountryOption[],
): CountryOption[] {
  const needle = foldSearch(query);
  if (!needle) return [...countries];

  return countries.filter(
    (country) =>
      foldSearch(country.name).includes(needle) ||
      foldSearch(country.englishName).includes(needle) ||
      country.code.toLowerCase() === needle,
  );
}
