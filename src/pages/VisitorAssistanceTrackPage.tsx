import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { useLanguage } from '../i18n/useLanguage';
import { extractHelpTypeLabel } from '../lib/matchingEngine';
import { trackAssistanceRequest } from '../lib/platformRepository';
import { MatchingRequestStatus, type AssistanceTrackingRecord } from '../types/platform';

const HANDHOLDING_STEPS: Array<{
  status: MatchingRequestStatus;
  shortLabel: string;
  label: string;
}> = [
  { status: MatchingRequestStatus.REQUESTED, shortLabel: 'Received', label: 'Request Received' },
  { status: MatchingRequestStatus.MATCHING, shortLabel: 'Matching', label: 'Coordinator Matching' },
  { status: MatchingRequestStatus.ASSIGNED, shortLabel: 'Assigned', label: 'Volunteer Assigned' },
  { status: MatchingRequestStatus.IN_PROGRESS, shortLabel: 'Active', label: 'Assistance Active' },
  { status: MatchingRequestStatus.COMPLETED, shortLabel: 'Done', label: 'Completed' },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Submit & Get Reference ID',
    body: 'Share your arrival hub, preferred language, and public meeting point to receive a unique AST-2027 code.',
  },
  {
    step: '02',
    title: 'Staff Matches an 18+ Volunteer',
    body: 'Authorized coordinators review your request manually and pair you with a verified volunteer speaking your language.',
  },
  {
    step: '03',
    title: 'Verify QR & Meet Safely',
    body: 'Check the volunteer’s digital QR ID badge on this page and meet at the designated public location.',
  },
] as const;

const STATUS_BADGE_CLASS: Record<MatchingRequestStatus, string> = {
  [MatchingRequestStatus.REQUESTED]: 'border-info bg-info/10 text-brand',
  [MatchingRequestStatus.MATCHING]: 'border-warning bg-warning/10 text-warning',
  [MatchingRequestStatus.ASSIGNED]: 'border-success bg-success text-white',
  [MatchingRequestStatus.IN_PROGRESS]: 'border-saffron bg-saffron text-ink',
  [MatchingRequestStatus.COMPLETED]: 'border-success bg-success text-white',
  [MatchingRequestStatus.ESCALATED]: 'border-danger bg-danger text-white',
  [MatchingRequestStatus.CANCELLED]: 'border-hairline bg-ivory text-ink-muted',
};

const STATUS_LABELS: Record<MatchingRequestStatus, string> = {
  [MatchingRequestStatus.REQUESTED]: 'Request Received',
  [MatchingRequestStatus.MATCHING]: 'Matching in Progress',
  [MatchingRequestStatus.ASSIGNED]: 'Volunteer Assigned',
  [MatchingRequestStatus.IN_PROGRESS]: 'Assistance Active',
  [MatchingRequestStatus.COMPLETED]: 'Completed',
  [MatchingRequestStatus.ESCALATED]: 'Escalated to Safety Desk',
  [MatchingRequestStatus.CANCELLED]: 'Cancelled',
};

const NEXT_STEP_COPY: Record<MatchingRequestStatus, { title: string; body: string }> = {
  [MatchingRequestStatus.REQUESTED]: {
    title: 'What happens next: Coordinator Review',
    body: 'Your request is saved in our queue. An authorized coordinator will match you with an approved 18+ volunteer speaking your language. Save your tracking link and check back here for your volunteer’s name and QR code.',
  },
  [MatchingRequestStatus.MATCHING]: {
    title: 'What happens next: Finalizing Your Match',
    body: 'Coordinators are currently checking volunteer availability, language proficiency, and public hub coverage for your date and time window.',
  },
  [MatchingRequestStatus.ASSIGNED]: {
    title: 'What happens next: Meet at Your Public Hub',
    body: 'Your verified volunteer has been assigned. Click “Verify Digital ID” below to check their badge, arrive at the listed public meeting hub on time, and confirm their code before starting.',
  },
  [MatchingRequestStatus.IN_PROGRESS]: {
    title: 'Handholding Session Active',
    body: 'Your assistance session is marked active. Stay in public or official designated zones only, and use our Safety page immediately if you need official emergency services.',
  },
  [MatchingRequestStatus.COMPLETED]: {
    title: 'Assistance Completed Safely',
    body: 'Your handholding request is marked complete. Wishing you a safe, meaningful pilgrimage across Nashik and Trimbakeshwar. You can submit a new request anytime if you need further help.',
  },
  [MatchingRequestStatus.ESCALATED]: {
    title: 'Escalated to Coordinating Desk',
    body: 'This request has been flagged for priority coordinator follow-up. For urgent medical or police help, please contact the official local helplines on our Safety page immediately.',
  },
  [MatchingRequestStatus.CANCELLED]: {
    title: 'Request Cancelled',
    body: 'This assistance request is closed and cancelled. If your travel dates or arrival hub changed, submit a fresh request anytime.',
  },
};

const SAFETY_CHECKLIST = [
  'Match the volunteer’s printed or phone QR badge against the code shown on this page.',
  'Meet strictly at the public or official designated location listed in your request.',
  'Volunteers never ask for or accept money, tips, fees, or gifts under any circumstance.',
  'In any urgent medical or police emergency, open Safety & Helplines right away.',
];

export function VisitorAssistanceTrackPage() {
  const { formatDate } = useLanguage();
  const [searchParams] = useSearchParams();
  const [referenceId, setReferenceId] = useState(searchParams.get('ref') ?? '');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<AssistanceTrackingRecord | null>(null);
  const [copiedKey, setCopiedKey] = useState<'id' | 'link' | null>(null);

  const runLookup = async (refValue: string, emailValue: string, isRefresh = false) => {
    setError(null);
    const cleanRef = refValue.trim().toUpperCase();
    const cleanEmail = emailValue.trim().toLowerCase();

    if (!/^AST-2027-[A-Z0-9]{6}$/.test(cleanRef)) {
      setError('Enter your Reference ID in the format AST-2027-XXXXXX.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter the email address used when submitting your assistance request.');
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setSubmitting(true);

    try {
      const found = await trackAssistanceRequest(cleanRef, cleanEmail);
      if (!found) {
        if (!isRefresh) setRecord(null);
        setError(
          'No matching assistance request was found. Double-check your Reference ID and email address.',
        );
      } else {
        setRecord(found);
      }
    } catch {
      if (!isRefresh) setRecord(null);
      setError(
        'No matching assistance request was found. Double-check your Reference ID and email address.',
      );
    } finally {
      setSubmitting(false);
      setRefreshing(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runLookup(referenceId, email, false);
  };

  const copyText = async (text: string, key: 'id' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Clipboard blocked in restricted iframe contexts
    }
  };

  const shareUrl = record
    ? `${window.location.origin}/assistance/track?ref=${encodeURIComponent(record.referenceId)}`
    : '';

  const activeIndex = record
    ? HANDHOLDING_STEPS.findIndex((step) => step.status === record.status)
    : -1;
  const isTerminalAlert =
    record?.status === MatchingRequestStatus.CANCELLED ||
    record?.status === MatchingRequestStatus.ESCALATED;
  const hasVolunteer = Boolean(record?.assignedVolunteerCode);

  return (
    <div className="bg-ivory">
      {/* Compact Navy Hero Header */}
      <section className="bg-brand pt-28 pb-12 text-white sm:pt-32 sm:pb-14">
        <Container size="wide">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-saffron">
                Visitor Handholding
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                {record ? `Tracking ${record.referenceId}` : 'Your Volunteer Handholding Hub'}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85 sm:text-base">
                {record
                  ? 'Follow live coordination progress, verify your assigned volunteer’s QR Digital ID, and review your public meeting hub before arriving.'
                  : 'Track your assistance request, see when an approved 18+ volunteer is assigned, and verify their Digital ID before meeting in Nashik or Trimbakeshwar.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button to="/assistance/request" variant="primary" size="sm">
                New Assistance Request
              </Button>
              <Button to="/safety" variant="outlineLight" size="sm">
                Safety &amp; Helplines
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-14">
        <Container size="wide">
          {!record ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Lookup Card */}
              <div className="rounded-lg border border-hairline bg-white p-6 sm:p-8 lg:col-span-7">
                <h2 className="font-serif text-2xl font-semibold text-brand-deep">
                  Find Your Assigned Volunteer
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted">
                  Enter the Reference ID from your confirmation screen and the email you used. Your
                  email stays private and is never put in links.
                </p>

                <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="track-assistance-ref"
                        className="block text-xs font-semibold uppercase tracking-wider text-ink"
                      >
                        Reference ID *
                      </label>
                      <input
                        id="track-assistance-ref"
                        type="text"
                        value={referenceId}
                        onChange={(e) => setReferenceId(e.target.value)}
                        placeholder="AST-2027-XXXXXX"
                        autoComplete="off"
                        className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="track-assistance-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-ink"
                      >
                        Email Address *
                      </label>
                      <input
                        id="track-assistance-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-danger bg-danger/10 px-4 py-3 text-xs font-medium text-danger"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <Button type="submit" variant="primary" size="md" disabled={submitting}>
                      <Search className="h-4 w-4" aria-hidden="true" />
                      <span>{submitting ? 'Checking status…' : 'Track Volunteer'}</span>
                    </Button>
                    <Link
                      to="/assistance/request"
                      className="text-xs font-semibold text-brand underline underline-offset-4 hover:text-brand-deep"
                    >
                      Don&apos;t have a Reference ID yet?
                    </Link>
                  </div>
                </form>
              </div>

              {/* 3-Step Visual Guide */}
              <aside className="rounded-lg border border-hairline bg-white p-6 sm:p-8 lg:col-span-5">
                <h2 className="font-serif text-xl font-semibold text-brand-deep">
                  How Volunteer Handholding Works
                </h2>
                <ol className="mt-5 space-y-4">
                  {HOW_IT_WORKS.map((item) => (
                    <li key={item.step} className="flex items-start gap-3.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-saffron font-mono text-xs font-bold text-ink">
                        {item.step}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{item.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="mt-6 flex flex-wrap gap-2.5 border-t border-hairline pt-5">
                  <Button to="/map" variant="secondary" size="sm">
                    Open Public Map
                  </Button>
                  <Button to="/ai" variant="brand" size="sm">
                    Ask OJAS AI
                  </Button>
                </div>
              </aside>
            </div>
          ) : (
            <div aria-live="polite" className="space-y-6">
              {/* Top Quick Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-white px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setRecord(null);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-brand hover:text-brand-deep cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Check Another Request
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={() => void runLookup(record.referenceId, email, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand bg-white px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    {refreshing ? 'Refreshing…' : 'Refresh Status'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(shareUrl, 'link')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-saffron px-3 py-1.5 text-xs font-semibold text-ink hover:bg-saffron-hover cursor-pointer"
                  >
                    {copiedKey === 'link' ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copiedKey === 'link' ? 'Link Copied' : 'Copy Tracking Link'}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-danger bg-danger/10 px-4 py-3 text-xs font-medium text-danger"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* Result-First 2-Column Handholding Workspace */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                <div className="space-y-6 lg:col-span-8">
                  {/* Status Header & Connected Stepper */}
                  <div className="rounded-lg border border-hairline bg-white p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Reference ID
                        </p>
                        <div className="mt-1 flex items-center gap-2.5">
                          <p className="font-mono text-2xl font-semibold text-brand">
                            {record.referenceId}
                          </p>
                          <button
                            type="button"
                            onClick={() => void copyText(record.referenceId, 'id')}
                            aria-label="Copy Reference ID"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-ivory text-brand hover:border-brand cursor-pointer"
                          >
                            {copiedKey === 'id' ? (
                              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="text-left sm:text-right">
                        <span
                          className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${STATUS_BADGE_CLASS[record.status]}`}
                        >
                          {STATUS_LABELS[record.status]}
                        </span>
                        <p className="mt-1.5 text-xs text-ink-muted">
                          Updated {formatDate(String(record.updatedAt))}
                        </p>
                      </div>
                    </div>

                    {/* Connected Stepper */}
                    {isTerminalAlert ? (
                      <div className="mt-6 flex items-start gap-3 rounded-lg border border-danger bg-ivory p-4 text-sm text-ink">
                        <XCircle
                          className="mt-0.5 h-5 w-5 shrink-0 text-danger"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold text-danger">
                            {NEXT_STEP_COPY[record.status].title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                            {NEXT_STEP_COPY[record.status].body}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mt-7">
                          <h2 className="sr-only">Handholding Progress</h2>
                          <ol className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                            {HANDHOLDING_STEPS.map((step, index) => {
                              const isCurrent = record.status === step.status;
                              const isDone = activeIndex >= 0 && index <= activeIndex;
                              const connectorActive = activeIndex >= 0 && index < activeIndex;
                              return (
                                <li
                                  key={step.status}
                                  className="relative flex flex-1 items-center gap-3 sm:flex-col sm:items-center sm:text-center"
                                >
                                  {index < HANDHOLDING_STEPS.length - 1 && (
                                    <span
                                      aria-hidden="true"
                                      className={`hidden sm:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-0.5 ${
                                        connectorActive ? 'bg-success' : 'bg-hairline'
                                      }`}
                                    />
                                  )}
                                  <span
                                    className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                                      isCurrent
                                        ? 'border-saffron bg-saffron text-ink'
                                        : isDone
                                          ? 'border-success bg-success text-white'
                                          : 'border-hairline bg-ivory text-ink-muted'
                                    }`}
                                  >
                                    {isDone && !isCurrent ? (
                                      <Check className="h-4 w-4" aria-hidden="true" />
                                    ) : isCurrent ? (
                                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                      <span>{index + 1}</span>
                                    )}
                                  </span>
                                  <div>
                                    <p
                                      className={`text-xs font-semibold ${
                                        isCurrent
                                          ? 'text-brand-deep'
                                          : isDone
                                            ? 'text-success'
                                            : 'text-ink-muted'
                                      }`}
                                    >
                                      {step.shortLabel}
                                    </p>
                                    <p className="text-[11px] text-ink-muted sm:hidden">
                                      {step.label}
                                    </p>
                                  </div>
                                </li>
                              );
                            })}
                          </ol>
                        </div>

                        {/* Tailored What Happens Next Banner */}
                        <div className="mt-7 rounded-lg border border-brand/20 bg-ivory p-4">
                          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                            {NEXT_STEP_COPY[record.status].title}
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                            {NEXT_STEP_COPY[record.status].body}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Assigned Volunteer Card */}
                  {hasVolunteer && record.assignedVolunteerCode && (
                    <div className="rounded-lg border-2 border-brand bg-white p-6 sm:p-8">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand text-saffron">
                            <UserCheck className="h-6 w-6" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-success">
                              Verified 18+ Volunteer Assigned
                            </p>
                            <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                              {record.assignedVolunteerFirstName || 'Assigned Volunteer'}
                            </h2>
                            <p className="mt-1 font-mono text-sm font-semibold text-brand">
                              {record.assignedVolunteerCode}
                            </p>
                          </div>
                        </div>
                        <Button
                          to={`/verify/${encodeURIComponent(record.assignedVolunteerCode)}`}
                          variant="primary"
                          size="sm"
                        >
                          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                          <span>Verify Digital ID</span>
                        </Button>
                      </div>

                      {record.assignedVolunteerLanguages &&
                        record.assignedVolunteerLanguages.length > 0 && (
                          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
                            <Globe2 className="h-4 w-4 text-brand" aria-hidden="true" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                              Spoken Languages:
                            </span>
                            {record.assignedVolunteerLanguages.map((lang) => (
                              <span
                                key={lang}
                                className="rounded-lg border border-hairline bg-ivory px-2.5 py-0.5 font-mono text-xs font-semibold uppercase text-brand"
                              >
                                {lang}
                              </span>
                            ))}
                          </div>
                        )}

                      <p className="mt-4 rounded-lg border border-hairline bg-ivory px-4 py-3 text-xs leading-relaxed text-ink-muted">
                        For everyone&apos;s privacy and safeguarding, phone numbers and email
                        addresses are never displayed here. Always verify the matching QR badge at
                        your public meeting hub.
                      </p>
                    </div>
                  )}

                  {/* Meeting Point Details */}
                  <div className="rounded-lg border border-hairline bg-white p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-serif text-xl font-semibold text-brand-deep">
                        Meeting Point Details
                      </h2>
                      <Button to="/map" variant="secondary" size="sm">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        <span>View Map</span>
                      </Button>
                    </div>
                    <dl className="mt-5 grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          <MapPin className="h-3.5 w-3.5 text-saffron-hover" aria-hidden="true" />
                          Public Meeting Hub
                        </dt>
                        <dd className="mt-1 font-medium text-ink">{record.location}</dd>
                      </div>

                      <div>
                        <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          <Calendar className="h-3.5 w-3.5 text-saffron-hover" aria-hidden="true" />
                          Date &amp; Time Window
                        </dt>
                        <dd className="mt-1 font-medium text-ink">
                          {record.date} &middot; {record.timeWindow}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Assistance Type
                        </dt>
                        <dd className="mt-1 font-medium text-ink">
                          {extractHelpTypeLabel(record.helpType)}
                        </dd>
                      </div>

                      <div>
                        <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          <Globe2 className="h-3.5 w-3.5 text-saffron-hover" aria-hidden="true" />
                          Preferred Languages
                        </dt>
                        <dd className="mt-1 font-mono text-xs font-semibold uppercase text-brand">
                          {record.preferredLanguages.join(', ')}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Right Sidebar: Safety Checklist & Actions */}
                <aside className="space-y-6 lg:col-span-4">
                  <div className="rounded-lg border border-brand bg-brand p-6 text-white">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-5 w-5 shrink-0 text-saffron" aria-hidden="true" />
                      <h2 className="font-serif text-lg font-semibold">
                        Safety Checklist
                      </h2>
                    </div>
                    <ul className="mt-4 space-y-3 text-xs leading-relaxed text-white/90">
                      {SAFETY_CHECKLIST.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-saffron" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-5 flex flex-col gap-2.5">
                      <Button to="/safety" variant="primary" size="sm" className="w-full">
                        Emergency Helplines
                      </Button>
                      <Button to="/ai" variant="outlineLight" size="sm" className="w-full">
                        Ask OJAS AI
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-hairline bg-white p-5">
                    <div className="flex items-center gap-2 text-brand-deep">
                      <Clock className="h-4 w-4 text-saffron-hover" aria-hidden="true" />
                      <h3 className="text-sm font-semibold">Bookmark This Tracker</h3>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                      Use <strong>Copy Tracking Link</strong> above to save your Reference ID link.
                      Your email is never included in the link for privacy.
                    </p>
                  </div>
                </aside>
              </div>
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
