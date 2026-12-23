import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Globe2,
  Loader2,
  PlaneLanding,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SafeguardingNotice } from '../components/SafeguardingNotice';
import { SectionHeading } from '../components/SectionHeading';
import { LANGUAGES, type LanguageCode } from '../i18n/languages';
import { extractHelpTypeLabel, generateIdempotencyKey } from '../lib/matchingEngine';
import { submitVisitorAssistanceRequest } from '../lib/platformRepository';
import { HelpType, type InternationalTravelDetails } from '../types/platform';

const ARRIVAL_HUB_PRESETS = [
  'Mumbai Airport (CSMIA - BOM)',
  'Nashik Ozar Airport (ISK)',
  'Nashik Road Railway Station (NK)',
  'Pune International Airport (PNQ)',
  'Other Public Hub / Station',
] as const;

const VISA_TYPES: Array<{ value: NonNullable<InternationalTravelDetails['visaType']>; label: string }> = [
  { value: 'e_tourist', label: 'e-Tourist Visa' },
  { value: 'tourist', label: 'Tourist Visa' },
  { value: 'business', label: 'Business Visa' },
  { value: 'entry', label: 'Entry (X) Visa' },
  { value: 'other', label: 'Other Valid Visa' },
  { value: 'not_applicable', label: 'Not Applicable / OCI' },
];

function diffDays(startIso: string, endIso: string): number | null {
  if (!startIso || !endIso) return null;
  const start = Date.parse(startIso.slice(0, 10));
  const end = Date.parse(endIso.slice(0, 10));
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function VisitorAssistancePage() {
  const { t } = useTranslation();

  // Basic visitor details
  const [visitorFirstName, setVisitorFirstName] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [nationality, setNationality] = useState('');
  const [helpType, setHelpType] = useState<HelpType>(HelpType.AIRPORT_RAILWAY);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>('en');
  const [groupSize, setGroupSize] = useState('2');

  // Flight / Train / Ticket details (optional for coordination)
  const [arrivalMode, setArrivalMode] = useState<NonNullable<InternationalTravelDetails['arrivalMode']>>('flight');
  const [carrierName, setCarrierName] = useState('');
  const [flightOrTrainNumber, setFlightOrTrainNumber] = useState('');
  const [arrivalHub, setArrivalHub] = useState<string>(ARRIVAL_HUB_PRESETS[0]);
  const [ticketReference, setTicketReference] = useState('');
  const [arrivalDateTime, setArrivalDateTime] = useState('2027-08-14T10:30');
  const [departureDate, setDepartureDate] = useState('2027-08-21');

  // Visa & document expiry metadata (dates only — zero passport scans or full ID numbers)
  const [visaType, setVisaType] = useState<NonNullable<InternationalTravelDetails['visaType']>>('e_tourist');
  const [visaExpiryDate, setVisaExpiryDate] = useState('');
  const [passportExpiryDate, setPassportExpiryDate] = useState('');

  // Local assistance meeting point
  const [date, setDate] = useState('2027-08-15');
  const [timeWindow, setTimeWindow] = useState('09:00 - 12:00');
  const [location, setLocation] = useState('');
  const [accessibilityNeeds, setAccessibilityNeeds] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey] = useState(() => generateIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ referenceId: string } | null>(null);

  // Real-time Travel Readiness Check
  const readiness = useMemo(() => {
    const arrivalDay = arrivalDateTime ? arrivalDateTime.slice(0, 10) : date;
    const tripDays = diffDays(arrivalDay, departureDate);
    const visaBufferDays =
      visaType !== 'not_applicable' && visaExpiryDate && departureDate
        ? diffDays(departureDate, visaExpiryDate)
        : null;
    const passportBufferDays =
      passportExpiryDate && departureDate
        ? diffDays(departureDate, passportExpiryDate)
        : null;

    const visaAlert =
      visaBufferDays !== null && visaBufferDays < 0
        ? 'Visa expires before your departure date.'
        : visaBufferDays !== null && visaBufferDays < 14
          ? `Visa expires only ${visaBufferDays} day(s) after departure.`
          : null;

    const passportAlert =
      passportBufferDays !== null && passportBufferDays < 0
        ? 'Passport expires before your departure date.'
        : passportBufferDays !== null && passportBufferDays < 180
          ? 'Many airlines require at least 6 months passport validity beyond departure.'
          : null;

    return {
      tripDays: tripDays !== null && tripDays >= 0 ? tripDays : null,
      visaBufferDays,
      passportBufferDays,
      visaAlert,
      passportAlert,
      invalidDates: tripDays !== null && tripDays < 0,
    };
  }, [arrivalDateTime, date, departureDate, visaType, visaExpiryDate, passportExpiryDate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (honeypot) return;
    setError(null);

    if (!consentAccepted) {
      setError(t('assistance.errors.consent'));
      return;
    }
    if (readiness.invalidDates) {
      setError('Departure date cannot be earlier than your arrival date.');
      return;
    }

    const travelDetails: InternationalTravelDetails = {
      nationality: nationality.trim() || undefined,
      arrivalMode,
      carrierName: carrierName.trim() || undefined,
      flightOrTrainNumber: flightOrTrainNumber.trim() || undefined,
      arrivalHub: arrivalHub.trim() || undefined,
      ticketReference: ticketReference.trim() || undefined,
      arrivalDateTime: arrivalDateTime || undefined,
      departureDate: departureDate || undefined,
      visaType,
      visaExpiryDate: visaType !== 'not_applicable' && visaExpiryDate ? visaExpiryDate : undefined,
      passportExpiryDate: passportExpiryDate || undefined,
    };

    setSubmitting(true);
    try {
      const response = await submitVisitorAssistanceRequest(
        {
          visitorFirstName: visitorFirstName.trim(),
          visitorEmail: visitorEmail.trim(),
          helpType,
          preferredLanguages: [preferredLanguage],
          date,
          timeWindow: timeWindow.trim(),
          location: location.trim(),
          groupSize: Math.max(1, Number(groupSize) || 1),
          accessibilityNeeds: accessibilityNeeds.trim() || undefined,
          travelDetails,
        },
        idempotencyKey,
      );
      setResult({ referenceId: response.referenceId });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('assistance.errors.submit'));
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <section className="bg-ivory py-28">
        <Container size="narrow">
          <div className="rounded-lg border border-success bg-white p-8">
            <div className="flex items-center gap-3 text-success">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="font-serif text-2xl font-semibold text-ink">
                {t('assistance.success.title')}
              </h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t('assistance.success.body')}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-hairline bg-ivory p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  {t('assistance.success.refLabel')}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-brand">
                  {result.referenceId}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Arrival Summary
                </p>
                <p className="mt-1 text-sm font-medium text-ink">
                  {arrivalMode.toUpperCase()}
                  {flightOrTrainNumber ? ` ${flightOrTrainNumber}` : ''} &middot; {arrivalHub}
                </p>
                {readiness.tripDays !== null && (
                  <p className="text-xs text-ink-muted">
                    Planned stay: {readiness.tripDays} day(s)
                  </p>
                )}
              </div>
            </div>
            {(readiness.visaAlert || readiness.passportAlert) && (
              <div className="mt-4 rounded-lg border border-warning bg-ivory p-4 text-xs text-warning">
                <p className="font-semibold">Travel Document Advisory</p>
                {readiness.visaAlert && <p className="mt-1">&bull; {readiness.visaAlert}</p>}
                {readiness.passportAlert && <p className="mt-1">&bull; {readiness.passportAlert}</p>}
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                to={`/assistance/track?ref=${encodeURIComponent(result.referenceId)}`}
                variant="primary"
              >
                Track Your Volunteer
              </Button>
              <Button to="/" variant="brand">
                {t('nav.home')}
              </Button>
              <Button to="/safety" variant="secondary">
                {t('planActions.safety')}
              </Button>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <section className="bg-ivory py-24 sm:py-28">
      <Container size="wide" className="space-y-8">
        <div className="max-w-3xl">
          <SectionHeading
            as="h1"
            eyebrow={t('assistance.eyebrow')}
            title={t('assistance.title')}
            subtitle={t('assistance.subtitle')}
          />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand bg-brand px-4 py-3 text-xs text-white">
            <div className="flex flex-wrap items-center gap-2.5">
              <Globe2 className="h-4 w-4 shrink-0 text-saffron" aria-hidden="true" />
              <span className="font-semibold">Who is this for?</span>
              <span className="text-white/90">
                Built specifically for <strong>international visitors</strong> (and accompanying family/group members) traveling to Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027 who need verified, language-matched volunteer assistance.
              </span>
            </div>
            <Button to="/assistance/track" variant="outlineLight" size="sm">
              Track Existing Request
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Main Multi-Section Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-6 lg:col-span-8"
          >
            <div aria-hidden="true" className="hidden">
              <input
                type="text"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
              />
            </div>

            {/* Section 1: Basic Visitor Details */}
            <fieldset className="rounded-lg border border-hairline bg-white p-6">
              <legend className="flex items-center gap-2 px-1 font-serif text-xl font-semibold text-brand">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-saffron font-sans text-xs font-bold text-ink">
                  1
                </span>
                <span>{t('assistance.sections.basic')}</span>
              </legend>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ast-name" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.firstName')} *
                  </label>
                  <input
                    id="ast-name"
                    required
                    value={visitorFirstName}
                    onChange={(e) => setVisitorFirstName(e.target.value)}
                    placeholder="e.g., Elena"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-email" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.email')} *
                  </label>
                  <input
                    id="ast-email"
                    type="email"
                    required
                    value={visitorEmail}
                    onChange={(e) => setVisitorEmail(e.target.value)}
                    placeholder="traveler@example.com"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-nationality" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.nationality')}
                  </label>
                  <input
                    id="ast-nationality"
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="e.g., France, United Kingdom, Germany"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-lang" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.language')} *
                  </label>
                  <select
                    id="ast-lang"
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} ({l.englishName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ast-type" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.helpType')} *
                  </label>
                  <select
                    id="ast-type"
                    value={helpType}
                    onChange={(e) => setHelpType(e.target.value as HelpType)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    {Object.values(HelpType).map((h) => (
                      <option key={h} value={h}>
                        {extractHelpTypeLabel(h)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ast-size" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.groupSize')} *
                  </label>
                  <input
                    id="ast-size"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={groupSize}
                    onChange={(e) => setGroupSize(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            {/* Section 2: Flight / Train / Ticket Details */}
            <fieldset className="rounded-lg border border-hairline bg-white p-6">
              <legend className="flex items-center gap-2 px-1 font-serif text-xl font-semibold text-brand">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-saffron font-sans text-xs font-bold text-ink">
                  2
                </span>
                <span>{t('assistance.sections.travel')}</span>
              </legend>
              <p className="mt-1 text-xs text-ink-muted">
                Optional arrival and ticket details help coordinators align volunteers at public arrival gates and railway help desks.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ast-mode" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.arrivalMode')}
                  </label>
                  <select
                    id="ast-mode"
                    value={arrivalMode}
                    onChange={(e) =>
                      setArrivalMode(e.target.value as NonNullable<InternationalTravelDetails['arrivalMode']>)
                    }
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    <option value="flight">Flight</option>
                    <option value="train">Train</option>
                    <option value="bus">Intercity Bus</option>
                    <option value="road">Private / Road</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ast-hub" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.arrivalHub')}
                  </label>
                  <select
                    id="ast-hub"
                    value={arrivalHub}
                    onChange={(e) => setArrivalHub(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    {ARRIVAL_HUB_PRESETS.map((hub) => (
                      <option key={hub} value={hub}>
                        {hub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ast-carrier" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.carrierName')}
                  </label>
                  <input
                    id="ast-carrier"
                    value={carrierName}
                    onChange={(e) => setCarrierName(e.target.value)}
                    placeholder="e.g., Air India, IndiGo, Indian Railways"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-flight" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.flightNumber')}
                  </label>
                  <input
                    id="ast-flight"
                    value={flightOrTrainNumber}
                    onChange={(e) => setFlightOrTrainNumber(e.target.value)}
                    placeholder="e.g., AI 142 or 12109"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-ticket" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.ticketReference')}
                  </label>
                  <input
                    id="ast-ticket"
                    value={ticketReference}
                    onChange={(e) => setTicketReference(e.target.value)}
                    placeholder="Optional booking / PNR reference"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-arrival-dt" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.arrivalDateTime')}
                  </label>
                  <input
                    id="ast-arrival-dt"
                    type="datetime-local"
                    value={arrivalDateTime}
                    onChange={(e) => setArrivalDateTime(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-dep" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.departureDate')}
                  </label>
                  <input
                    id="ast-dep"
                    type="date"
                    value={departureDate}
                    onChange={(e) => setDepartureDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            {/* Section 3: Visa & Travel Document Expiry Dates */}
            <fieldset className="rounded-lg border border-hairline bg-white p-6">
              <legend className="flex items-center gap-2 px-1 font-serif text-xl font-semibold text-brand">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-saffron font-sans text-xs font-bold text-ink">
                  3
                </span>
                <span>{t('assistance.sections.visa')}</span>
              </legend>

              <div className="mt-2 rounded-lg border border-info/40 bg-ivory px-4 py-3 text-xs text-ink">
                <span className="font-semibold text-info">Privacy Protection:</span>{' '}
                {t('assistance.fields.documentPrivacyNote')}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ast-visa-type" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.visaType')}
                  </label>
                  <select
                    id="ast-visa-type"
                    value={visaType}
                    onChange={(e) =>
                      setVisaType(e.target.value as NonNullable<InternationalTravelDetails['visaType']>)
                    }
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    {VISA_TYPES.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ast-visa-exp" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.visaExpiry')}
                  </label>
                  <input
                    id="ast-visa-exp"
                    type="date"
                    disabled={visaType === 'not_applicable'}
                    value={visaExpiryDate}
                    onChange={(e) => setVisaExpiryDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink disabled:bg-ivory disabled:text-ink-muted focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-pass-exp" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.passportExpiry')}
                  </label>
                  <input
                    id="ast-pass-exp"
                    type="date"
                    value={passportExpiryDate}
                    onChange={(e) => setPassportExpiryDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            {/* Section 4: Local Meeting & Accessibility */}
            <fieldset className="rounded-lg border border-hairline bg-white p-6">
              <legend className="flex items-center gap-2 px-1 font-serif text-xl font-semibold text-brand">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-saffron font-sans text-xs font-bold text-ink">
                  4
                </span>
                <span>{t('assistance.sections.meeting')}</span>
              </legend>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ast-date" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.date')} *
                  </label>
                  <input
                    id="ast-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ast-time" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.timeWindow')} *
                  </label>
                  <input
                    id="ast-time"
                    required
                    value={timeWindow}
                    onChange={(e) => setTimeWindow(e.target.value)}
                    placeholder="09:00 - 12:00"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ast-loc" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.location')} *
                  </label>
                  <input
                    id="ast-loc"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Public venue only (e.g., Ramkund Help Desk, Panchavati Gate, Trimbakeshwar Entry)"
                    className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 rounded-lg border border-hairline bg-ivory p-4">
                  <label htmlFor="ast-access" className="block text-sm font-medium text-ink">
                    {t('assistance.fields.accessibility')}
                  </label>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {t('assistance.fields.accessibilitySensitiveNote')}
                  </p>
                  <textarea
                    id="ast-access"
                    rows={2}
                    value={accessibilityNeeds}
                    onChange={(e) => setAccessibilityNeeds(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand"
                />
                <span>{t('assistance.fields.consent')}</span>
              </label>

              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-danger bg-ivory px-3 py-2 text-xs font-medium text-danger"
                >
                  {error}
                </p>
              )}

              <div className="mt-6">
                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{t('assistance.submit')}</span>
                </Button>
              </div>
            </fieldset>
          </form>

          {/* Right Sidebar: Live Travel Readiness Check & Safeguarding */}
          <aside className="space-y-5 lg:col-span-4 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-lg border border-brand bg-white">
              <div className="flex items-center gap-2 bg-brand px-5 py-3.5 text-white">
                <ShieldCheck className="h-5 w-5 text-saffron" aria-hidden="true" />
                <h2 className="font-serif text-lg font-semibold">
                  Travel Readiness Check
                </h2>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">Planned Duration</p>
                    <p className="text-ink-muted">
                      {readiness.invalidDates
                        ? 'Check dates: departure is before arrival.'
                        : readiness.tripDays !== null
                          ? `${readiness.tripDays} day(s) in India`
                          : 'Enter arrival & departure dates'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 border-t border-hairline pt-3">
                  <PlaneLanding className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">Arrival Hub</p>
                    <p className="text-ink-muted">
                      {arrivalMode.toUpperCase()} &middot; {arrivalHub}
                      {flightOrTrainNumber ? ` (${flightOrTrainNumber})` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 border-t border-hairline pt-3">
                  <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">Visa &amp; Passport Check</p>
                    {readiness.visaAlert ? (
                      <p className="mt-0.5 flex items-start gap-1 font-medium text-danger">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{readiness.visaAlert}</span>
                      </p>
                    ) : visaType === 'not_applicable' ? (
                      <p className="text-success">Visa check not required (OCI / N/A).</p>
                    ) : visaExpiryDate ? (
                      <p className="text-success">Visa date covers departure.</p>
                    ) : (
                      <p className="text-ink-muted">Add visa expiry date for an instant validity check.</p>
                    )}

                    {readiness.passportAlert ? (
                      <p className="mt-1 flex items-start gap-1 font-medium text-warning">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{readiness.passportAlert}</span>
                      </p>
                    ) : passportExpiryDate ? (
                      <p className="mt-1 text-success">Passport meets 6-month buffer.</p>
                    ) : (
                      <p className="mt-1 text-ink-muted">Add passport expiry date for 6-month rule check.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <SafeguardingNotice compact />
          </aside>
        </div>
      </Container>
    </section>
  );
}
