import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  History,
  Printer,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { useAdminSession } from '../../components/admin/AdminGuard';
import { PLATFORM_CONFIG } from '../../data/siteConfig';
import {
  computeLanguageCoverageGaps,
  extractHelpTypeLabel,
  rankVolunteerMatches,
  sanitizeCsvCell,
  type MatchSuggestion,
} from '../../lib/matchingEngine';
import {
  broadcastAnnouncementAction,
  confirmAssignmentAction,
  fetchOperationsSnapshot,
  logExportAuditEvent,
  updateAssistanceStatusAction,
  updateOrganizationStatusAction,
  updateVolunteerStageAction,
} from '../../lib/platformRepository';
import {
  MatchingRequestStatus,
  OrganizationStatus,
  VolunteerVerificationStage,
  type AssignmentRecord,
  type AssistanceRequestExtended,
  type FeedbackRecord,
  type ImmutableAuditEntry,
  type IncidentReport,
  type OrganizationRecord,
  type PlatformAnnouncement,
  type ShiftRecord,
  type VolunteerProfileRecord,
} from '../../types/platform';

type OpsTab =
  | 'matching'
  | 'organizations'
  | 'volunteers'
  | 'shifts'
  | 'incidents'
  | 'announcements'
  | 'audit';

const STATUS_BADGE_MAP: Record<string, string> = {
  verified: 'border-success/40 bg-success/10 text-success',
  approved: 'border-success/40 bg-success/10 text-success',
  completed: 'border-success/40 bg-success/10 text-success',
  assigned: 'border-info/40 bg-info/10 text-info',
  in_progress: 'border-info/40 bg-info/10 text-info',
  checked_in: 'border-info/40 bg-info/10 text-info',
  under_verification: 'border-warning/40 bg-warning/10 text-warning',
  identity_verified: 'border-warning/40 bg-warning/10 text-warning',
  briefing_completed: 'border-warning/40 bg-warning/10 text-warning',
  submitted: 'border-hairline bg-ivory text-ink-muted',
  requested: 'border-warning/50 bg-warning/10 text-warning',
  matching: 'border-warning/50 bg-warning/10 text-warning',
  rejected: 'border-danger/40 bg-danger/10 text-danger',
  escalated: 'border-danger/40 bg-danger/10 text-danger',
  high: 'border-danger/40 bg-danger/10 text-danger',
  critical: 'border-danger bg-danger text-white',
  medium: 'border-warning/40 bg-warning/10 text-warning',
  low: 'border-hairline bg-ivory text-ink-muted',
  cancelled: 'border-hairline bg-ivory text-ink-subtle',
};

function FlatStatusPill({ value }: { value: string }) {
  const cls = STATUS_BADGE_MAP[value] ?? 'border-hairline bg-ivory text-ink-muted';
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {value.replace(/_/g, ' ')}
    </span>
  );
}

export function AdminOperationsPage() {
  const session = useAdminSession();
  const [activeTab, setActiveTab] = useState<OpsTab>('matching');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerProfileRecord[]>([]);
  const [requests, setRequests] = useState<AssistanceRequestExtended[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [auditLog, setAuditLog] = useState<ImmutableAuditEntry[]>([]);

  // Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [orgFilter, setOrgFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');

  // Matching panel
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  // Org rejection / doc note state
  const [orgNoteMap, setOrgNoteMap] = useState<Record<string, string>>({});

  // Export warning modal (uses inline dialog, never native browser dialogs)
  const [showExportWarning, setShowExportWarning] = useState(false);

  // Broadcast announcement state
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<PlatformAnnouncement['audience']>('all');

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await fetchOperationsSnapshot();
      setOrganizations(snap.organizations);
      setVolunteers(snap.volunteers);
      setRequests(snap.requests);
      setAssignments(snap.assignments);
      setIncidents(snap.incidents);
      setShifts(snap.shifts);
      setFeedback(snap.feedback);
      setAnnouncements(snap.announcements);
      setAuditLog(snap.auditLog);
    } catch {
      setError('Unable to load operations data from the backend API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const matchesDateFilter = useCallback(
    (isoDate?: string) => {
      if (!fromDate && !toDate) return true;
      if (!isoDate) return false;
      const day = isoDate.slice(0, 10);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    },
    [fromDate, toDate],
  );

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (!matchesDateFilter(req.date || req.createdAt)) return false;
      if (languageFilter !== 'all' && !req.preferredLanguages.includes(languageFilter as never)) {
        return false;
      }
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      return true;
    });
  }, [requests, matchesDateFilter, languageFilter, statusFilter]);

  const filteredVolunteers = useMemo(() => {
    return volunteers.filter((v) => {
      if (!matchesDateFilter(v.createdAt)) return false;
      if (orgFilter !== 'all' && (v.orgId ?? 'direct') !== orgFilter) return false;
      if (languageFilter !== 'all' && !v.languages.some((l) => l.code === languageFilter)) {
        return false;
      }
      if (statusFilter !== 'all' && v.stage !== statusFilter) return false;
      return true;
    });
  }, [volunteers, matchesDateFilter, orgFilter, languageFilter, statusFilter]);

  const filteredOrgs = useMemo(() => {
    return organizations.filter((org) => {
      if (!matchesDateFilter(org.createdAt)) return false;
      if (orgFilter !== 'all' && org.id !== orgFilter) return false;
      if (statusFilter !== 'all' && org.status !== statusFilter) return false;
      return true;
    });
  }, [organizations, matchesDateFilter, orgFilter, statusFilter]);

  const languageGaps = useMemo(
    () => computeLanguageCoverageGaps(requests, volunteers),
    [requests, volunteers],
  );

  const allLanguageCodes = useMemo(() => {
    const set = new Set<string>();
    for (const r of requests) for (const l of r.preferredLanguages) set.add(l);
    for (const v of volunteers) for (const l of v.languages) set.add(l.code);
    return Array.from(set).sort();
  }, [requests, volunteers]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) ?? null,
    [requests, selectedRequestId],
  );

  const matchSuggestions: MatchSuggestion[] = useMemo(() => {
    if (!selectedRequest) return [];
    return rankVolunteerMatches(selectedRequest, volunteers, 8);
  }, [selectedRequest, volunteers]);

  const unmatchedRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === MatchingRequestStatus.REQUESTED ||
          r.status === MatchingRequestStatus.MATCHING,
      ),
    [requests],
  );

  const escalatedCount = useMemo(
    () =>
      requests.filter((r) => r.status === MatchingRequestStatus.ESCALATED).length +
      incidents.filter((i) => i.status === 'open').length,
    [requests, incidents],
  );

  const avgFeedbackScore = useMemo(() => {
    if (feedback.length === 0) return null;
    const total = feedback.reduce((sum, item) => sum + item.rating, 0);
    return (total / feedback.length).toFixed(1);
  }, [feedback]);

  const orgNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const org of organizations) map.set(org.id, org.name);
    return map;
  }, [organizations]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLog;
    return auditLog.filter(
      (entry) =>
        entry.action.toLowerCase().includes(q) ||
        entry.entityType.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.actorRole.toLowerCase().includes(q),
    );
  }, [auditLog, auditSearch]);

  const handleOrgDecision = async (orgId: string, status: OrganizationStatus) => {
    const note = (orgNoteMap[orgId] ?? '').trim();
    if (status === OrganizationStatus.REJECTED && note.length < 5) {
      setActionBanner({
        kind: 'error',
        text: 'Please provide a clear rejection reason (minimum 5 characters) before rejecting an organization.',
      });
      return;
    }
    setBusyId(orgId);
    setActionBanner(null);
    try {
      await updateOrganizationStatusAction({
        orgId,
        status,
        rejectionReason: status === OrganizationStatus.REJECTED ? note : undefined,
        documentRequestNote:
          status === OrganizationStatus.UNDER_VERIFICATION && note ? note : undefined,
        actorUid: session.userId,
        actorRole: session.role,
      });
      setOrgNoteMap((prev) => ({ ...prev, [orgId]: '' }));
      setActionBanner({
        kind: 'success',
        text: `Organization status updated to ${status.replace(/_/g, ' ')}. Action recorded in immutable audit log.`,
      });
      await loadSnapshot();
    } catch (err) {
      setActionBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update organization status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleVolunteerStage = async (volunteerId: string, stage: VolunteerVerificationStage) => {
    setBusyId(volunteerId);
    setActionBanner(null);
    try {
      const result = await updateVolunteerStageAction({
        volunteerId,
        stage,
        actorUid: session.userId,
        actorRole: session.role,
      });
      const idMsg = result.digitalId ? ` Digital ID ${result.digitalId.volunteerCode} issued.` : '';
      setActionBanner({
        kind: 'success',
        text: `Volunteer stage updated to ${stage.replace(/_/g, ' ')}.${idMsg}`,
      });
      await loadSnapshot();
    } catch (err) {
      setActionBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update volunteer stage.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmMatch = async (requestId: string, suggestion: MatchSuggestion) => {
    setBusyId(`${requestId}-${suggestion.volunteerId}`);
    setActionBanner(null);
    try {
      await confirmAssignmentAction({
        requestId,
        volunteerId: suggestion.volunteerId,
        matchScore: suggestion.score,
        actorUid: session.userId,
        actorRole: session.role,
      });
      setSelectedRequestId(null);
      setActionBanner({
        kind: 'success',
        text: `Assigned volunteer ${suggestion.volunteerCode} after human review. Audit entry created.`,
      });
      await loadSnapshot();
    } catch (err) {
      setActionBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to confirm volunteer assignment.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceRequestStatus = async (
    requestId: string,
    nextStatus: MatchingRequestStatus,
  ) => {
    setBusyId(`${requestId}-${nextStatus}`);
    setActionBanner(null);
    try {
      await updateAssistanceStatusAction({
        requestId,
        status: nextStatus,
        actorUid: session.userId,
        actorRole: session.role,
      });
      setActionBanner({
        kind: 'success',
        text: `Updated request ${requestId} to ${nextStatus.replace('_', ' ')} and synced the visitor tracker.`,
      });
      await loadSnapshot();
    } catch (err) {
      setActionBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update request status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = async () => {
    setShowExportWarning(false);
    // PII-minimized summary: excludes visitor/volunteer emails, phones, and emergency contacts
    const headers = [
      'Record Type',
      'Reference / Code',
      'Status / Stage',
      'Organization',
      'Languages',
      'Date',
      'Public Location',
    ];
    const rows: string[][] = [
      ...filteredRequests.map((r) => [
        'assistance_request',
        r.referenceId,
        r.status,
        '',
        r.preferredLanguages.join('; '),
        r.date,
        r.location,
      ]),
      ...filteredVolunteers.map((v) => [
        'volunteer',
        v.volunteerCode,
        v.stage,
        v.orgId ? (orgNameById.get(v.orgId) ?? v.orgId) : 'Direct (18+)',
        v.languages.map((l) => l.code).join('; '),
        v.createdAt.slice(0, 10),
        v.city,
      ]),
      ...filteredOrgs.map((o) => [
        'organization',
        o.orgCode,
        o.status,
        o.name,
        '',
        o.createdAt.slice(0, 10),
        o.address,
      ]),
    ];

    const csv = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ojas360-operations-minimized-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    await logExportAuditEvent({
      actorUid: session.userId,
      actorRole: session.role,
      entityType: 'operations_csv',
      summary: `Exported PII-minimized CSV (${rows.length} rows).`,
    });
    setActionBanner({
      kind: 'success',
      text: `Exported ${rows.length} PII-minimized records. Emails, phones, and emergency contacts are excluded.`,
    });
    void loadSnapshot();
  };

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 3 || annBody.trim().length < 5) {
      setActionBanner({
        kind: 'error',
        text: 'Please enter a short announcement title and message body.',
      });
      return;
    }
    setBusyId('announcement');
    setActionBanner(null);
    try {
      await broadcastAnnouncementAction({
        title: annTitle.trim(),
        body: annBody.trim(),
        audience: annAudience,
        actorUid: session.userId,
        actorRole: session.role,
      });
      setAnnTitle('');
      setAnnBody('');
      setActionBanner({ kind: 'success', text: 'Announcement published and logged.' });
      await loadSnapshot();
    } catch (err) {
      setActionBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to publish announcement.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{ id: OpsTab; label: string; icon: typeof Users; count?: number }> = [
    { id: 'matching', label: 'Matching & Requests', icon: Users, count: unmatchedRequests.length },
    { id: 'organizations', label: 'Organizations', icon: Building2, count: organizations.length },
    { id: 'volunteers', label: 'Volunteers', icon: UserCheck, count: volunteers.length },
    { id: 'shifts', label: 'Shifts & Language Gaps', icon: FileText, count: shifts.length },
    { id: 'incidents', label: 'Incidents & Feedback', icon: ShieldAlert, count: incidents.length },
    { id: 'announcements', label: 'Announcements', icon: Bell, count: announcements.length },
    { id: 'audit', label: 'Audit Log', icon: History, count: auditLog.length },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Operations Command Center"
        description={`${PLATFORM_CONFIG.platformStatus} — human-in-the-loop matching, org verification, shift roster, and safeguarding oversight. Region target: ${PLATFORM_CONFIG.deploymentRegion}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-medium text-ink hover:bg-ivory"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Summary
            </button>
            <button
              type="button"
              onClick={() => setShowExportWarning(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-medium text-ink hover:bg-ivory"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV (Minimized)
            </button>
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      {/* Export warning confirmation (inline modal) */}
      {showExportWarning && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Export data handling warning"
          className="rounded-lg border border-warning bg-ivory p-4 print:hidden"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <div className="text-xs text-ink">
                <p className="font-semibold">Sensitive Data Handling Notice</p>
                <p className="mt-0.5 text-ink-muted">
                  This CSV export is PII-minimized (no emails, phones, addresses, or emergency contacts). It will be logged in the immutable audit log. Confirm to download.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowExportWarning(false)}
                className="rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-ivory"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                className="rounded-lg bg-saffron px-3 py-1.5 text-xs font-semibold text-ink hover:bg-saffron-deep"
              >
                Confirm &amp; Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pilot transparency notice */}
      <div className="rounded-lg border border-info/30 bg-white px-4 py-3 text-xs text-ink">
        <span className="font-semibold text-info">Pilot API Mode:</span>{' '}
        <span className="text-ink-muted">
          Operations actions run against the server-side pilot API (<code className="font-mono text-[11px]">/api/platform/*</code>) mirroring the locked-down Cloud Functions in <code className="font-mono text-[11px]">functions/</code>. Production Firestore rules deny direct client writes to all institutional workflow collections.
        </span>
      </div>

      {actionBanner && (
        <div
          role={actionBanner.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            actionBanner.kind === 'error'
              ? 'border-danger/40 bg-white text-danger'
              : 'border-success/40 bg-white text-success'
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-ink-muted hover:text-ink"
            aria-label="Dismiss notice"
          >
            &times;
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-hairline bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Organizations
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-brand-deep">
            {organizations.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {organizations.filter((o) => o.status === OrganizationStatus.VERIFIED).length} verified &middot;{' '}
            {organizations.filter((o) => o.status !== OrganizationStatus.VERIFIED && o.status !== OrganizationStatus.REJECTED).length} pending
          </p>
        </div>

        <div className="rounded-lg border border-hairline bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Volunteers (18+)
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-brand-deep">
            {volunteers.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {volunteers.filter((v) => v.stage === VolunteerVerificationStage.APPROVED).length} approved &middot;{' '}
            {volunteers.filter((v) => v.stage !== VolunteerVerificationStage.APPROVED && v.stage !== VolunteerVerificationStage.REJECTED).length} in verification
          </p>
        </div>

        <div
          className={`rounded-lg border p-4 ${
            unmatchedRequests.length > 0
              ? 'border-warning bg-ivory'
              : 'border-hairline bg-white'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Unmatched Open Requests
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-warning">
            {unmatchedRequests.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {assignments.length} active/completed assignments
          </p>
        </div>

        <div
          className={`rounded-lg border p-4 ${
            escalatedCount > 0 ? 'border-danger bg-white' : 'border-hairline bg-white'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Escalations &amp; Incidents
          </p>
          <p
            className={`mt-1 font-serif text-3xl font-semibold ${
              escalatedCount > 0 ? 'text-danger' : 'text-brand-deep'
            }`}
          >
            {escalatedCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {avgFeedbackScore ? `Avg feedback ${avgFeedbackScore}/5` : 'No feedback scores yet'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-hairline bg-white p-4 print:hidden">
        <div>
          <label htmlFor="ops-from" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            From Date
          </label>
          <input
            id="ops-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
          />
        </div>
        <div>
          <label htmlFor="ops-to" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            To Date
          </label>
          <input
            id="ops-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
          />
        </div>
        <div>
          <label htmlFor="ops-lang" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Language
          </label>
          <select
            id="ops-lang"
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
          >
            <option value="all">All languages</option>
            {allLanguageCodes.map((code) => (
              <option key={code} value={code}>
                {code.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ops-org" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Organization
          </label>
          <select
            id="ops-org"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
          >
            <option value="all">All organizations</option>
            <option value="direct">Direct (18+)</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ops-status" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Status / Stage
          </label>
          <select
            id="ops-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
          >
            <option value="all">All statuses</option>
            <option value="submitted">submitted</option>
            <option value="under_verification">under_verification</option>
            <option value="verified">verified</option>
            <option value="identity_verified">identity_verified</option>
            <option value="briefing_completed">briefing_completed</option>
            <option value="approved">approved</option>
            <option value="requested">requested</option>
            <option value="matching">matching</option>
            <option value="assigned">assigned</option>
            <option value="escalated">escalated</option>
            <option value="rejected">rejected</option>
          </select>
        </div>
        {(fromDate || toDate || languageFilter !== 'all' || orgFilter !== 'all' || statusFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setFromDate('');
              setToDate('');
              setLanguageFilter('all');
              setOrgFilter('all');
              setStatusFilter('all');
            }}
            className="rounded-lg border border-hairline px-3 py-1.5 text-xs text-ink-muted hover:bg-ivory"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Operations sections"
        className="flex flex-wrap gap-2 border-b border-hairline pb-3 print:hidden"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border-brand bg-brand text-white'
                  : 'border-hairline bg-white text-ink hover:bg-ivory'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    active ? 'bg-saffron text-ink' : 'bg-ivory text-ink-muted'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <AdminLoadingState label="Loading live operations console..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadSnapshot()} />
      ) : (
        <div className="space-y-6">
          {/* MATCHING & REQUESTS */}
          {activeTab === 'matching' && (
            <div className="grid gap-6 xl:grid-cols-5">
              <div className="space-y-3 xl:col-span-3">
                <h2 className="font-serif text-xl font-semibold text-brand-deep">
                  Visitor Assistance Requests
                </h2>
                {filteredRequests.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-hairline bg-white p-8 text-center text-sm text-ink-muted">
                    No assistance requests match the active filters yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredRequests.map((req) => {
                      const isUnmatched =
                        req.status === MatchingRequestStatus.REQUESTED ||
                        req.status === MatchingRequestStatus.MATCHING;
                      const isSelected = selectedRequestId === req.id;
                      return (
                        <article
                          key={req.id}
                          className={`rounded-lg border p-4 ${
                            isSelected
                              ? 'border-brand bg-white'
                              : isUnmatched
                                ? 'border-warning bg-ivory'
                                : 'border-hairline bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-brand-deep">
                                  {req.referenceId}
                                </span>
                                <FlatStatusPill value={req.status} />
                                {isUnmatched && (
                                  <span className="rounded-lg border border-warning/40 bg-warning/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-warning">
                                    Needs Match
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-1.5 text-sm font-semibold text-ink">
                                {extractHelpTypeLabel(req.helpType)} &middot; {req.location}
                              </h3>
                              <p className="mt-1 text-xs text-ink-muted">
                                Visitor: {req.visitorFirstName} &middot; Group: {req.groupSize} &middot; Date: {req.date} ({req.timeWindow})
                              </p>
                              <p className="mt-1 text-xs text-ink-muted">
                                Languages: {req.preferredLanguages.map((l) => l.toUpperCase()).join(', ')}
                              </p>
                              {req.travelDetails && (
                                <p className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-info/30 bg-ivory px-2 py-0.5 text-[11px] font-medium text-brand">
                                  {req.travelDetails.nationality && (
                                    <span>{req.travelDetails.nationality}</span>
                                  )}
                                  {req.travelDetails.arrivalMode && (
                                    <span className="uppercase">{req.travelDetails.arrivalMode}</span>
                                  )}
                                  {req.travelDetails.flightOrTrainNumber && (
                                    <span className="font-mono">{req.travelDetails.flightOrTrainNumber}</span>
                                  )}
                                  {req.travelDetails.arrivalHub && (
                                    <span>&middot; {req.travelDetails.arrivalHub}</span>
                                  )}
                                  {req.travelDetails.visaExpiryDate && (
                                    <span className="text-ink-muted">
                                      &middot; Visa exp: {req.travelDetails.visaExpiryDate}
                                    </span>
                                  )}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const link = `${window.location.origin}/assistance/track?ref=${encodeURIComponent(req.referenceId)}`;
                                  void navigator.clipboard?.writeText(link);
                                  setActionBanner({
                                    kind: 'success',
                                    text: `Copied visitor tracking link for ${req.referenceId}.`,
                                  });
                                }}
                                className="rounded-lg border border-hairline bg-ivory px-2.5 py-1 text-[11px] font-semibold text-brand hover:border-brand cursor-pointer"
                              >
                                Copy Tracking Link
                              </button>
                              {req.assignedVolunteerCode && (
                                <a
                                  href={`/verify/${encodeURIComponent(req.assignedVolunteerCode)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg border border-brand bg-ivory px-2.5 py-1 font-mono text-[11px] font-semibold text-brand hover:bg-brand hover:text-white"
                                >
                                  {req.assignedVolunteerFirstName || 'Volunteer'} ({req.assignedVolunteerCode})
                                </a>
                              )}
                              {isUnmatched && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedRequestId(req.id)}
                                  className="rounded-lg bg-saffron px-3 py-1.5 text-xs font-semibold text-ink hover:bg-saffron-hover cursor-pointer"
                                >
                                  Suggest Matches
                                </button>
                              )}
                              {req.status === MatchingRequestStatus.ASSIGNED && (
                                <button
                                  type="button"
                                  disabled={busyId === `${req.id}-in_progress`}
                                  onClick={() =>
                                    void handleAdvanceRequestStatus(
                                      req.id,
                                      MatchingRequestStatus.IN_PROGRESS,
                                    )
                                  }
                                  className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-deep disabled:opacity-50"
                                >
                                  Mark In Progress
                                </button>
                              )}
                              {(req.status === MatchingRequestStatus.ASSIGNED ||
                                req.status === MatchingRequestStatus.IN_PROGRESS) && (
                                <button
                                  type="button"
                                  disabled={busyId === `${req.id}-completed`}
                                  onClick={() =>
                                    void handleAdvanceRequestStatus(
                                      req.id,
                                      MatchingRequestStatus.COMPLETED,
                                    )
                                  }
                                  className="rounded-lg border border-success bg-success px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                                >
                                  Mark Completed
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="xl:col-span-2">
                <div className="rounded-lg border border-hairline bg-white p-5">
                  <h2 className="font-serif text-lg font-semibold text-brand-deep">
                    Human-in-the-Loop Matching
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Weighted suggestions consider language (40 pts), activity (25 pts), date (20 pts), location (10 pts), and workload (5 pts). Only 18+ approved volunteers appear. Final assignment always requires staff confirmation.
                  </p>

                  {!selectedRequest ? (
                    <div className="mt-5 rounded-lg border border-dashed border-hairline bg-ivory p-6 text-center text-xs text-ink-muted">
                      Select an unmatched request and click &ldquo;Suggest Matches&rdquo; to review ranked volunteers.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-lg border border-hairline bg-ivory p-3 text-xs">
                        <p className="font-semibold text-brand-deep">
                          Matching {selectedRequest.referenceId}
                        </p>
                        <p className="mt-0.5 text-ink-muted">
                          {extractHelpTypeLabel(selectedRequest.helpType)} &middot; {selectedRequest.date} &middot; {selectedRequest.preferredLanguages.join(', ').toUpperCase()}
                        </p>
                      </div>

                      {matchSuggestions.length === 0 ? (
                        <div className="rounded-lg border border-warning/40 bg-ivory p-4 text-xs text-warning">
                          No approved 18+ volunteers are available yet. Approve volunteers in the Volunteers tab first.
                        </div>
                      ) : (
                        matchSuggestions.map((s) => (
                          <div
                            key={s.volunteerId}
                            className="rounded-lg border border-hairline bg-white p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-ink">
                                  {s.volunteerFirstName}{' '}
                                  <span className="font-mono text-xs text-ink-muted">
                                    ({s.volunteerCode})
                                  </span>
                                </p>
                                <p className="mt-0.5 text-xs text-ink-muted">
                                  {s.orgId ? (orgNameById.get(s.orgId) ?? s.orgId) : 'Direct (18+)'} &middot; Active load: {s.workload}
                                </p>
                              </div>
                              <span className="rounded-lg border border-brand bg-brand px-2 py-0.5 text-xs font-semibold text-white">
                                {s.score}/{s.maxScore}
                              </span>
                            </div>
                            <p className="mt-2 text-[11px] text-ink-muted">
                              {s.reasons.length > 0 ? s.reasons.join(' · ') : 'Baseline approved volunteer'}
                            </p>
                            <button
                              type="button"
                              disabled={busyId === `${selectedRequest.id}-${s.volunteerId}`}
                              onClick={() => void handleConfirmMatch(selectedRequest.id, s)}
                              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Confirm Assignment
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ORGANIZATIONS */}
          {activeTab === 'organizations' && (
            <div className="space-y-3">
              <h2 className="font-serif text-xl font-semibold text-brand-deep">
                Registered Organizations
              </h2>
              {filteredOrgs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-hairline bg-white p-8 text-center text-sm text-ink-muted">
                  No organizations match the current filters.
                </div>
              ) : (
                filteredOrgs.map((org) => (
                  <article
                    key={org.id}
                    className="rounded-lg border border-hairline bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif text-lg font-semibold text-ink">{org.name}</h3>
                          <span className="font-mono text-xs text-ink-muted">{org.orgCode}</span>
                          <FlatStatusPill value={org.status} />
                          {org.domain && (
                            <span className="rounded-lg border border-success/40 bg-success/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-success">
                              {org.domain}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-ink-muted">
                          Type: {org.type} &middot; Address: {org.address} &middot; Coordinator: {org.representativeName} ({org.officialEmail})
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Capacity: {org.volunteerCapacity} volunteers &middot; Dates: {org.preferredDates}
                        </p>
                        {org.rejectionReason && (
                          <p className="mt-2 rounded-lg border border-danger/40 bg-ivory px-3 py-1.5 text-xs text-danger">
                            Rejection reason: {org.rejectionReason}
                          </p>
                        )}
                        {org.documentRequestNote && (
                          <p className="mt-2 rounded-lg border border-warning/40 bg-ivory px-3 py-1.5 text-xs text-warning">
                            Requested docs: {org.documentRequestNote}
                          </p>
                        )}
                      </div>

                      <div className="w-full max-w-sm space-y-2 print:hidden">
                        <input
                          type="text"
                          value={orgNoteMap[org.id] ?? ''}
                          onChange={(e) =>
                            setOrgNoteMap((prev) => ({ ...prev, [org.id]: e.target.value }))
                          }
                          placeholder="Rejection reason or doc request note..."
                          className="w-full rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyId === org.id}
                            onClick={() =>
                              void handleOrgDecision(org.id, OrganizationStatus.UNDER_VERIFICATION)
                            }
                            className="rounded-lg border border-warning px-3 py-1.5 text-xs font-medium text-warning hover:bg-ivory disabled:opacity-50"
                          >
                            Request Docs / Review
                          </button>
                          <button
                            type="button"
                            disabled={busyId === org.id}
                            onClick={() => void handleOrgDecision(org.id, OrganizationStatus.VERIFIED)}
                            className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Verify
                          </button>
                          <button
                            type="button"
                            disabled={busyId === org.id}
                            onClick={() => void handleOrgDecision(org.id, OrganizationStatus.REJECTED)}
                            className="inline-flex items-center gap-1 rounded-lg bg-danger px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* VOLUNTEERS */}
          {activeTab === 'volunteers' && (
            <div className="space-y-3">
              <h2 className="font-serif text-xl font-semibold text-brand-deep">
                Volunteer Verification Pipeline
              </h2>
              <p className="text-xs text-ink-muted">
                Background/police verification hook: {PLATFORM_CONFIG.backgroundVerificationEnabled ? 'Enabled' : 'Configurable (not connected to external provider in pilot)'}. Approving a volunteer issues a public-safe QR Digital ID showing only name, organization, status, and validity.
              </p>
              {filteredVolunteers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-hairline bg-white p-8 text-center text-sm text-ink-muted">
                  No volunteers match the current filters.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-hairline bg-white">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-hairline bg-ivory text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th className="px-4 py-3">Volunteer</th>
                        <th className="px-4 py-3">Organization</th>
                        <th className="px-4 py-3">Languages</th>
                        <th className="px-4 py-3">Briefing</th>
                        <th className="px-4 py-3">Stage</th>
                        <th className="px-4 py-3 print:hidden">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {filteredVolunteers.map((v) => (
                        <tr key={v.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{v.firstName}</p>
                            <p className="font-mono text-[11px] text-ink-muted">{v.volunteerCode}</p>
                          </td>
                          <td className="px-4 py-3 text-ink-muted">
                            {v.orgId ? (orgNameById.get(v.orgId) ?? v.orgId) : 'Direct (18+)'}
                          </td>
                          <td className="px-4 py-3 text-ink-muted">
                            {v.languages.map((l) => `${l.code.toUpperCase()} (${l.proficiency})`).join(', ')}
                          </td>
                          <td className="px-4 py-3 text-ink-muted">
                            {v.briefingCompleted ? `Passed (${v.briefingScore}%)` : 'Pending'}
                          </td>
                          <td className="px-4 py-3">
                            <FlatStatusPill value={v.stage} />
                          </td>
                          <td className="px-4 py-3 print:hidden">
                            <div className="flex flex-wrap gap-1.5">
                              {v.stage === VolunteerVerificationStage.SUBMITTED && (
                                <button
                                  type="button"
                                  disabled={busyId === v.id}
                                  onClick={() =>
                                    void handleVolunteerStage(
                                      v.id,
                                      VolunteerVerificationStage.IDENTITY_VERIFIED,
                                    )
                                  }
                                  className="rounded-lg border border-warning px-2.5 py-1 font-medium text-warning hover:bg-ivory disabled:opacity-50"
                                >
                                  Verify ID
                                </button>
                              )}
                              {v.stage !== VolunteerVerificationStage.APPROVED &&
                                v.stage !== VolunteerVerificationStage.REJECTED && (
                                  <button
                                    type="button"
                                    disabled={busyId === v.id}
                                    onClick={() =>
                                      void handleVolunteerStage(
                                        v.id,
                                        VolunteerVerificationStage.APPROVED,
                                      )
                                    }
                                    className="rounded-lg bg-success px-2.5 py-1 font-medium text-white disabled:opacity-50"
                                  >
                                    Approve &amp; Issue QR
                                  </button>
                                )}
                              {v.stage !== VolunteerVerificationStage.REJECTED && (
                                <button
                                  type="button"
                                  disabled={busyId === v.id}
                                  onClick={() =>
                                    void handleVolunteerStage(
                                      v.id,
                                      VolunteerVerificationStage.REJECTED,
                                    )
                                  }
                                  className="rounded-lg border border-danger px-2.5 py-1 font-medium text-danger hover:bg-ivory disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SHIFTS & LANGUAGE COVERAGE GAPS */}
          {activeTab === 'shifts' && (
            <div className="space-y-6">
              <div className="rounded-lg border border-hairline bg-white p-5">
                <h2 className="font-serif text-lg font-semibold text-brand-deep">
                  Language Coverage Gaps (Demand vs Approved Volunteers)
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Flat solid comparison of open visitor request languages against approved 18+ volunteers.
                </p>
                {languageGaps.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-dashed border-hairline bg-ivory p-8 text-center text-xs text-ink-muted">
                    No active language demand or approved volunteers recorded yet.
                  </div>
                ) : (
                  <div className="mt-4 h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={languageGaps}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                        <XAxis dataKey="language" tick={{ fontSize: 11, fill: '#0A0D12' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#0A0D12' }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="requestedCount" name="Requested" fill="#0B2545" />
                        <Bar dataKey="availableVolunteers" name="Available Volunteers" fill="#F97316" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-hairline bg-white p-5">
                <h2 className="font-serif text-lg font-semibold text-brand-deep">
                  Scheduled Shift Roster
                </h2>
                {shifts.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-muted">
                    No shifts scheduled yet. Verified organizations can schedule shifts in the Organization Dashboard.
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead className="border-b border-hairline bg-ivory text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                        <tr>
                          <th className="px-3 py-2.5">Date &amp; Window</th>
                          <th className="px-3 py-2.5">Volunteer</th>
                          <th className="px-3 py-2.5">Organization</th>
                          <th className="px-3 py-2.5">Location</th>
                          <th className="px-3 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {shifts.map((s) => (
                          <tr key={s.id}>
                            <td className="px-3 py-2.5 text-ink">
                              {s.date} ({s.startTime}–{s.endTime})
                            </td>
                            <td className="px-3 py-2.5 font-medium text-ink">{s.volunteerName}</td>
                            <td className="px-3 py-2.5 text-ink-muted">
                              {orgNameById.get(s.orgId) ?? s.orgId}
                            </td>
                            <td className="px-3 py-2.5 text-ink-muted">{s.location}</td>
                            <td className="px-3 py-2.5">
                              <FlatStatusPill value={s.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* INCIDENTS & FEEDBACK */}
          {activeTab === 'incidents' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border border-danger/40 bg-white p-5">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-danger" aria-hidden="true" />
                  <h2 className="font-serif text-lg font-semibold text-ink">
                    Confidential Incident Reports (Admin Only)
                  </h2>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Access is restricted to authorized administrators. Direct contact details are never exposed to other users.
                </p>
                {incidents.length === 0 ? (
                  <p className="mt-4 text-xs text-ink-muted">No incidents reported.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {incidents.map((inc) => (
                      <article
                        key={inc.id}
                        className="rounded-lg border border-hairline bg-ivory p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <FlatStatusPill value={inc.severity} />
                            <span className="font-semibold text-ink">
                              {inc.category.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <FlatStatusPill value={inc.status} />
                        </div>
                        <p className="mt-2 text-ink">{inc.description}</p>
                        <p className="mt-1 text-[11px] text-ink-muted">
                          Reported by {inc.reportedByRole} &middot; {inc.createdAt.slice(0, 16).replace('T', ' ')}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-hairline bg-white p-5">
                <h2 className="font-serif text-lg font-semibold text-brand-deep">
                  Post-Journey Feedback
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  {avgFeedbackScore
                    ? `Average rating: ${avgFeedbackScore} / 5 across ${feedback.length} submissions.`
                    : 'No visitor or volunteer feedback submitted yet.'}
                </p>
                {feedback.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {feedback.map((f) => (
                      <article
                        key={f.id}
                        className="rounded-lg border border-hairline bg-ivory p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-brand-deep">
                            Rating: {f.rating} / 5
                          </span>
                          <span className="uppercase text-[10px] font-semibold text-ink-muted">
                            {f.submittedByRole}
                          </span>
                        </div>
                        {f.comment && <p className="mt-1.5 text-ink">{f.comment}</p>}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ANNOUNCEMENTS */}
          {activeTab === 'announcements' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={(e) => void handleBroadcast(e)}
                className="space-y-4 rounded-lg border border-hairline bg-white p-5"
              >
                <h2 className="font-serif text-lg font-semibold text-brand-deep">
                  Broadcast Operational Announcement
                </h2>
                <div>
                  <label htmlFor="ann-audience" className="mb-1 block text-xs font-semibold text-ink">
                    Audience
                  </label>
                  <select
                    id="ann-audience"
                    value={annAudience}
                    onChange={(e) =>
                      setAnnAudience(e.target.value as PlatformAnnouncement['audience'])
                    }
                    className="w-full rounded-lg border border-hairline bg-ivory px-3 py-2 text-sm text-ink"
                  >
                    <option value="all">All Users</option>
                    <option value="organizations">Organizations</option>
                    <option value="volunteers">Volunteers</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ann-title" className="mb-1 block text-xs font-semibold text-ink">
                    Title
                  </label>
                  <input
                    id="ann-title"
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g., Briefing Schedule Update"
                    className="w-full rounded-lg border border-hairline bg-ivory px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="ann-body" className="mb-1 block text-xs font-semibold text-ink">
                    Message
                  </label>
                  <textarea
                    id="ann-body"
                    rows={4}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Share verified operational guidance only..."
                    className="w-full rounded-lg border border-hairline bg-ivory px-3 py-2 text-sm text-ink"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyId === 'announcement'}
                  className="inline-flex items-center gap-2 rounded-lg bg-saffron px-4 py-2 text-sm font-semibold text-ink hover:bg-saffron-deep disabled:opacity-50"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Publish Announcement
                </button>
              </form>

              <div className="rounded-lg border border-hairline bg-white p-5">
                <h2 className="font-serif text-lg font-semibold text-brand-deep">
                  Published Announcements
                </h2>
                {announcements.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-muted">No announcements published yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {announcements.map((a) => (
                      <article
                        key={a.id}
                        className="rounded-lg border border-hairline bg-ivory p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold text-ink">{a.title}</h3>
                          <span className="rounded border border-hairline bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-muted">
                            {a.audience}
                          </span>
                        </div>
                        <p className="mt-1.5 text-ink-muted">{a.body}</p>
                        <p className="mt-1 text-[10px] text-ink-muted">
                          {a.createdAt.slice(0, 16).replace('T', ' ')}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* IMMUTABLE AUDIT LOG */}
          {activeTab === 'audit' && (
            <div className="space-y-4 rounded-lg border border-hairline bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-brand-deep">
                    Immutable Operations Audit Log
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Append-only log of approvals, assignments, rejections, announcements, and CSV exports.
                  </p>
                </div>
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter audit log..."
                  className="rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs text-ink"
                />
              </div>
              {filteredAudit.length === 0 ? (
                <p className="text-xs text-ink-muted">No matching audit entries.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="border-b border-hairline bg-ivory text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th className="px-3 py-2.5">Timestamp (UTC)</th>
                        <th className="px-3 py-2.5">Action</th>
                        <th className="px-3 py-2.5">Entity</th>
                        <th className="px-3 py-2.5">Actor Role</th>
                        <th className="px-3 py-2.5">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {filteredAudit.map((entry) => (
                        <tr key={entry.id}>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-ink-muted">
                            {entry.createdAt.slice(0, 19).replace('T', ' ')}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-brand-deep">
                            {entry.action}
                          </td>
                          <td className="px-3 py-2.5 text-ink-muted">{entry.entityType}</td>
                          <td className="px-3 py-2.5 text-ink-muted">{entry.actorRole}</td>
                          <td className="px-3 py-2.5 text-ink">{entry.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
