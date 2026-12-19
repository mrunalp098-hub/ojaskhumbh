import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LANGUAGES,
  getLanguageOption,
  normalizeLanguageCode,
  type LanguageCode,
  type LanguageOption,
} from './languages';
import { formatDate, formatNumber, formatTwoDigitIndex, formatYear } from './formatters';

export interface UseLanguageResult {
  language: LanguageCode;
  currentLanguage: LanguageOption;
  languages: readonly LanguageOption[];
  changeLanguage: (code: LanguageCode) => Promise<void>;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatYear: (year: number) => string;
  formatTwoDigitIndex: (index: number) => string;
  formatDate: (date: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
}

export function useLanguage(): UseLanguageResult {
  const { i18n } = useTranslation();

  const language = normalizeLanguageCode(i18n.resolvedLanguage ?? i18n.language);
  const currentLanguage = useMemo(() => getLanguageOption(language), [language]);

  const changeLanguage = useCallback(
    async (code: LanguageCode) => {
      const normalized = normalizeLanguageCode(code);
      if (normalized === language) return;
      await i18n.changeLanguage(normalized);
    },
    [i18n, language],
  );

  const boundFormatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => formatNumber(value, language, options),
    [language],
  );

  const boundFormatYear = useCallback(
    (year: number) => formatYear(year, language),
    [language],
  );

  const boundFormatTwoDigitIndex = useCallback(
    (index: number) => formatTwoDigitIndex(index, language),
    [language],
  );

  const boundFormatDate = useCallback(
    (date: Date | number | string, options?: Intl.DateTimeFormatOptions) =>
      formatDate(date, language, options),
    [language],
  );

  return {
    language,
    currentLanguage,
    languages: LANGUAGES,
    changeLanguage,
    formatNumber: boundFormatNumber,
    formatYear: boundFormatYear,
    formatTwoDigitIndex: boundFormatTwoDigitIndex,
    formatDate: boundFormatDate,
  };
}
