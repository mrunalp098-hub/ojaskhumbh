import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import { enTranslation, loadAllTranslationBundles } from '../../i18n/config';
import { LANGUAGES, type LanguageCode } from '../../i18n/languages';
import { adminSaveTranslationOverride, type WithDocId } from '../../lib/adminRepository';
import type { TranslationEntry } from '../../types/database';
import { computeTranslationStats, flattenTranslationObject } from '../../utils/adminUtils';
import { AdminNoticeBanner } from './AdminStateViews';

export function TranslationsManagerPanel({
  overrides,
  onOverrideSaved,
}: {
  overrides: WithDocId<TranslationEntry>[];
  onOverrideSaved: () => void;
}) {
  const [bundles, setBundles] = useState<Partial<Record<LanguageCode, Record<string, unknown>>>>({
    en: enTranslation as Record<string, unknown>,
  });
  const [loadingBundles, setLoadingBundles] = useState(true);
  const [selectedLang, setSelectedLang] = useState<LanguageCode>('fr');
  const [search, setSearch] = useState('');
  const [showMissingOnly, setShowMissingOnly] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadAllTranslationBundles().then((loaded) => {
      if (!active) return;
      setBundles(loaded);
      setLoadingBundles(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const englishFlat = useMemo(
    () => flattenTranslationObject(enTranslation as unknown as Record<string, unknown>),
    [],
  );

  const overrideMapByLang = useMemo(() => {
    const map = new Map<LanguageCode, Map<string, string>>();
    for (const o of overrides) {
      const fullKey = `${o.namespace}.${o.key}`;
      if (!map.has(o.language)) map.set(o.language, new Map());
      map.get(o.language)!.set(fullKey, o.value);
    }
    return map;
  }, [overrides]);

  const langStats = useMemo(() => {
    return LANGUAGES.map((lang) => {
      const targetFlat = flattenTranslationObject(bundles[lang.code] ?? {});
      const overrideKeys = new Set(overrideMapByLang.get(lang.code)?.keys() ?? []);
      return {
        ...lang,
        stats: computeTranslationStats(lang.code, englishFlat, targetFlat, overrideKeys),
      };
    });
  }, [bundles, englishFlat, overrideMapByLang]);

  const selectedBundleFlat = useMemo(
    () => flattenTranslationObject(bundles[selectedLang] ?? {}),
    [bundles, selectedLang],
  );

  const selectedOverrides = overrideMapByLang.get(selectedLang) ?? new Map<string, string>();
  const allKeys = useMemo(() => Object.keys(englishFlat).sort(), [englishFlat]);

  const filteredKeys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allKeys.filter((k) => {
      const currentVal = selectedOverrides.get(k) ?? selectedBundleFlat[k] ?? '';
      if (showMissingOnly && currentVal.trim().length > 0) return false;
      if (q) {
        const hit =
          k.toLowerCase().includes(q) ||
          englishFlat[k].toLowerCase().includes(q) ||
          currentVal.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [allKeys, search, showMissingOnly, selectedOverrides, selectedBundleFlat, englishFlat]);

  const handleSave = async (fullKey: string) => {
    if (!draftValue.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await adminSaveTranslationOverride(selectedLang, fullKey, draftValue);
      setEditingKey(null);
      setFeedback(`Saved override for "${fullKey}" (${selectedLang.toUpperCase()}).`);
      onOverrideSaved();
    } catch {
      setFeedback('Failed to save translation override.');
    } finally {
      setSaving(false);
    }
  };

  if (loadingBundles) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-hairline bg-white py-12 text-xs text-ink-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand" />
        Loading all 22 language dictionaries...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <AdminNoticeBanner tone="brand" icon={<Check className="h-4 w-4" />}>
          {feedback}
        </AdminNoticeBanner>
      )}

      <div>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          Language Completion (22 Supported Languages)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {langStats.map((item) => {
            const active = item.code === selectedLang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setSelectedLang(item.code);
                  setEditingKey(null);
                }}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  active
                    ? 'border-brand bg-brand text-white'
                    : 'border-hairline bg-white hover:border-brand/40 hover:bg-ivory/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase">{item.code}</span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      active
                        ? 'text-white'
                        : item.stats.percentage === 100
                          ? 'text-emerald-700'
                          : 'text-amber-800'
                    }`}
                  >
                    {item.stats.percentage}%
                  </span>
                </div>
                <p className={`mt-1 truncate text-[11px] ${active ? 'text-white/80' : 'text-ink-muted'}`}>
                  {item.englishName}
                </p>
                <p className={`mt-0.5 text-[10px] ${active ? 'text-white/70' : 'text-ink-subtle'}`}>
                  {item.stats.missingKeys.length} missing
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-white p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search key, English source, or translation..."
            className="w-full rounded-lg border border-hairline bg-ivory/40 py-2 pl-9 pr-3 text-xs text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
          <input
            type="checkbox"
            checked={showMissingOnly}
            onChange={(e) => setShowMissingOnly(e.target.checked)}
            className="h-4 w-4 rounded border-hairline text-brand focus:ring-brand/40"
          />
          Missing keys only
        </label>
        <span className="text-xs text-ink-subtle">
          {filteredKeys.length} key{filteredKeys.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-hairline text-left text-xs">
            <thead className="bg-ivory-warm/70 text-[11px] uppercase tracking-wider text-ink-subtle">
              <tr>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">English Source</th>
                <th className="px-4 py-3">{selectedLang.toUpperCase()} Value</th>
                <th className="w-28 px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline/70">
              {filteredKeys.slice(0, 120).map((key) => {
                const overrideVal = selectedOverrides.get(key);
                const bundledVal = selectedBundleFlat[key] ?? '';
                const effectiveVal = overrideVal ?? bundledVal;
                const isEditing = editingKey === key;

                return (
                  <tr key={key} className={!effectiveVal ? 'bg-amber-50/40' : ''}>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink-muted">
                      {key}
                      {overrideVal && (
                        <span className="ml-2 rounded border border-brand/20 bg-brand/10 px-1 py-0.5 font-sans text-[10px] font-medium text-brand">
                          override
                        </span>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-ink-muted">{englishFlat[key]}</td>
                    <td className="min-w-[260px] px-4 py-3">
                      {isEditing ? (
                        <input
                          type="text"
                          value={draftValue}
                          onChange={(e) => setDraftValue(e.target.value)}
                          className="w-full rounded-md border border-brand bg-white px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                        />
                      ) : effectiveVal ? (
                        <span className="text-ink">{effectiveVal}</span>
                      ) : (
                        <span className="italic text-amber-800">Missing (falls back to English)</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={saving || !draftValue.trim()}
                            onClick={() => void handleSave(key)}
                            className="inline-flex items-center gap-1 rounded bg-brand px-2.5 py-1 text-[11px] font-medium text-white hover:bg-brand-deep disabled:opacity-50"
                          >
                            {saving && <Loader2 className="h-3 w-3 animate-spin" />}
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="rounded border border-hairline px-2 py-1 text-[11px] text-ink-muted hover:bg-ivory-warm"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingKey(key);
                            setDraftValue(effectiveVal);
                          }}
                          className="rounded border border-hairline bg-white px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-ivory-warm"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredKeys.length > 120 && (
          <p className="border-t border-hairline bg-ivory/40 px-4 py-2 text-[11px] text-ink-subtle">
            Showing first 120 of {filteredKeys.length} keys. Use the search box to narrow down.
          </p>
        )}
      </div>
    </div>
  );
}
