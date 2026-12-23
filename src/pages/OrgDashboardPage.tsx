import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2, Calendar, Upload, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import {
  extractHelpTypeLabel,
  generateIdempotencyKey,
  parseVolunteerCsv,
  type CsvVolunteerRow,
} from '../lib/matchingEngine';
import {
  createShiftAction,
  fetchOperationsSnapshot,
  submitVolunteerOnboarding,
} from '../lib/platformRepository';
import {
  HelpType,
  OrganizationStatus,
  type OrganizationRecord,
  type ShiftRecord,
  type VolunteerProfileRecord,
} from '../types/platform';

export function OrgDashboardPage() {
  const { t } = useTranslation();
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerProfileRecord[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [csvText, setCsvText] = useState('');
  const [previewRows, setPreviewRows] = useState<CsvVolunteerRow[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Shift form state
  const [shiftVolId, setShiftVolId] = useState('');
  const [shiftDate, setShiftDate] = useState('2027-08-15');
  const [shiftStart, setShiftStart] = useState('08:00');
  const [shiftEnd, setShiftEnd] = useState('14:00');
  const [shiftLocation, setShiftLocation] = useState('');
  const [shiftActivity, setShiftActivity] = useState<HelpType>(HelpType.GENERAL);

  async function refresh() {
    try {
      const snap = await fetchOperationsSnapshot();
      setOrgs(snap.organizations);
      setVolunteers(snap.volunteers);
      setShifts(snap.shifts);
      if (!selectedOrgId && snap.organizations.length > 0) {
        setSelectedOrgId(snap.organizations[0].id);
      }
    } catch {
      setError(t('org.dashboard.loadError'));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const selectedOrg = useMemo(
    () => orgs.find((o) => o.id === selectedOrgId) ?? null,
    [orgs, selectedOrgId],
  );

  const orgVolunteers = useMemo(
    () => (selectedOrg ? volunteers.filter((v) => v.orgId === selectedOrg.id) : []),
    [volunteers, selectedOrg],
  );

  const orgShifts = useMemo(
    () => (selectedOrg ? shifts.filter((s) => s.orgId === selectedOrg.id) : []),
    [shifts, selectedOrg],
  );

  const isVerified = selectedOrg?.status === OrganizationStatus.VERIFIED;

  function handlePreviewCsv() {
    setPreviewRows(parseVolunteerCsv(csvText));
    setStatusMessage(null);
    setError(null);
  }

  async function handleBulkImport() {
    if (!selectedOrg || !isVerified) return;
    const validRows = previewRows.filter((r) => r.valid);
    if (validRows.length === 0) return;

    setError(null);
    try {
      for (const row of validRows) {
        await submitVolunteerOnboarding(
          {
            orgCode: selectedOrg.orgCode,
            fullName: row.fullName,
            email: row.email,
            city: row.city,
            languages: [{ code: 'en', proficiency: 'fluent' }],
            skills: [HelpType.GENERAL],
            availabilityDates: ['2027-08-15'],
            emergencyContactName: 'Coordinator on file',
            emergencyContactPhone: selectedOrg.phone,
            isOver18: true,
            briefingCompleted: false,
            briefingScore: 0,
          },
          generateIdempotencyKey(),
        );
      }
      setStatusMessage(t('org.dashboard.importSuccess', { count: validRows.length }));
      setCsvText('');
      setPreviewRows([]);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('org.errors.submit'));
    }
  }

  async function handleCreateShift(e: FormEvent) {
    e.preventDefault();
    if (!selectedOrg || !shiftVolId) return;
    const vol = orgVolunteers.find((v) => v.id === shiftVolId);
    if (!vol) return;
    try {
      await createShiftAction({
        orgId: selectedOrg.id,
        volunteerId: vol.id,
        volunteerName: vol.fullName,
        date: shiftDate,
        startTime: shiftStart,
        endTime: shiftEnd,
        location: shiftLocation.trim(),
        activityType: shiftActivity,
        actorUid: selectedOrg.id,
      });
      setShiftLocation('');
      setStatusMessage(t('org.dashboard.shiftCreated'));
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('org.errors.submit'));
    }
  }

  return (
    <section className="bg-ivory py-28">
      <Container className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            as="h1"
            eyebrow={t('org.eyebrow')}
            title={t('org.dashboard.title')}
            subtitle={t('org.dashboard.subtitle')}
          />
          <Button to="/org/register" variant="primary" size="md">
            {t('institutional.registerOrg')}
          </Button>
        </div>

        <p className="rounded-lg border border-info bg-white px-4 py-3 text-xs text-info">
          {t('org.dashboard.scopeNotice')}
        </p>

        {orgs.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-white p-8 text-center">
            <Building2 className="mx-auto h-8 w-8 text-brand" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-ink">{t('org.dashboard.empty')}</p>
            <div className="mt-5">
              <Button to="/org/register" variant="brand">
                {t('institutional.registerOrg')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-white p-4">
              <label htmlFor="org-select" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {t('org.dashboard.selectOrg')}
              </label>
              <select
                id="org-select"
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink"
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.orgCode})
                  </option>
                ))}
              </select>
              {selectedOrg && (
                <span
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase ${
                    isVerified
                      ? 'border-success bg-success text-white'
                      : selectedOrg.status === OrganizationStatus.REJECTED
                        ? 'border-danger bg-danger text-white'
                        : 'border-warning bg-warning text-white'
                  }`}
                >
                  {selectedOrg.status.replace('_', ' ')}
                </span>
              )}
            </div>

            {selectedOrg && !isVerified && (
              <div className="rounded-lg border border-warning bg-white p-4 text-sm text-warning">
                {t('org.dashboard.pendingVerificationNotice')}
                {selectedOrg.documentRequestNote && (
                  <p className="mt-1 text-xs text-ink">
                    Note: {selectedOrg.documentRequestNote}
                  </p>
                )}
              </div>
            )}

            {statusMessage && (
              <p role="status" className="rounded-lg border border-success bg-white px-4 py-3 text-xs font-medium text-success">
                {statusMessage}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-lg border border-danger bg-white px-4 py-3 text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Bulk CSV Volunteer Import */}
              <div className="rounded-lg border border-hairline bg-white p-6">
                <div className="flex items-center gap-2 text-brand">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                  <h2 className="font-serif text-xl font-semibold">{t('org.dashboard.csvTitle')}</h2>
                </div>
                <p className="mt-1 text-xs text-ink-muted">{t('org.dashboard.csvHint')}</p>
                <textarea
                  rows={4}
                  disabled={!isVerified}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="fullName,email,city&#10;Asha Rao,asha@college.edu,Nashik"
                  className="mt-3 w-full rounded-lg border border-hairline bg-ivory p-3 font-mono text-xs text-ink disabled:opacity-50"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!isVerified || !csvText.trim()}
                    onClick={handlePreviewCsv}
                  >
                    {t('org.dashboard.previewCsv')}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!isVerified || previewRows.filter((r) => r.valid).length === 0}
                    onClick={() => void handleBulkImport()}
                  >
                    {t('org.dashboard.importValid')}
                  </Button>
                </div>
                {previewRows.length > 0 && (
                  <div className="mt-4 overflow-x-auto rounded-lg border border-hairline">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-ivory text-ink-muted">
                        <tr>
                          <th className="px-3 py-2">Name</th>
                          <th className="px-3 py-2">Email</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, idx) => (
                          <tr key={idx} className="border-t border-hairline">
                            <td className="px-3 py-2">{row.fullName}</td>
                            <td className="px-3 py-2">{row.email}</td>
                            <td className={`px-3 py-2 font-medium ${row.valid ? 'text-success' : 'text-danger'}`}>
                              {row.valid ? 'Valid' : row.error}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Shift Assignment */}
              <div className="rounded-lg border border-hairline bg-white p-6">
                <div className="flex items-center gap-2 text-brand">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                  <h2 className="font-serif text-xl font-semibold">{t('org.dashboard.shiftTitle')}</h2>
                </div>
                <form onSubmit={(e) => void handleCreateShift(e)} className="mt-4 space-y-3">
                  <select
                    required
                    disabled={!isVerified || orgVolunteers.length === 0}
                    value={shiftVolId}
                    onChange={(e) => setShiftVolId(e.target.value)}
                    className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm disabled:opacity-50"
                  >
                    <option value="">{t('org.dashboard.selectVolunteer')}</option>
                    {orgVolunteers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.fullName} ({v.stage})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="date"
                      required
                      value={shiftDate}
                      onChange={(e) => setShiftDate(e.target.value)}
                      className="rounded-lg border border-hairline px-2 py-2 text-xs"
                    />
                    <input
                      type="time"
                      required
                      value={shiftStart}
                      onChange={(e) => setShiftStart(e.target.value)}
                      className="rounded-lg border border-hairline px-2 py-2 text-xs"
                    />
                    <input
                      type="time"
                      required
                      value={shiftEnd}
                      onChange={(e) => setShiftEnd(e.target.value)}
                      className="rounded-lg border border-hairline px-2 py-2 text-xs"
                    />
                  </div>
                  <input
                    required
                    placeholder={t('org.dashboard.shiftLocationPlaceholder')}
                    value={shiftLocation}
                    onChange={(e) => setShiftLocation(e.target.value)}
                    className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
                  />
                  <select
                    value={shiftActivity}
                    onChange={(e) => setShiftActivity(e.target.value as HelpType)}
                    className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
                  >
                    {Object.values(HelpType).map((h) => (
                      <option key={h} value={h}>
                        {extractHelpTypeLabel(h)}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" variant="brand" size="sm" disabled={!isVerified || !shiftVolId}>
                    {t('org.dashboard.assignShift')}
                  </Button>
                </form>
              </div>
            </div>

            {/* Volunteer Roster */}
            <div className="rounded-lg border border-hairline bg-white p-6">
              <div className="flex items-center gap-2 text-brand">
                <Users className="h-5 w-5" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold">
                  {t('org.dashboard.volunteersTitle')} ({orgVolunteers.length})
                </h2>
              </div>
              {orgVolunteers.length === 0 ? (
                <p className="mt-3 text-xs text-ink-muted">{t('org.dashboard.noVolunteers')}</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-hairline bg-ivory text-xs uppercase text-ink-muted">
                      <tr>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">ID</th>
                        <th className="px-3 py-2">Stage</th>
                        <th className="px-3 py-2">Briefing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orgVolunteers.map((v) => (
                        <tr key={v.id} className="border-b border-hairline">
                          <td className="px-3 py-2 font-medium text-ink">{v.fullName}</td>
                          <td className="px-3 py-2 font-mono text-xs text-brand">{v.volunteerCode}</td>
                          <td className="px-3 py-2 text-xs uppercase">{v.stage.replace('_', ' ')}</td>
                          <td className="px-3 py-2 text-xs">{v.briefingCompleted ? 'Completed' : 'Pending'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Shifts List */}
            {orgShifts.length > 0 && (
              <div className="rounded-lg border border-hairline bg-white p-6">
                <h2 className="font-serif text-xl font-semibold text-brand">
                  {t('org.dashboard.scheduledShifts')} ({orgShifts.length})
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-hairline bg-ivory text-xs uppercase text-ink-muted">
                      <tr>
                        <th className="px-3 py-2">Volunteer</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Time</th>
                        <th className="px-3 py-2">Location</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orgShifts.map((s) => (
                        <tr key={s.id} className="border-b border-hairline">
                          <td className="px-3 py-2 font-medium">{s.volunteerName}</td>
                          <td className="px-3 py-2 text-xs">{s.date}</td>
                          <td className="px-3 py-2 text-xs">{s.startTime}–{s.endTime}</td>
                          <td className="px-3 py-2 text-xs">{s.location}</td>
                          <td className="px-3 py-2 text-xs uppercase">{s.status.replace('_', ' ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </Container>
    </section>
  );
}
