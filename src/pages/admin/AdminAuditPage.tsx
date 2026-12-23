import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { DataTable, type DataTableColumn } from '../../components/admin/DataTable';
import { StatusBadge } from '../../components/admin/StatusBadge';
import { listAuditLogs, type WithDocId } from '../../lib/adminRepository';
import type { AuditLogEntry } from '../../types/database';
import { formatDateTime, isWithinDateRange, toDateMs } from '../../utils/adminUtils';

export function AdminAuditPage() {
  const [logs, setLogs] = useState<WithDocId<AuditLogEntry>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [userFilter, setUserFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listAuditLogs();
      setLogs(rows);
    } catch {
      setError('Unable to load the immutable audit log.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const actions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs],
  );

  const filtered = useMemo(() => {
    const q = userFilter.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter && l.action !== actionFilter) return false;
      if (!isWithinDateRange(l.createdAt, fromDate, toDate)) return false;
      if (q) {
        const hit =
          l.userId.toLowerCase().includes(q) ||
          (l.userEmail ?? '').toLowerCase().includes(q) ||
          l.recordId.toLowerCase().includes(q) ||
          l.tableName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [logs, userFilter, actionFilter, fromDate, toDate]);

  const columns: DataTableColumn<WithDocId<AuditLogEntry>>[] = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      sortValue: (l) => toDateMs(l.createdAt) ?? 0,
      render: (l) => <span className="whitespace-nowrap text-xs text-ink-muted">{formatDateTime(l.createdAt)}</span>,
    },
    {
      key: 'user',
      label: 'Staff User',
      sortValue: (l) => l.userEmail ?? l.userId,
      render: (l) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-ink">{l.userEmail || 'Unknown email'}</p>
          <p className="truncate font-mono text-[10px] text-ink-subtle">{l.userId}</p>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      sortValue: (l) => l.action,
      render: (l) => <StatusBadge value={l.action} tone="brand" />,
    },
    {
      key: 'target',
      label: 'Collection / Record',
      render: (l) => (
        <div className="min-w-0 text-xs">
          <p className="font-mono text-ink-muted">{l.tableName}</p>
          <p className="truncate font-mono text-[11px] text-ink-subtle">{l.recordId}</p>
        </div>
      ),
    },
    {
      key: 'details',
      label: 'Details',
      render: (l) => (
        <span className="block max-w-xs truncate font-mono text-[11px] text-ink-subtle">
          {l.details && Object.keys(l.details).length > 0 ? JSON.stringify(l.details) : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Audit Log"
        description="Read-only, append-only record of administrative actions across OjasKumbh 360."
        actions={
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <div className="grid gap-3 rounded-lg border border-hairline bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            placeholder="User email, UID, record ID..."
            aria-label="Filter audit log by user or record"
            className="w-full rounded-lg border border-hairline bg-ivory/40 py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          aria-label="Filter by action"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs"
        >
          <option value="">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{a.replace('_', ' ')}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs"
        />
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs"
        />
      </div>

      {loading ? (
        <AdminLoadingState label="Loading audit log..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={(l) => l._docId}
          pageSize={25}
          emptyTitle="No audit entries yet"
          emptyDescription="Status changes, content publishing, sponsor toggles, and role edits will be logged automatically."
        />
      )}
    </div>
  );
}
