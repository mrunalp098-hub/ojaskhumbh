export const LANGUAGE_CODES = [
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
] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
}

export const LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'fr', nativeName: 'Français', englishName: 'French' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian' },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian' },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish' },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian' },
  { code: 'sr', nativeName: 'Српски', englishName: 'Serbian' },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';
export const LANGUAGE_STORAGE_KEY = 'ojas360_language';

/**
 * Normalizes a browser or i18next locale string (e.g. "fr-CA", "nb-NO") into a supported code.
 */
export function normalizeLanguageCode(raw?: string | null): LanguageCode {
  if (!raw) return DEFAULT_LANGUAGE;
  const cleaned = raw.trim().toLowerCase();
  const base = cleaned.split(/[-_]/)[0];

  // Norwegian Bokmål and Nynorsk map to "no"
  if (base === 'nb' || base === 'nn') {
    return 'no';
  }

  return (LANGUAGE_CODES as readonly string[]).includes(base)
    ? (base as LanguageCode)
    : DEFAULT_LANGUAGE;
}

/**
 * Returns the LanguageOption metadata for a given code, falling back to English.
 */
export function getLanguageOption(code?: string | null): LanguageOption {
  const normalized = normalizeLanguageCode(code);
  return LANGUAGES.find((lang) => lang.code === normalized) ?? LANGUAGES[0];
}

function foldForSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

/**
 * Filters the language list by native name or English name (case- and accent-insensitive).
 */
export function filterLanguages(
  query: string,
  list: readonly LanguageOption[] = LANGUAGES,
): LanguageOption[] {
  const needle = foldForSearch(query);
  if (!needle) return [...list];

  return list.filter((lang) => {
    const nativeMatch = foldForSearch(lang.nativeName).includes(needle);
    const englishMatch = foldForSearch(lang.englishName).includes(needle);
    const codeMatch = lang.code.toLowerCase() === needle;
    return nativeMatch || englishMatch || codeMatch;
  });
}

/**
 * Recursively collects leaf translation key paths from a nested dictionary.
 */
export function collectTranslationKeys(
  node: Record<string, unknown>,
  prefix = '',
): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...collectTranslationKeys(value as Record<string, unknown>, fullKey));
    } else if (typeof value === 'string') {
      keys.push(fullKey);
    }
  }
  return keys;
}

/**
 * Finds keys present in the reference dictionary that are missing or empty in a target dictionary.
 */
export function findMissingTranslationKeys(
  reference: Record<string, unknown>,
  target: Record<string, unknown>,
): string[] {
  const referenceKeys = collectTranslationKeys(reference);
  const missing: string[] = [];

  for (const key of referenceKeys) {
    const segments = key.split('.');
    let current: unknown = target;
    let valid = true;

    for (const seg of segments) {
      if (current && typeof current === 'object' && seg in (current as Record<string, unknown>)) {
        current = (current as Record<string, unknown>)[seg];
      } else {
        valid = false;
        break;
      }
    }

    if (!valid || typeof current !== 'string' || current.trim().length === 0) {
      missing.push(key);
    }
  }

  return missing;
}
