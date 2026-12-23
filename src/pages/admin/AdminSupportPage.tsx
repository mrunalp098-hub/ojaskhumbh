import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Loader2, RefreshCw, Search } from 'lucide-react';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminNoticeBanner,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { DataTable, type DataTableColumn } from '../../components/admin/DataTable';
import { DetailDrawer, DrawerField } from '../../components/admin/DetailDrawer';
import { StatusBadge } from '../../components/admin/StatusBadge';
import {
  adminUpdateAssistanceRequest,
  listAssistanceRequests,
  type WithDocId,
} from '../../lib/adminRepository';
import {
  AssistanceStatus,
  AssistanceType,
  type AssistanceRequest,
} from '../../types/database';
import { formatDateTime, formatShortDate, toDateMs } from '../../utils/adminUtils';

export function AdminSupportPage() {
  const [items, setItems] = useState<WithDocId<AssistanceRequest>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [active, setActive] = useState<WithDocId<AssistanceRequest> | null>(null);
  const [draftStatus, setDraftStatus] = useState<AssistanceStatus>(AssistanceStatus.OPEN);
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listAssistanceRequests();
      setItems(rows);
    } catch {
      setError('Unable to load assistance requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((r) => {
        if (typeFilter && r.type !== typeFilter) return false;
        if (statusFilter && r.status !== statusFilter) return false;
        if (q) {
          const hit =
            r.name.toLowerCase().includes(q) ||
            r.email.toLowerCase().includes(q) ||
            r.referenceId.toLowerCase().includes(q) ||
            r.message.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Visually prioritize open missing_person reports at the top
        const aPriority = a.type === AssistanceType.MISSING_PERSON && a.status !== AssistanceStatus.RESOLVED ? 0 : 1;
        const bPriority = b.type === AssistanceType.MISSING_PERSON && b.status !== AssistanceStatus.RESOLVED ? 0 : 1;
        if (aPriority !== bPriority) return aPriority - bPriority;
        return (toDateMs(b.createdAt) ?? 0) - (toDateMs(a.createdAt) ?? 0);
      });
  }, [items, typeFilter, statusFilter, search]);

  const openDrawer = (item: WithDocId<AssistanceRequest>) => {
    setActive(item);
    setDraftStatus(item.status);
    setDraftNotes(item.adminNotes ?? '');
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!active) return;
    setSaving(true);
    setFeedback(null);
    try {
      await adminUpdateAssistanceRequest(active, draftStatus, draftNotes);
      setItems((prev) =>
        prev.map((i) =>
          i._docId === active._docId
            ? { ...i, status: draftStatus, adminNotes: draftNotes.trim() || null }
            : i,
        ),
      );
      setActive((prev) =>
        prev ? { ...prev, status: draftStatus, adminNotes: draftNotes.trim() || null } : null,
      );
      setFeedback(`Updated ${active.referenceId}. Audit log recorded.`);
    } catch {
      setError('Failed to save updates for this request.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<WithDocId<AssistanceRequest>>[] = [
    {
      key: 'referenceId',
      label: 'Reference',
      sortValue: (r) => r.referenceId,
      render: (r) => <span className="font-mono text-xs text-ink-muted">{r.referenceId}</span>,
    },
    {
      key: 'type',
      label: 'Type',
      sortValue: (r) => r.type,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.type === AssistanceType.MISSING_PERSON && (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-700" aria-label="High priority" />
          )}
          <StatusBadge value={r.type} />
        </div>
      ),
    },
    {
      key: 'name',
      label: 'Requester',
      sortValue: (r) => r.name,
      render: (r) => (
        <div className={r.type === AssistanceType.MISSING_PERSON ? 'font-semibold text-red-950' : ''}>
          <p className="font-medium">{r.name}</p>
          <p className="text-xs text-ink-subtle">{r.phone}</p>
        </div>
      ),
    },
    {
      key: 'message',
      label: 'Summary',
      render: (r) => <p className="max-w-xs truncate text-xs text-ink-muted">{r.message}</p>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: 'createdAt',
      label: 'Submitted',
      sortValue: (r) => toDateMs(r.createdAt) ?? 0,
      render: (r) => <span className="whitespace-nowrap text-xs text-ink-subtle">{formatShortDate(r.createdAt)}</span>,
    },
  ];

  const openMissingCount = items.filter(
    (i) =>
      i.type === AssistanceType.MISSING_PERSON &&
      (i.status === AssistanceStatus.OPEN || i.status === AssistanceStatus.IN_PROGRESS),
  ).length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Support & Assistance"
        description="Visitor assistance, lost & found reports, and missing-person inquiries."
        badge={
          openMissingCount > 0 ? (
            <StatusBadge value="missing_person" tone="red" label={`${openMissingCount} high-priority open`} />
          ) : undefined
        }
        actions={
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      <AdminNoticeBanner tone="red" icon={<AlertTriangle className="h-4 w-4 text-red-700" />}>
        <strong>This system does not contact emergency services.</strong> Urgent safety or missing-person cases must be coordinated directly with verified local authorities.
      </AdminNoticeBanner>

      {feedback && (
        <AdminNoticeBanner tone="brand" icon={<Check className="h-4 w-4" />}>
          {feedback}
        </AdminNoticeBanner>
      )}

      <div className="grid gap-3 rounded-lg border border-hairline bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ref, message..."
            aria-label="Search assistance requests"
            className="w-full rounded-lg border border-hairline bg-ivory/40 py-2 pl-9 pr-3 text-xs text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <select
          aria-label="Filter by request type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All types</option>
          {Object.values(AssistanceType).map((t) => (
            <option key={t} value={t}>{t.replace('_', ' ')}</option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All statuses</option>
          {Object.values(AssistanceStatus).map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ')}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <AdminLoadingState label="Loading assistance requests..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={(r) => r._docId}
          onRowClick={openDrawer}
          emptyTitle="No assistance requests"
          emptyDescription="Visitor support, lost & found, and missing-person submissions will appear here."
        />
      )}

      <DetailDrawer
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.name ?? ''}
        subtitle={active ? `${active.referenceId} • Submitted ${formatDateTime(active.createdAt)}` : undefined}
        badge={active ? <StatusBadge value={active.type} /> : undefined}
      >
        {active && (
          <div className="space-y-5">
            {active.type === AssistanceType.MISSING_PERSON && (
              <AdminNoticeBanner tone="red" icon={<AlertTriangle className="h-4 w-4 text-red-700" />}>
                High-priority missing-person submission. This system does not contact emergency services.
              </AdminNoticeBanner>
            )}

            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DrawerField label="Email" value={active.email} />
              <DrawerField label="Phone" value={active.phone} />
              <div className="sm:col-span-2">
                <DrawerField
                  label="Message"
                  value={
                    <p className="whitespace-pre-wrap rounded-lg border border-hairline bg-ivory/50 p-3 text-sm leading-relaxed text-ink">
                      {active.message}
                    </p>
                  }
                />
              </div>
            </dl>

            <div className="space-y-4 border-t border-hairline pt-4">
              <div>
                <label htmlFor="support-status" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Status
                </label>
                <select
                  id="support-status"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as AssistanceStatus)}
                  className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                >
                  {Object.values(AssistanceStatus).map((s) => (
                    <option key={s} value={s}>{s.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="support-notes" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Internal Notes
                </label>
                <textarea
                  id="support-notes"
                  rows={4}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Record coordination updates (internal only)..."
                  className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Status & Notes
              </button>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
