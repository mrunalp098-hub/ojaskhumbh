import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { MessageThread } from '../components/messaging/MessageThread';
import { SafeguardingNotice } from '../components/SafeguardingNotice';
import { SectionHeading } from '../components/SectionHeading';
import { DigitalVolunteerIdCard } from '../components/volunteer/DigitalVolunteerIdCard';
import { extractHelpTypeLabel } from '../lib/matchingEngine';
import {
  fetchOperationsSnapshot,
  submitIncidentAction,
  updateShiftStatusAction,
} from '../lib/platformRepository';
import {
  VolunteerVerificationStage,
  type AssignmentRecord,
  type ShiftRecord,
  type VolunteerProfileRecord,
} from '../types/platform';

export function VolunteerDashboardPage() {
  const { t } = useTranslation();
  const [volunteers, setVolunteers] = useState<VolunteerProfileRecord[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [selectedVolId, setSelectedVolId] = useState('');
  const [issueText, setIssueText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    try {
      const snap = await fetchOperationsSnapshot();
      setVolunteers(snap.volunteers);
      setAssignments(snap.assignments);
      setShifts(snap.shifts);
      if (!selectedVolId && snap.volunteers.length > 0) {
        setSelectedVolId(snap.volunteers[0].id);
      }
    } catch {
      // Handled silently in preview
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const activeVolunteer = volunteers.find((v) => v.id === selectedVolId) ?? null;
  const myAssignments = activeVolunteer
    ? assignments.filter((a) => a.volunteerId === activeVolunteer.id)
    : [];
  const myShifts = activeVolunteer
    ? shifts.filter((s) => s.volunteerId === activeVolunteer.id)
    : [];

  async function handleShiftAction(shiftId: string, action: 'check_in' | 'check_out') {
    if (!activeVolunteer) return;
    await updateShiftStatusAction({
      shiftId,
      action,
      actorUid: activeVolunteer.id,
    });
    setNotice(action === 'check_in' ? t('volunteerDash.checkedIn') : t('volunteerDash.checkedOut'));
    await refresh();
  }

  async function handleAlert(kind: 'issue' | 'help', event?: FormEvent) {
    event?.preventDefault();
    if (!activeVolunteer) return;
    const desc =
      issueText.trim() ||
      (kind === 'help'
        ? 'Volunteer requested coordinator assistance during shift.'
        : 'Volunteer reported a general field issue.');
    await submitIncidentAction({
      volunteerCode: activeVolunteer.volunteerCode,
      reportedByRole: 'volunteer',
      severity: kind === 'help' ? 'high' : 'medium',
      category: kind === 'help' ? 'safety' : 'other',
      description: desc.length >= 10 ? desc : `${desc} (alert)`,
    });
    setIssueText('');
    setNotice(t('volunteerDash.alertSent'));
  }

  return (
    <section className="bg-ivory py-28">
      <Container className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            as="h1"
            eyebrow={t('volunteerDash.eyebrow')}
            title={t('volunteerDash.title')}
            subtitle={t('volunteerDash.subtitle')}
          />
          <Button to="/volunteer/onboarding" variant="primary" size="md">
            {t('institutional.becomeVolunteerCta')}
          </Button>
        </div>

        <p className="flex items-start gap-2 rounded-lg border border-warning bg-white px-4 py-3 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('volunteerDash.notEmergencyNotice')}</span>
        </p>

        {volunteers.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-white p-8 text-center">
            <p className="text-sm font-medium text-ink">{t('volunteerDash.empty')}</p>
            <div className="mt-4">
              <Button to="/volunteer/onboarding" variant="brand">
                {t('institutional.becomeVolunteerCta')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-white p-4">
              <label htmlFor="vol-dash-select" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Volunteer
              </label>
              <select
                id="vol-dash-select"
                value={selectedVolId}
                onChange={(e) => setSelectedVolId(e.target.value)}
                className="rounded-lg border border-hairline bg-white px-3 py-2 text-sm"
              >
                {volunteers.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.fullName} ({v.volunteerCode}) — {v.stage}
                  </option>
                ))}
              </select>
            </div>

            {notice && (
              <p role="status" className="flex items-center gap-2 rounded-lg border border-success bg-white px-4 py-3 text-xs font-medium text-success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{notice}</span>
              </p>
            )}

            {activeVolunteer && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {activeVolunteer.stage === VolunteerVerificationStage.APPROVED ? (
                  <DigitalVolunteerIdCard
                    idCard={{
                      volunteerCode: activeVolunteer.volunteerCode,
                      fullName: activeVolunteer.fullName,
                      organizationName: activeVolunteer.orgCode ?? 'Independent Volunteer',
                      status: 'active',
                      validUntil: '2027-12-31',
                      languages: activeVolunteer.languages.map((l) => l.code),
                    }}
                  />
                ) : (
                  <div className="rounded-lg border border-hairline bg-white p-6">
                    <h2 className="font-serif text-xl font-semibold text-brand">
                      {t('volunteerDash.verificationPending')}
                    </h2>
                    <p className="mt-2 text-sm text-ink-muted">
                      Stage: <strong className="uppercase text-ink">{activeVolunteer.stage.replace('_', ' ')}</strong>
                    </p>
                    <p className="mt-2 text-xs text-ink-muted">
                      {t('volunteerDash.idUnlockedAfterApproval')}
                    </p>
                  </div>
                )}

                <div className="space-y-4 rounded-lg border border-hairline bg-white p-6">
                  <h2 className="font-serif text-xl font-semibold text-brand">
                    {t('volunteerDash.supportTitle')}
                  </h2>
                  <textarea
                    rows={3}
                    value={issueText}
                    onChange={(e) => setIssueText(e.target.value)}
                    placeholder={t('volunteerDash.issuePlaceholder')}
                    className="w-full rounded-lg border border-hairline p-3 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => void handleAlert('issue')}>
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <span>{t('volunteerDash.reportIssue')}</span>
                    </Button>
                    <Button type="button" variant="danger" size="sm" onClick={() => void handleAlert('help')}>
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      <span>{t('volunteerDash.needHelp')}</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Upcoming Assignments & Messaging */}
            <div className="space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-brand">
                {t('volunteerDash.assignmentsTitle')} ({myAssignments.length})
              </h2>
              {myAssignments.length === 0 ? (
                <p className="rounded-lg border border-hairline bg-white p-6 text-sm text-ink-muted">
                  {t('volunteerDash.noAssignments')}
                </p>
              ) : (
                myAssignments.map((a) => (
                  <div key={a.id} className="grid grid-cols-1 gap-4 rounded-lg border border-hairline bg-white p-5 lg:grid-cols-2">
                    <div className="space-y-2 text-sm">
                      <p className="font-mono text-xs font-semibold text-brand">{a.referenceId}</p>
                      <h3 className="font-serif text-xl font-semibold text-ink">
                        {a.visitorFirstName} · {extractHelpTypeLabel(a.helpType)}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        {a.date} · {a.timeWindow} · {a.location}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Languages: {a.preferredLanguages.join(', ')}
                      </p>
                    </div>
                    <MessageThread
                      assignmentId={a.id}
                      senderRole="volunteer"
                      senderLabel={activeVolunteer?.firstName ?? 'Volunteer'}
                    />
                  </div>
                ))
              )}
            </div>

            {/* Shift Check-In / Check-Out */}
            {myShifts.length > 0 && (
              <div className="rounded-lg border border-hairline bg-white p-6">
                <h2 className="font-serif text-xl font-semibold text-brand">
                  {t('volunteerDash.shiftsTitle')}
                </h2>
                <div className="mt-4 space-y-3">
                  {myShifts.map((shift) => (
                    <div
                      key={shift.id}
                      className="flex flex-col gap-3 rounded-lg border border-hairline bg-ivory p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="text-sm">
                        <p className="font-semibold text-ink">
                          {shift.date} · {shift.startTime}–{shift.endTime}
                        </p>
                        <p className="text-xs text-ink-muted">{shift.location}</p>
                        {shift.checkInAt && (
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-success">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Checked in: {new Date(shift.checkInAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="brand"
                          size="sm"
                          disabled={shift.status !== 'scheduled'}
                          onClick={() => void handleShiftAction(shift.id, 'check_in')}
                        >
                          {t('volunteerDash.checkIn')}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={shift.status !== 'checked_in'}
                          onClick={() => void handleShiftAction(shift.id, 'check_out')}
                        >
                          {t('volunteerDash.checkOut')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <SafeguardingNotice compact />
          </>
        )}
      </Container>
    </section>
  );
}
