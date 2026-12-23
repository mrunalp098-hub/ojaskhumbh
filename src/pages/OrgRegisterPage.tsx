import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SafeguardingNotice } from '../components/SafeguardingNotice';
import { SectionHeading } from '../components/SectionHeading';
import {
  extractHelpTypeLabel,
  generateIdempotencyKey,
  isOfficialDomainEmail,
} from '../lib/matchingEngine';
import { submitOrganizationRegistration } from '../lib/platformRepository';
import { HelpType, OrganizationType } from '../types/platform';

const HELP_TYPES = Object.values(HelpType);

export function OrgRegisterPage() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [type, setType] = useState<OrganizationType>(OrganizationType.NGO);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [address, setAddress] = useState('');
  const [representativeName, setRepresentativeName] = useState('');
  const [representativeDesignation, setRepresentativeDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [volunteerCapacity, setVolunteerCapacity] = useState('10');
  const [preferredActivities, setPreferredActivities] = useState<HelpType[]>([HelpType.GENERAL]);
  const [preferredDates, setPreferredDates] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [safeguardingAccepted, setSafeguardingAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey] = useState(() => generateIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; orgCode: string } | null>(null);

  function toggleActivity(act: HelpType) {
    setPreferredActivities((prev) =>
      prev.includes(act) ? prev.filter((item) => item !== act) : [...prev, act],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (honeypot) return;
    setError(null);

    if (!isOfficialDomainEmail(officialEmail)) {
      setError(t('org.errors.domainEmail'));
      return;
    }
    if (!consentAccepted || !safeguardingAccepted) {
      setError(t('org.errors.consent'));
      return;
    }
    if (preferredActivities.length === 0) {
      setError(t('org.errors.activities'));
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitOrganizationRegistration(
        {
          name: name.trim(),
          type,
          registrationNumber: registrationNumber.trim(),
          officialEmail: officialEmail.trim(),
          address: address.trim(),
          representativeName: representativeName.trim(),
          representativeDesignation: representativeDesignation.trim(),
          phone: phone.trim(),
          volunteerCapacity: Math.max(1, Number(volunteerCapacity) || 1),
          preferredActivities,
          preferredDates: preferredDates.trim(),
        },
        idempotencyKey,
      );
      setResult({ id: response.id, orgCode: response.orgCode });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('org.errors.submit'));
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
                {t('org.success.title')}
              </h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t('org.success.body')}
            </p>
            <div className="mt-6 rounded-lg border border-hairline bg-ivory p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                {t('org.success.codeLabel')}
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-brand">{result.orgCode}</p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to="/org" variant="brand">
                {t('institutional.orgPortal')}
              </Button>
              <Button to="/" variant="secondary">
                {t('nav.home')}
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
          eyebrow={t('org.eyebrow')}
          title={t('org.registerTitle')}
          subtitle={t('org.registerSubtitle')}
        />

        <SafeguardingNotice compact />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-6 rounded-lg border border-hairline bg-white p-6 sm:p-8"
        >
          <div aria-hidden="true" className="hidden">
            <label htmlFor="org-website">Website</label>
            <input
              id="org-website"
              type="text"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="org-name" className="block text-sm font-medium text-ink">
                {t('org.fields.name')} *
              </label>
              <input
                id="org-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-type" className="block text-sm font-medium text-ink">
                {t('org.fields.type')} *
              </label>
              <select
                id="org-type"
                value={type}
                onChange={(e) => setType(e.target.value as OrganizationType)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              >
                <option value={OrganizationType.COMPANY}>{t('org.types.company')}</option>
                <option value={OrganizationType.COLLEGE}>{t('org.types.college')}</option>
                <option value={OrganizationType.NGO}>{t('org.types.ngo')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="org-reg" className="block text-sm font-medium text-ink">
                {t('org.fields.registrationNumber')} *
              </label>
              <input
                id="org-reg"
                required
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-email" className="block text-sm font-medium text-ink">
                {t('org.fields.officialEmail')} *
              </label>
              <input
                id="org-email"
                type="email"
                required
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
                placeholder="coordinator@organization.org"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-rep" className="block text-sm font-medium text-ink">
                {t('org.fields.representativeName')} *
              </label>
              <input
                id="org-rep"
                required
                value={representativeName}
                onChange={(e) => setRepresentativeName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-desig" className="block text-sm font-medium text-ink">
                {t('org.fields.designation')} *
              </label>
              <input
                id="org-desig"
                required
                value={representativeDesignation}
                onChange={(e) => setRepresentativeDesignation(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-phone" className="block text-sm font-medium text-ink">
                {t('org.fields.phone')} *
              </label>
              <input
                id="org-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-capacity" className="block text-sm font-medium text-ink">
                {t('org.fields.capacity')} *
              </label>
              <input
                id="org-capacity"
                type="number"
                min={1}
                max={10000}
                required
                value={volunteerCapacity}
                onChange={(e) => setVolunteerCapacity(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="org-address" className="block text-sm font-medium text-ink">
              {t('org.fields.address')} *
            </label>
            <textarea
              id="org-address"
              required
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="org-dates" className="block text-sm font-medium text-ink">
              {t('org.fields.preferredDates')} *
            </label>
            <input
              id="org-dates"
              required
              value={preferredDates}
              onChange={(e) => setPreferredDates(e.target.value)}
              placeholder="e.g. August 2027 – September 2027"
              className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-ink">
              {t('org.fields.activities')} *
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HELP_TYPES.map((act) => (
                <label
                  key={act}
                  className="flex items-center gap-2 rounded-lg border border-hairline bg-ivory px-3 py-2 text-sm text-ink cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={preferredActivities.includes(act)}
                    onChange={() => toggleActivity(act)}
                    className="h-4 w-4 accent-brand"
                  />
                  <span>{extractHelpTypeLabel(act)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-3 border-t border-hairline pt-5">
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={safeguardingAccepted}
                onChange={(e) => setSafeguardingAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>{t('org.fields.safeguardingDeclaration')}</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>{t('org.fields.consentDeclaration')}</span>
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-danger bg-ivory px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full sm:w-auto">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{t('org.submit')}</span>
          </Button>
        </form>
      </Container>
    </section>
  );
}
