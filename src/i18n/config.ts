import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import enTranslation from '../locales/en/translation.json';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_CODES,
  LANGUAGE_STORAGE_KEY,
  normalizeLanguageCode,
  type LanguageCode,
} from './languages';

type LocaleModule = { default: Record<string, unknown> };

const localeLoaders = import.meta.glob<LocaleModule>('../locales/*/translation.json');

const loadedBundles: Partial<Record<LanguageCode, Record<string, unknown>>> = {
  en: enTranslation as Record<string, unknown>,
};

export async function loadTranslationBundle(code: LanguageCode): Promise<Record<string, unknown>> {
  const cached = loadedBundles[code];
  if (cached) return cached;

  const loader = localeLoaders[`../locales/${code}/translation.json`];
  if (!loader) return loadedBundles.en ?? {};

  const mod = await loader();
  const bundle = mod.default ?? {};
  loadedBundles[code] = bundle;
  if (!i18n.hasResourceBundle(code, 'translation')) {
    i18n.addResourceBundle(code, 'translation', bundle, true, true);
  }
  return bundle;
}

export async function loadAllTranslationBundles(): Promise<Record<LanguageCode, Record<string, unknown>>> {
  await Promise.all(LANGUAGE_CODES.map((code) => loadTranslationBundle(code)));
  return loadedBundles as Record<LanguageCode, Record<string, unknown>>;
}

function syncDocumentLanguage(code: string) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeLanguageCode(code);
  document.documentElement.lang = normalized;
  document.documentElement.dir = 'ltr';

  const ogLocale = document.querySelector('meta[property="og:locale"]');
  if (ogLocale) ogLocale.setAttribute('content', normalized);
}

const initialDetected =
  typeof window !== 'undefined'
    ? normalizeLanguageCode(
        window.localStorage.getItem(LANGUAGE_STORAGE_KEY) ||
          window.navigator.language ||
          DEFAULT_LANGUAGE,
      )
    : DEFAULT_LANGUAGE;

const originalChangeLanguage = i18n.changeLanguage.bind(i18n);

i18n.changeLanguage = async (lng?: string, callback?: Parameters<typeof originalChangeLanguage>[1]) => {
  const normalized = normalizeLanguageCode(lng);
  await loadTranslationBundle(normalized);
  return originalChangeLanguage(normalized, callback);
};

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: enTranslation },
    },
    lng: DEFAULT_LANGUAGE,
    supportedLngs: [...LANGUAGE_CODES],
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    fallbackLng: DEFAULT_LANGUAGE,
    returnEmptyString: false,
    returnNull: false,
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
      convertDetectedLanguage: (lng: string) => normalizeLanguageCode(lng),
    },
  })
  .then(async () => {
    syncDocumentLanguage(initialDetected);
    if (initialDetected !== DEFAULT_LANGUAGE) {
      await loadTranslationBundle(initialDetected);
      await originalChangeLanguage(initialDetected);
    }
  });

i18n.on('languageChanged', (lng: string) => {
  syncDocumentLanguage(lng);
});

export { enTranslation };
export default i18n;
