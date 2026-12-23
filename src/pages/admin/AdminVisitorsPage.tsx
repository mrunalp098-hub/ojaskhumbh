import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminNoticeBanner,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../../components/admin/DataTable';
import { DetailDrawer, DrawerField } from '../../components/admin/DetailDrawer';
import { listVisitorProfiles, listVisitorRegistrations } from '../../lib/adminRepository';
import { getLanguageOption } from '../../i18n/languages';
import type { VisitorProfile, VisitorRegistration } from '../../types/database';
import {
  buildCsvContent,
  formatDateTime,
  formatShortDate,
  triggerCsvDownload,
} from '../../utils/adminUtils';

interface VisitorRow {
  id: string;
  referenceId: string;
  fullName: string;
  email: string;
  country: string;
  preferredLanguage: string;
  arrivalLocation: string;
  arrivalDate: string;
  departureDate: string;
  numberOfVisitors: number;
  accommodationPreference: string | null;
  interests: string[];
  notes: string | null;
  createdAt: unknown;
}

export function AdminVisitorsPage() {
  const [rows, setRows] = useState<VisitorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [langFilter, setLangFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selected, setSelected] = useState<VisitorRow | null>(null);
  const [exportConfirmOpen, setExportConfirmOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [regs, profiles] = await Promise.all([
        listVisitorRegistrations(),
        listVisitorProfiles(),
      ]);
      const profileMap = new Map<string, VisitorProfile>();
      for (const p of profiles) {
        profileMap.set(p._docId, p);
      }

      const joined: VisitorRow[] = regs.map((r: VisitorRegistration & { _docId: string }) => {
        const p = profileMap.get(r.visitorProfileId);
        return {
          id: r._docId,
          referenceId: r.referenceId,
          fullName: p?.fullName ?? 'Unknown visitor',
          email: p?.email ?? '—',
          country: p?.country ?? '—',
          preferredLanguage: p?.preferredLanguage ?? 'en',
          arrivalLocation: r.arrivalLocation,
          arrivalDate: r.arrivalDate,
          departureDate: r.departureDate,
          numberOfVisitors: r.numberOfVisitors,
          accommodationPreference: p?.accommodationPreference ?? null,
          interests: p?.interests ?? [],
          notes: r.notes ?? null,
          createdAt: r.createdAt,
        };
      });
      setRows(joined);
    } catch {
      setError('Unable to load visitor registrations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const countries = useMemo(
    () => Array.from(new Set(rows.map((r) => r.country).filter((c) => c && c !== '—'))).sort(),
    [rows],
  );

  const languages = useMemo(
    () => Array.from(new Set(rows.map((r) => r.preferredLanguage).filter(Boolean))).sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const hit =
          r.fullName.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.referenceId.toLowerCase().includes(q) ||
          r.country.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (countryFilter && r.country !== countryFilter) return false;
      if (langFilter && r.preferredLanguage !== langFilter) return false;
      if (dateFrom && r.arrivalDate < dateFrom) return false;
      if (dateTo && r.arrivalDate > dateTo) return false;
      return true;
    });
  }, [rows, search, countryFilter, langFilter, dateFrom, dateTo]);

  const columns: DataTableColumn<VisitorRow>[] = [
    {
      key: 'referenceId',
      label: 'Reference',
      sortValue: (r) => r.referenceId,
      render: (r) => <span className="font-mono text-xs text-ink-muted">{r.referenceId}</span>,
    },
    {
      key: 'fullName',
      label: 'Visitor',
      sortValue: (r) => r.fullName,
      render: (r) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{r.fullName}</p>
          <p className="truncate text-xs text-ink-subtle">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'country',
      label: 'Country',
      sortValue: (r) => r.country,
      render: (r) => r.country,
    },
    {
      key: 'language',
      label: 'Language',
      sortValue: (r) => r.preferredLanguage,
      render: (r) => getLanguageOption(r.preferredLanguage).englishName,
    },
    {
      key: 'arrivalDate',
      label: 'Arrival',
      sortValue: (r) => r.arrivalDate,
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-ink-muted">
          {r.arrivalDate} ({r.numberOfVisitors})
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Submitted',
      sortValue: (r) => String(r.arrivalDate),
      render: (r) => <span className="whitespace-nowrap text-xs text-ink-subtle">{formatShortDate(r.createdAt)}</span>,
    },
  ];

  const handleExport = () => {
    const csv = buildCsvContent(
      ['Reference ID', 'Name', 'Email', 'Country', 'Language', 'Arrival Location', 'Arrival Date', 'Departure Date', 'Visitors'],
      filtered.map((r) => [
        r.referenceId,
        r.fullName,
        r.email,
        r.country,
        r.preferredLanguage,
        r.arrivalLocation,
        r.arrivalDate,
        r.departureDate,
        r.numberOfVisitors,
      ]),
    );
    triggerCsvDownload(`ojas360-visitors-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    setExportConfirmOpen(false);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Visitors"
        description="International and domestic visitor onboarding registrations."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setExportConfirmOpen(true)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV ({filtered.length})
            </button>
          </>
        }
      />

      <div className="grid gap-3 rounded-lg border border-hairline bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, ref..."
            aria-label="Search visitors"
            className="w-full rounded-lg border border-hairline bg-ivory/40 py-2 pl-9 pr-3 text-xs text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <select
          aria-label="Filter by country"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Filter by language"
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All languages</option>
          {languages.map((l) => (
            <option key={l} value={l}>{getLanguageOption(l).englishName}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Arrival from date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
        <input
          type="date"
          aria-label="Arrival to date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
      </div>

      {loading ? (
        <AdminLoadingState label="Loading visitor registrations..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.id}
          onRowClick={setSelected}
          emptyTitle="No visitor registrations yet"
          emptyDescription="Completed visitor onboarding submissions will appear here."
        />
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName ?? ''}
        subtitle={selected ? `Ref: ${selected.referenceId} • Submitted ${formatDateTime(selected.createdAt)}` : undefined}
      >
        {selected && (
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <DrawerField label="Email" value={selected.email} />
            <DrawerField label="Country" value={selected.country} />
            <DrawerField label="Preferred Language" value={getLanguageOption(selected.preferredLanguage).englishName} />
            <DrawerField label="Visitors in Party" value={selected.numberOfVisitors} />
            <DrawerField label="Arrival Location" value={selected.arrivalLocation} />
            <DrawerField label="Arrival Date" value={selected.arrivalDate} />
            <DrawerField label="Departure Date" value={selected.departureDate} />
            <DrawerField label="Accommodation Preference" value={selected.accommodationPreference || 'Unspecified'} />
            <div className="sm:col-span-2">
              <DrawerField
                label="Interests"
                value={selected.interests.length > 0 ? selected.interests.join(', ') : 'None selected'}
              />
            </div>
            <div className="sm:col-span-2">
              <DrawerField label="Notes" value={selected.notes || 'None'} />
            </div>
          </dl>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={exportConfirmOpen}
        title="Export Visitor Data (CSV)"
        description={`You are about to download ${filtered.length} filtered visitor record(s) containing personal contact details.`}
        confirmLabel="Download CSV"
        onConfirm={handleExport}
        onCancel={() => setExportConfirmOpen(false)}
      >
        <AdminNoticeBanner tone="amber" icon={<ShieldAlert className="h-4 w-4" />}>
          Personal data notice: Store exported files securely and delete local copies when no longer needed.
        </AdminNoticeBanner>
      </ConfirmDialog>
    </div>
  );
}
