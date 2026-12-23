import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SafeguardingNotice } from '../components/SafeguardingNotice';
import { SectionHeading } from '../components/SectionHeading';
import { LANGUAGES, type LanguageCode } from '../i18n/languages';
import {
  BRIEFING_QUIZ_QUESTIONS,
  extractHelpTypeLabel,
  generateIdempotencyKey,
  gradeBriefingQuiz,
} from '../lib/matchingEngine';
import { submitVolunteerOnboarding } from '../lib/platformRepository';
import { HelpType, LanguageProficiency } from '../types/platform';

export function VolunteerOnboardingPage() {
  const { t } = useTranslation();
  const [orgCode, setOrgCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [primaryLang, setPrimaryLang] = useState<LanguageCode>('en');
  const [proficiency, setProficiency] = useState<LanguageProficiency>(LanguageProficiency.FLUENT);
  const [skills, setSkills] = useState<HelpType[]>([HelpType.GENERAL]);
  const [availabilityDates, setAvailabilityDates] = useState('2027-08-15');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [isOver18, setIsOver18] = useState(false);
  const [conductAccepted, setConductAccepted] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey] = useState(() => generateIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ volunteerCode: string; stage: string } | null>(null);

  function toggleSkill(skill: HelpType) {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (honeypot) return;
    setError(null);

    if (!isOver18 || !conductAccepted || !consentAccepted) {
      setError(t('volunteerOnboarding.errors.declarations'));
      return;
    }
    if (skills.length === 0) {
      setError(t('volunteerOnboarding.errors.skills'));
      return;
    }

    const graded = gradeBriefingQuiz(quizAnswers);
    if (!graded.passed) {
      setError(t('volunteerOnboarding.errors.quiz'));
      return;
    }

    setSubmitting(true);
    try {
      const dates = availabilityDates
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);

      const response = await submitVolunteerOnboarding(
        {
          orgCode: orgCode.trim() || undefined,
          fullName: fullName.trim(),
          email: email.trim(),
          city: city.trim(),
          languages: [{ code: primaryLang, proficiency }],
          skills,
          availabilityDates: dates.length > 0 ? dates : ['2027-08-15'],
          emergencyContactName: emergencyContactName.trim(),
          emergencyContactPhone: emergencyContactPhone.trim(),
          isOver18: true,
          briefingCompleted: true,
          briefingScore: graded.score,
        },
        idempotencyKey,
      );
      setResult({ volunteerCode: response.volunteerCode, stage: response.stage });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('volunteerOnboarding.errors.submit'));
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
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              <h1 className="font-serif text-2xl font-semibold text-ink">
                {t('volunteerOnboarding.success.title')}
              </h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t('volunteerOnboarding.success.body')}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-hairline bg-ivory p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  {t('volunteerId.idNumber')}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-brand">
                  {result.volunteerCode}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  {t('volunteerOnboarding.success.stage')}
                </p>
                <p className="mt-1 text-sm font-semibold uppercase text-info">
                  {result.stage.replace('_', ' ')}
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to="/volunteer/dashboard" variant="brand">
                {t('institutional.volunteerPortal')}
              </Button>
              <Button to={`/verify/${encodeURIComponent(result.volunteerCode)}`} variant="secondary">
                {t('volunteerId.openPublicLink')}
              </Button>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <section className="bg-ivory py-28">
      <Container size="narrow" className="space-y-8">
        <SectionHeading
          as="h1"
          eyebrow={t('volunteerOnboarding.eyebrow')}
          title={t('volunteerOnboarding.title')}
          subtitle={t('volunteerOnboarding.subtitle')}
        />

        <SafeguardingNotice compact />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-6 rounded-lg border border-hairline bg-white p-6 sm:p-8"
        >
          <div aria-hidden="true" className="hidden">
            <input type="text" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="vol-name" className="block text-sm font-medium text-ink">
                {t('volunteerOnboarding.fields.fullName')} *
              </label>
              <input
                id="vol-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="vol-email" className="block text-sm font-medium text-ink">
                {t('volunteerOnboarding.fields.email')} *
              </label>
              <input
                id="vol-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="vol-city" className="block text-sm font-medium text-ink">
                {t('volunteerOnboarding.fields.city')} *
              </label>
              <input
                id="vol-city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="vol-org-code" className="block text-sm font-medium text-ink">
                {t('volunteerOnboarding.fields.orgCode')}
              </label>
              <input
                id="vol-org-code"
                value={orgCode}
                onChange={(e) => setOrgCode(e.target.value)}
                placeholder="ORG-2027-XXXXXX (optional)"
                className="mt-1.5 w-full rounded-lg border border-hairline px-3 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="vol-lang" className="block text-sm font-medium text-ink">
                {t('volunteerOnboarding.fields.language')} *
              </label>
              <select
                id="vol-lang"
                value={primaryLang}
                onChange={(e) => setPrimaryLang(e.target.value as LanguageCode)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.englishName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="vol-prof" className="block text-sm font-medium text-ink">
                {t('volunteerOnboarding.fields.proficiency')} *
              </label>
              <select
                id="vol-prof"
                value={proficiency}
                onChange={(e) => setProficiency(e.target.value as LanguageProficiency)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm"
              >
                <option value={LanguageProficiency.BASIC}>Basic</option>
                <option value={LanguageProficiency.CONVERSATIONAL}>Conversational</option>
                <option value={LanguageProficiency.FLUENT}>Fluent</option>
                <option value={LanguageProficiency.NATIVE}>Native</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="vol-dates" className="block text-sm font-medium text-ink">
              {t('volunteerOnboarding.fields.availabilityDates')} *
            </label>
            <input
              id="vol-dates"
              required
              value={availabilityDates}
              onChange={(e) => setAvailabilityDates(e.target.value)}
              placeholder="2027-08-15, 2027-08-16"
              className="mt-1.5 w-full rounded-lg border border-hairline px-3 py-2.5 text-sm"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-ink">
              {t('volunteerOnboarding.fields.skills')} *
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.values(HelpType).map((skill) => (
                <label
                  key={skill}
                  className="flex items-center gap-2 rounded-lg border border-hairline bg-ivory px-3 py-2 text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={skills.includes(skill)}
                    onChange={() => toggleSkill(skill)}
                    className="h-4 w-4 accent-brand"
                  />
                  <span>{extractHelpTypeLabel(skill)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Sensitive Emergency Contact Section */}
          <div className="rounded-lg border border-hairline bg-ivory p-4">
            <h2 className="text-sm font-semibold text-brand">
              {t('volunteerOnboarding.fields.emergencyHeading')}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {t('volunteerOnboarding.fields.emergencySensitiveNote')}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                required
                placeholder={t('volunteerOnboarding.fields.emergencyName')}
                aria-label={t('volunteerOnboarding.fields.emergencyName')}
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                className="rounded-lg border border-hairline bg-white px-3 py-2 text-sm"
              />
              <input
                required
                type="tel"
                placeholder={t('volunteerOnboarding.fields.emergencyPhone')}
                aria-label={t('volunteerOnboarding.fields.emergencyPhone')}
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                className="rounded-lg border border-hairline bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Mandatory Briefing & Quiz */}
          <div className="space-y-4 rounded-lg border border-brand bg-ivory p-5">
            <div>
              <h2 className="font-serif text-xl font-semibold text-brand">
                {t('volunteerOnboarding.briefing.title')}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {t('volunteerOnboarding.briefing.intro')}
              </p>
            </div>
            {BRIEFING_QUIZ_QUESTIONS.map((q, idx) => (
              <fieldset key={q.id} className="rounded-lg border border-hairline bg-white p-4">
                <legend className="text-sm font-medium text-ink">
                  {idx + 1}. {q.question}
                </legend>
                <div className="mt-2 space-y-2">
                  {q.options.map((opt, optIdx) => (
                    <label key={opt} className="flex items-start gap-2 text-xs text-ink cursor-pointer">
                      <input
                        type="radio"
                        name={q.id}
                        checked={quizAnswers[q.id] === optIdx}
                        onChange={() =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className="mt-0.5 h-4 w-4 accent-brand"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="space-y-3 border-t border-hairline pt-5">
            <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={isOver18}
                onChange={(e) => setIsOver18(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>{t('volunteerOnboarding.declarations.over18')}</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={conductAccepted}
                onChange={(e) => setConductAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>{t('volunteerOnboarding.declarations.conduct')}</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>{t('volunteerOnboarding.declarations.consent')}</span>
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-danger bg-ivory px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{t('volunteerOnboarding.submit')}</span>
          </Button>
        </form>
      </Container>
    </section>
  );
}
