import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Download, Loader2, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { useAdminSession } from '../../components/admin/AdminGuard';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminNoticeBanner,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../../components/admin/DataTable';
import { DetailDrawer, DrawerField } from '../../components/admin/DetailDrawer';
import { StatusBadge } from '../../components/admin/StatusBadge';
import {
  adminBulkUpdateVolunteerStatus,
  adminUpdateGroupStatus,
  adminUpdateVolunteerNotes,
  adminUpdateVolunteerStatus,
  listParticipantsByGroup,
  listVolunteerApplications,
  listVolunteerGroups,
  type WithDocId,
} from '../../lib/adminRepository';
import {
  ApplicationStatus,
  VolunteerCategory,
  type VolunteerApplication,
  type VolunteerGroup,
  type VolunteerParticipant,
} from '../../types/database';
import {
  buildCsvContent,
  formatDateTime,
  formatShortDate,
  isWithinDateRange,
  toDateMs,
  triggerCsvDownload,
} from '../../utils/adminUtils';

type VolunteerTab = 'all' | 'college' | 'corporate' | 'individual' | 'groups';

function getOrgName(app: VolunteerApplication, groupMap: Map<string, VolunteerGroup>): string {
  if (app.groupId && groupMap.has(app.groupId)) {
    return groupMap.get(app.groupId)!.organizationName;
  }
  const details = app.details ?? {};
  const candidate = details.organizationName ?? details.collegeName ?? details.companyName ?? details.institution;
  return typeof candidate === 'string' ? candidate : '';
}

export function AdminVolunteersPage() {
  const session = useAdminSession();
  const [apps, setApps] = useState<WithDocId<VolunteerApplication>[]>([]);
  const [groups, setGroups] = useState<WithDocId<VolunteerGroup>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'brand' | 'amber'; text: string } | null>(null);

  const [tab, setTab] = useState<VolunteerTab>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeApp, setActiveApp] = useState<WithDocId<VolunteerApplication> | null>(null);
  const [activeGroup, setActiveGroup] = useState<WithDocId<VolunteerGroup> | null>(null);
  const [groupParticipants, setGroupParticipants] = useState<WithDocId<VolunteerParticipant>[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);

  const [draftStatus, setDraftStatus] = useState<ApplicationStatus>(ApplicationStatus.PENDING);
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<
    | { kind: 'single_app'; nextStatus: ApplicationStatus }
    | { kind: 'bulk_app'; nextStatus: ApplicationStatus }
    | { kind: 'group'; nextStatus: ApplicationStatus }
    | { kind: 'export' }
    | null
  >(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appRows, groupRows] = await Promise.all([
        listVolunteerApplications(),
        listVolunteerGroups(),
      ]);
      setApps(appRows);
      setGroups(groupRows);
    } catch {
      setError('Unable to load volunteer records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const groupMap = useMemo(() => {
    const map = new Map<string, VolunteerGroup>();
    for (const g of groups) {
      map.set(g._docId, g);
      map.set(g.referenceId, g);
    }
    return map;
  }, [groups]);

  const orgOptions = useMemo(() => {
    const set = new Set<string>();
    for (const a of apps) {
      const org = getOrgName(a, groupMap);
      if (org) set.add(org);
    }
    for (const g of groups) {
      if (g.organizationName) set.add(g.organizationName);
    }
    return Array.from(set).sort();
  }, [apps, groups, groupMap]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (tab === 'college' && a.category !== VolunteerCategory.COLLEGE) return false;
      if (tab === 'corporate' && a.category !== VolunteerCategory.CORPORATE) return false;
      if (tab === 'individual' && a.category !== VolunteerCategory.INDIVIDUAL) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      const org = getOrgName(a, groupMap);
      if (orgFilter && org !== orgFilter) return false;
      if (!isWithinDateRange(a.createdAt, dateFrom, dateTo)) return false;
      if (q) {
        const hit =
          a.fullName.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.referenceId.toLowerCase().includes(q) ||
          org.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [apps, tab, statusFilter, orgFilter, dateFrom, dateTo, search, groupMap]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (statusFilter && g.status !== statusFilter) return false;
      if (orgFilter && g.organizationName !== orgFilter) return false;
      if (!isWithinDateRange(g.createdAt, dateFrom, dateTo)) return false;
      if (q) {
        const hit =
          g.organizationName.toLowerCase().includes(q) ||
          g.representativeName.toLowerCase().includes(q) ||
          g.email.toLowerCase().includes(q) ||
          g.referenceId.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [groups, statusFilter, orgFilter, dateFrom, dateTo, search]);

  const openAppDrawer = (app: WithDocId<VolunteerApplication>) => {
    setActiveGroup(null);
    setActiveApp(app);
    setDraftStatus(app.status);
    setDraftNotes(app.adminNotes ?? '');
  };

  const openGroupDrawer = async (group: WithDocId<VolunteerGroup>) => {
    setActiveApp(null);
    setActiveGroup(group);
    setDraftStatus(group.status);
    setGroupParticipants([]);
    setLoadingParticipants(true);
    try {
      const list = await listParticipantsByGroup(group._docId);
      setGroupParticipants(list);
    } catch {
      setGroupParticipants([]);
    } finally {
      setLoadingParticipants(false);
    }
  };

  const handleToggleSelect = (key: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleToggleSelectAll = (keys: string[], selectAll: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (selectAll) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  };

  const handleSaveNotesOnly = async () => {
    if (!activeApp || !session.isAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      await adminUpdateVolunteerNotes(activeApp, draftNotes);
      setApps((prev) =>
        prev.map((a) => (a._docId === activeApp._docId ? { ...a, adminNotes: draftNotes.trim() || null } : a)),
      );
      setActiveApp((prev) => (prev ? { ...prev, adminNotes: draftNotes.trim() || null } : null));
      setFeedback({ tone: 'brand', text: `Notes saved for ${activeApp.referenceId}.` });
    } catch {
      setFeedback({ tone: 'amber', text: 'Failed to save internal notes.' });
    } finally {
      setSaving(false);
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmState) return;
    setFeedback(null);

    if (confirmState.kind === 'export') {
      const headers =
        tab === 'groups'
          ? ['Reference ID', 'Type', 'Organization', 'Representative', 'Participants', 'Status']
          : ['Reference ID', 'Name', 'Category', 'Organization', 'Email', 'Status', 'Submitted'];
      const rows =
        tab === 'groups'
          ? filteredGroups.map((g) => [
              g.referenceId,
              g.groupType,
              g.organizationName,
              g.representativeName,
              g.participantCount,
              g.status,
            ])
          : filteredApps.map((a) => [
              a.referenceId,
              a.fullName,
              a.category,
              getOrgName(a, groupMap),
              a.email,
              a.status,
              formatShortDate(a.createdAt),
            ]);
      triggerCsvDownload(
        `ojas360-volunteers-${tab}-${new Date().toISOString().slice(0, 10)}.csv`,
        buildCsvContent(headers, rows),
      );
      setConfirmState(null);
      return;
    }

    setSaving(true);
    try {
      if (confirmState.kind === 'single_app' && activeApp) {
        await adminUpdateVolunteerStatus(
          activeApp,
          confirmState.nextStatus,
          draftNotes,
          session.isAdmin,
        );
        setApps((prev) =>
          prev.map((a) =>
            a._docId === activeApp._docId
              ? {
                  ...a,
                  status: confirmState.nextStatus,
                  adminNotes: session.isAdmin ? draftNotes.trim() || null : a.adminNotes,
                }
              : a,
          ),
        );
        setActiveApp((prev) =>
          prev
            ? {
                ...prev,
                status: confirmState.nextStatus,
                adminNotes: session.isAdmin ? draftNotes.trim() || null : prev.adminNotes,
              }
            : null,
        );
        setFeedback({
          tone: 'brand',
          text: `Updated ${activeApp.referenceId} to ${confirmState.nextStatus.replace('_', ' ')}. Audit log recorded.`,
        });
      } else if (confirmState.kind === 'bulk_app') {
        const targets = apps.filter((a) => selectedIds.has(a._docId));
        const res = await adminBulkUpdateVolunteerStatus(targets, confirmState.nextStatus);
        setSelectedIds(new Set());
        await loadData();
        setFeedback({
          tone: res.failed > 0 ? 'amber' : 'brand',
          text: `Updated ${res.updated} application(s)${res.failed > 0 ? `, ${res.failed} failed` : ''}.`,
        });
      } else if (confirmState.kind === 'group' && activeGroup) {
        await adminUpdateGroupStatus(activeGroup, confirmState.nextStatus);
        setGroups((prev) =>
          prev.map((g) => (g._docId === activeGroup._docId ? { ...g, status: confirmState.nextStatus } : g)),
        );
        setActiveGroup((prev) => (prev ? { ...prev, status: confirmState.nextStatus } : null));
        setFeedback({
          tone: 'brand',
          text: `Updated group ${activeGroup.referenceId} to ${confirmState.nextStatus.replace('_', ' ')}.`,
        });
      }
    } catch {
      setFeedback({ tone: 'amber', text: 'Status update failed. Please check your permissions and retry.' });
    } finally {
      setSaving(false);
      setConfirmState(null);
    }
  };

  const appColumns: DataTableColumn<WithDocId<VolunteerApplication>>[] = [
    {
      key: 'referenceId',
      label: 'Reference',
      sortValue: (a) => a.referenceId,
      render: (a) => <span className="font-mono text-xs text-ink-muted">{a.referenceId}</span>,
    },
    {
      key: 'fullName',
      label: 'Applicant',
      sortValue: (a) => a.fullName,
      render: (a) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{a.fullName}</p>
          <p className="truncate text-xs text-ink-subtle">{a.email}</p>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortValue: (a) => a.category,
      render: (a) => <StatusBadge value={a.category} />,
    },
    {
      key: 'organization',
      label: 'Organization',
      sortValue: (a) => getOrgName(a, groupMap),
      render: (a) => <span className="text-xs text-ink-muted">{getOrgName(a, groupMap) || '—'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (a) => a.status,
      render: (a) => <StatusBadge value={a.status} />,
    },
    {
      key: 'createdAt',
      label: 'Submitted',
      sortValue: (a) => toDateMs(a.createdAt) ?? 0,
      render: (a) => <span className="whitespace-nowrap text-xs text-ink-subtle">{formatShortDate(a.createdAt)}</span>,
    },
  ];

  const groupColumns: DataTableColumn<WithDocId<VolunteerGroup>>[] = [
    {
      key: 'referenceId',
      label: 'Reference',
      sortValue: (g) => g.referenceId,
      render: (g) => <span className="font-mono text-xs text-ink-muted">{g.referenceId}</span>,
    },
    {
      key: 'organizationName',
      label: 'Organization',
      sortValue: (g) => g.organizationName,
      render: (g) => (
        <div>
          <p className="font-medium text-ink">{g.organizationName}</p>
          <p className="text-xs text-ink-subtle">{g.representativeName} ({g.designation})</p>
        </div>
      ),
    },
    {
      key: 'groupType',
      label: 'Type',
      sortValue: (g) => g.groupType,
      render: (g) => <StatusBadge value={g.groupType} />,
    },
    {
      key: 'participantCount',
      label: 'Participants',
      sortValue: (g) => g.participantCount,
      render: (g) => <span className="font-medium tabular-nums">{g.participantCount}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (g) => g.status,
      render: (g) => <StatusBadge value={g.status} />,
    },
    {
      key: 'createdAt',
      label: 'Submitted',
      sortValue: (g) => toDateMs(g.createdAt) ?? 0,
      render: (g) => <span className="whitespace-nowrap text-xs text-ink-subtle">{formatShortDate(g.createdAt)}</span>,
    },
  ];

  const tabs: { id: VolunteerTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: apps.length },
    { id: 'college', label: 'College', count: apps.filter((a) => a.category === VolunteerCategory.COLLEGE).length },
    { id: 'corporate', label: 'Corporate', count: apps.filter((a) => a.category === VolunteerCategory.CORPORATE).length },
    { id: 'individual', label: 'Individual', count: apps.filter((a) => a.category === VolunteerCategory.INDIVIDUAL).length },
    { id: 'groups', label: 'Groups', count: groups.length },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Volunteer Applications"
        description="Review volunteer registrations and group submissions. Status updates sync automatically to application tracking."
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
              onClick={() => setConfirmState({ kind: 'export' })}
              disabled={tab === 'groups' ? filteredGroups.length === 0 : filteredApps.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Filtered CSV
            </button>
          </>
        }
      />

      {feedback && (
        <AdminNoticeBanner tone={feedback.tone} icon={<Check className="h-4 w-4" />}>
          {feedback.text}
        </AdminNoticeBanner>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-hairline pb-3" role="tablist" aria-label="Volunteer category tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setSelectedIds(new Set());
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-brand text-white'
                : 'border border-hairline bg-white text-ink-muted hover:bg-ivory-warm hover:text-ink'
            }`}
          >
            <span>{t.label}</span>
            <span className={`tabular-nums ${tab === t.id ? 'text-white/80' : 'text-ink-subtle'}`}>
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-hairline bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, email, or ref ID..."
            aria-label="Search volunteers"
            className="w-full rounded-lg border border-hairline bg-ivory/40 py-2 pl-9 pr-3 text-xs text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All statuses</option>
          {Object.values(ApplicationStatus).map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ')}</option>
          ))}
        </select>
        <select
          aria-label="Filter by organization"
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All organizations</option>
          {orgOptions.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Submitted from date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
        <input
          type="date"
          aria-label="Submitted to date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-lg border border-hairline bg-ivory/40 px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
      </div>

      {/* Bulk actions bar */}
      {tab !== 'groups' && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand/[0.04] px-4 py-3">
          <span className="text-xs font-semibold text-brand-deep">
            {selectedIds.size} application{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {Object.values(ApplicationStatus).map((nextStatus) => (
              <button
                key={nextStatus}
                type="button"
                onClick={() => setConfirmState({ kind: 'bulk_app', nextStatus })}
                className="rounded-md border border-hairline bg-white px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-ivory-warm"
              >
                Mark {nextStatus.replace('_', ' ')}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2 py-1 text-xs text-ink-muted hover:text-ink"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <AdminLoadingState label="Loading volunteer applications..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      ) : tab === 'groups' ? (
        <DataTable
          rows={filteredGroups}
          columns={groupColumns}
          rowKey={(g) => g._docId}
          onRowClick={(g) => void openGroupDrawer(g)}
          emptyTitle="No volunteer groups yet"
          emptyDescription="College and corporate group registrations will appear here."
        />
      ) : (
        <DataTable
          rows={filteredApps}
          columns={appColumns}
          rowKey={(a) => a._docId}
          onRowClick={openAppDrawer}
          selectable
          selectedKeys={selectedIds}
          onToggleSelect={handleToggleSelect}
          onToggleSelectAll={handleToggleSelectAll}
          emptyTitle="No volunteer applications found"
          emptyDescription="Applications matching your selected tab and filters will appear here."
        />
      )}

      {/* Individual / Application Detail Drawer */}
      <DetailDrawer
        open={Boolean(activeApp)}
        onClose={() => setActiveApp(null)}
        title={activeApp?.fullName ?? ''}
        subtitle={activeApp ? `${activeApp.referenceId} • Submitted ${formatDateTime(activeApp.createdAt)}` : undefined}
        badge={activeApp ? <StatusBadge value={activeApp.status} /> : undefined}
        wide
      >
        {activeApp && (
          <div className="space-y-6">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DrawerField label="Category" value={<StatusBadge value={activeApp.category} />} />
              <DrawerField label="Organization" value={getOrgName(activeApp, groupMap) || '—'} />
              <DrawerField label="Email" value={activeApp.email} />
              <DrawerField label="Phone" value={activeApp.phone} />
              <DrawerField label="Preferred Dates" value={activeApp.preferredDates || 'Unspecified'} />
              <DrawerField label="Availability" value={activeApp.availability || 'Unspecified'} />
              <DrawerField label="Skills" value={activeApp.skills?.join(', ') || 'None listed'} />
              <DrawerField label="Languages" value={activeApp.languages?.join(', ') || 'None listed'} />
              <div className="sm:col-span-2">
                <DrawerField label="Interests" value={activeApp.interests?.join(', ') || 'None listed'} />
              </div>
              {activeApp.details && Object.keys(activeApp.details).length > 0 && (
                <div className="sm:col-span-2 rounded-lg border border-hairline bg-ivory/50 p-3.5">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    Additional Submitted Details
                  </p>
                  <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {Object.entries(activeApp.details).map(([k, v]) => (
                      <DrawerField
                        key={k}
                        label={k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
                        value={typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}
                      />
                    ))}
                  </dl>
                </div>
              )}
            </dl>

            <div className="space-y-4 border-t border-hairline pt-5">
              <div>
                <label htmlFor="vol-status" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Update Status
                </label>
                <div className="flex flex-wrap gap-2">
                  <select
                    id="vol-status"
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as ApplicationStatus)}
                    className="rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  >
                    {Object.values(ApplicationStatus).map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={saving || draftStatus === activeApp.status}
                    onClick={() => setConfirmState({ kind: 'single_app', nextStatus: draftStatus })}
                    className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-40"
                  >
                    Update Status
                  </button>
                </div>
              </div>

              {session.isAdmin && (
                <div>
                  <label htmlFor="vol-notes" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                    Internal Admin Notes
                  </label>
                  <textarea
                    id="vol-notes"
                    rows={3}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Internal review notes (never shown to applicants)..."
                    className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveNotesOnly()}
                    className="mt-2 inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-ivory-warm disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Notes
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Group Detail Drawer */}
      <DetailDrawer
        open={Boolean(activeGroup)}
        onClose={() => setActiveGroup(null)}
        title={activeGroup?.organizationName ?? ''}
        subtitle={activeGroup ? `${activeGroup.referenceId} • Submitted ${formatDateTime(activeGroup.createdAt)}` : undefined}
        badge={activeGroup ? <StatusBadge value={activeGroup.status} /> : undefined}
        wide
      >
        {activeGroup && (
          <div className="space-y-6">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DrawerField label="Group Type" value={<StatusBadge value={activeGroup.groupType} />} />
              <DrawerField label="Participant Count" value={activeGroup.participantCount} />
              <DrawerField label="Representative" value={activeGroup.representativeName} />
              <DrawerField label="Designation" value={activeGroup.designation} />
              <DrawerField label="Email" value={activeGroup.email} />
              <DrawerField label="Phone" value={activeGroup.phone} />
            </dl>

            {session.isAdmin && (
              <div className="border-t border-hairline pt-4">
                <label htmlFor="grp-status" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Update Group Status
                </label>
                <div className="flex flex-wrap gap-2">
                  <select
                    id="grp-status"
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as ApplicationStatus)}
                    className="rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  >
                    {Object.values(ApplicationStatus).map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={saving || draftStatus === activeGroup.status}
                    onClick={() => setConfirmState({ kind: 'group', nextStatus: draftStatus })}
                    className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-40"
                  >
                    Update Group Status
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-hairline pt-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Participants ({groupParticipants.length})
              </h3>
              {loadingParticipants ? (
                <p className="text-xs text-ink-muted">Loading participants...</p>
              ) : groupParticipants.length === 0 ? (
                <p className="rounded-lg border border-dashed border-hairline bg-ivory/50 px-4 py-6 text-center text-xs text-ink-subtle">
                  No individual participant rows attached to this group yet.
                </p>
              ) : (
                <div className="divide-y divide-hairline rounded-lg border border-hairline bg-white">
                  {groupParticipants.map((p) => (
                    <div key={p._docId} className="px-4 py-3 text-xs">
                      <p className="font-medium text-ink">{p.fullName}</p>
                      <p className="text-ink-subtle">{p.email} &bull; {p.phone}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(confirmState)}
        loading={saving}
        title={
          confirmState?.kind === 'export'
            ? 'Export Filtered Volunteer Data (CSV)'
            : confirmState?.kind === 'bulk_app'
              ? `Update ${selectedIds.size} Application(s)?`
              : 'Confirm Status Change'
        }
        description={
          confirmState?.kind === 'export'
            ? 'This CSV contains minimal necessary applicant fields from your current filter.'
            : confirmState?.kind === 'bulk_app'
              ? `All selected applications will be marked "${confirmState.nextStatus.replace('_', ' ')}" and logged to the audit trail.`
              : confirmState
                ? `This will update the status to "${confirmState.nextStatus.replace('_', ' ')}" and record an entry in the audit log.`
                : ''
        }
        confirmLabel={confirmState?.kind === 'export' ? 'Download CSV' : 'Confirm Update'}
        onConfirm={() => void executeConfirmAction()}
        onCancel={() => setConfirmState(null)}
      >
        {confirmState?.kind === 'export' && (
          <AdminNoticeBanner tone="amber" icon={<ShieldAlert className="h-4 w-4" />}>
            Personal data warning: Handle exported volunteer contact details confidentially and remove local files after review.
          </AdminNoticeBanner>
        )}
      </ConfirmDialog>
    </div>
  );
}
