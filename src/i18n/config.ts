import i18n, { type Resource } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import enTranslation from '../locales/en/translation.json';
import frTranslation from '../locales/fr/translation.json';
import deTranslation from '../locales/de/translation.json';
import esTranslation from '../locales/es/translation.json';
import itTranslation from '../locales/it/translation.json';
import ptTranslation from '../locales/pt/translation.json';
import nlTranslation from '../locales/nl/translation.json';
import ruTranslation from '../locales/ru/translation.json';
import ukTranslation from '../locales/uk/translation.json';
import plTranslation from '../locales/pl/translation.json';
import elTranslation from '../locales/el/translation.json';
import svTranslation from '../locales/sv/translation.json';
import noTranslation from '../locales/no/translation.json';
import daTranslation from '../locales/da/translation.json';
import fiTranslation from '../locales/fi/translation.json';
import csTranslation from '../locales/cs/translation.json';
import roTranslation from '../locales/ro/translation.json';
import huTranslation from '../locales/hu/translation.json';
import trTranslation from '../locales/tr/translation.json';
import hrTranslation from '../locales/hr/translation.json';
import srTranslation from '../locales/sr/translation.json';
import bgTranslation from '../locales/bg/translation.json';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_CODES,
  LANGUAGE_STORAGE_KEY,
  findMissingTranslationKeys,
  normalizeLanguageCode,
  type LanguageCode,
} from './languages';

const TRANSLATION_BUNDLES: Record<LanguageCode, Record<string, unknown>> = {
  en: enTranslation,
  fr: frTranslation,
  de: deTranslation,
  es: esTranslation,
  it: itTranslation,
  pt: ptTranslation,
  nl: nlTranslation,
  ru: ruTranslation,
  uk: ukTranslation,
  pl: plTranslation,
  el: elTranslation,
  sv: svTranslation,
  no: noTranslation,
  da: daTranslation,
  fi: fiTranslation,
  cs: csTranslation,
  ro: roTranslation,
  hu: huTranslation,
  tr: trTranslation,
  hr: hrTranslation,
  sr: srTranslation,
  bg: bgTranslation,
};

const resources: Resource = Object.fromEntries(
  LANGUAGE_CODES.map((code) => [code, { translation: TRANSLATION_BUNDLES[code] }]),
);

function syncDocumentLanguage(code: string) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeLanguageCode(code);
  document.documentElement.lang = normalized;
  document.documentElement.dir = 'ltr';
}

function runDevMissingKeyCheck() {
  if (!import.meta.env.DEV) return;
  for (const code of LANGUAGE_CODES) {
    if (code === DEFAULT_LANGUAGE) continue;
    const missing = findMissingTranslationKeys(
      TRANSLATION_BUNDLES[DEFAULT_LANGUAGE],
      TRANSLATION_BUNDLES[code],
    );
    if (missing.length > 0) {
      console.warn(
        `[i18n] Missing ${missing.length} translation key(s) in "${code}":`,
        missing,
      );
    }
  }
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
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
  .then(() => {
    syncDocumentLanguage(i18n.resolvedLanguage ?? i18n.language);
    runDevMissingKeyCheck();
  });

i18n.on('languageChanged', (lng: string) => {
  syncDocumentLanguage(lng);
});

export { TRANSLATION_BUNDLES };
export default i18n;
