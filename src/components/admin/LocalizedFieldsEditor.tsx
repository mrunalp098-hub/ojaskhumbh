import { useState } from 'react';
import { LANGUAGES, type LanguageCode } from '../../i18n/languages';
import type { LocalizedTextMap } from '../../types/database';
import { getMissingLanguages } from '../../utils/adminUtils';

export interface LocalizedFieldConfig {
  key: string;
  label: string;
  value: LocalizedTextMap;
  onChange: (next: LocalizedTextMap) => void;
  multiline?: boolean;
  requiredEn?: boolean;
  placeholder?: string;
}

/**
 * Edits visitor-facing content across all 22 supported languages.
 * English is required; missing languages are highlighted with English fallback guidance.
 */
export function LocalizedFieldsEditor({
  fields,
  activeLang,
  onChangeLang,
}: {
  fields: readonly LocalizedFieldConfig[];
  activeLang?: LanguageCode;
  onChangeLang?: (lang: LanguageCode) => void;
}) {
  const [internalLang, setInternalLang] = useState<LanguageCode>('en');
  const currentLang = activeLang ?? internalLang;
  const setLang = onChangeLang ?? setInternalLang;

  const missingByLang = new Set<LanguageCode>();
  for (const field of fields) {
    for (const code of getMissingLanguages(field.value)) {
      missingByLang.add(code);
    }
  }

  const completedCount = LANGUAGES.length - missingByLang.size;
  const currentLangMeta = LANGUAGES.find((l) => l.code === currentLang);

  return (
    <div className="space-y-4 rounded-lg border border-hairline bg-ivory/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
            Multilingual Content ({completedCount} / {LANGUAGES.length} languages complete)
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            English is required. Empty languages automatically fall back to English for visitors.
          </p>
        </div>
        {missingByLang.has('en') && (
          <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-800">
            English required
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select language to edit">
        {LANGUAGES.map((lang) => {
          const isActive = lang.code === currentLang;
          const isMissing = missingByLang.has(lang.code);
          return (
            <button
              key={lang.code}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setLang(lang.code)}
              title={`${lang.englishName} (${lang.nativeName})${isMissing ? ' — missing translation' : ' — complete'}`}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
                isActive
                  ? 'border-brand bg-brand text-white'
                  : isMissing
                    ? 'border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100'
                    : 'border-emerald-200 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              <span className="uppercase">{lang.code}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isActive
                    ? 'bg-white'
                    : isMissing
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      <div className="space-y-3 border-t border-hairline pt-3">
        <p className="text-xs font-medium text-ink">
          Editing: <span className="font-semibold text-brand">{currentLangMeta?.englishName}</span>{' '}
          <span className="text-ink-subtle">({currentLangMeta?.nativeName})</span>
        </p>

        {fields.map((field) => {
          const val = field.value?.[currentLang] ?? '';
          const enFallback = currentLang !== 'en' ? field.value?.en ?? '' : '';
          const isRequired = Boolean(field.requiredEn && currentLang === 'en');

          return (
            <div key={field.key}>
              <label
                htmlFor={`loc-${field.key}-${currentLang}`}
                className="mb-1 flex items-center justify-between text-xs font-medium text-ink"
              >
                <span>
                  {field.label}
                  {isRequired && <span className="ml-1 text-red-600">*</span>}
                </span>
                {currentLang !== 'en' && !val && enFallback && (
                  <span className="text-[11px] text-amber-800">Using English fallback</span>
                )}
              </label>

              {field.multiline ? (
                <textarea
                  id={`loc-${field.key}-${currentLang}`}
                  rows={3}
                  value={val}
                  placeholder={enFallback || field.placeholder || ''}
                  onChange={(e) =>
                    field.onChange({
                      ...field.value,
                      [currentLang]: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              ) : (
                <input
                  id={`loc-${field.key}-${currentLang}`}
                  type="text"
                  value={val}
                  placeholder={enFallback || field.placeholder || ''}
                  onChange={(e) =>
                    field.onChange({
                      ...field.value,
                      [currentLang]: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
