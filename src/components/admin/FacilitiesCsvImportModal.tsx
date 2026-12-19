import { useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Upload, X } from 'lucide-react';
import { adminBulkImportFacilities } from '../../lib/adminRepository';
import { parseFacilitiesCsv, type ParsedFacilityCsvRow } from '../../utils/adminUtils';

export function FacilitiesCsvImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}) {
  const [rows, setRows] = useState<ParsedFacilityCsvRow[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('CSV file must be 2 MB or smaller.');
      return;
    }
    setFileName(file.name);
    const text = await file.text();
    const parsed = parseFacilitiesCsv(text);
    if (parsed.length === 0) {
      setError('No data rows found. Verify the header row and format.');
    }
    setRows(parsed);
  };

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidRows = rows.filter((r) => r.errors.length > 0);

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const res = await adminBulkImportFacilities(validRows);
      setRows([]);
      setFileName('');
      onImported(res.imported);
      onClose();
    } catch {
      setError('Bulk import failed. Verify Firestore permissions and row values.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Bulk import facilities CSV"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-hairline bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-hairline bg-ivory/60 px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Bulk Import Facilities (CSV)</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Columns: <code className="rounded bg-ivory-warm px-1 py-0.5 font-mono text-[11px]">id,category,name_en,description_en,latitude,longitude,address,phone,is_verified,source_url,is_published</code>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-ink-subtle hover:bg-ivory-warm hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-hairline bg-ivory/40 px-6 py-8 text-center transition-colors hover:border-brand/40 hover:bg-ivory">
            <Upload className="h-6 w-6 text-brand" aria-hidden="true" />
            <span className="mt-2 text-sm font-medium text-ink">
              {fileName || 'Choose a CSV file to preview & validate'}
            </span>
            <span className="mt-1 text-xs text-ink-subtle">
              Rows are validated locally before saving. Verified rows require an https:// source_url.
            </span>
            <input type="file" accept=".csv,text/csv" onChange={(e) => void handleFile(e)} className="sr-only" />
          </label>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  {validRows.length} valid row{validRows.length === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-red-800">
                  <AlertCircle className="h-4 w-4" />
                  {invalidRows.length} invalid row{invalidRows.length === 1 ? '' : 's'} (will be skipped)
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-hairline">
                <table className="min-w-full divide-y divide-hairline text-left text-xs">
                  <thead className="bg-ivory-warm/70 text-[11px] uppercase tracking-wider text-ink-subtle">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">ID</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">English Name</th>
                      <th className="px-3 py-2">Verified</th>
                      <th className="px-3 py-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline/70">
                    {rows.slice(0, 100).map((row) => (
                      <tr key={`${row.rowNumber}-${row.id}`} className={row.errors.length > 0 ? 'bg-red-50/50' : ''}>
                        <td className="px-3 py-2 tabular-nums text-ink-subtle">{row.rowNumber}</td>
                        <td className="px-3 py-2 font-mono">{row.id || '—'}</td>
                        <td className="px-3 py-2">{row.category || '—'}</td>
                        <td className="px-3 py-2">{row.nameEn || '—'}</td>
                        <td className="px-3 py-2">{row.isVerified ? 'Yes' : 'No'}</td>
                        <td className="px-3 py-2">
                          {row.errors.length === 0 ? (
                            <span className="font-medium text-emerald-700">Valid</span>
                          ) : (
                            <span className="text-red-800">{row.errors.join(' ')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 100 && (
                <p className="text-[11px] text-ink-subtle">Showing preview of first 100 rows out of {rows.length}.</p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline bg-ivory/50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-hairline bg-white px-4 py-2 text-xs font-medium text-ink hover:bg-ivory-warm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || validRows.length === 0}
            onClick={() => void handleImport()}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-40"
          >
            {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Import {validRows.length} Valid Row{validRows.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
