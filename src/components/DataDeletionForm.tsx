import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { submitAssistanceRequest } from '../lib/repository';
import { isValidEmail, isValidPhone } from '../lib/validation';
import { AssistanceType } from '../types/database';

/**
 * Data deletion request form that writes directly to `assistance_requests`
 * so administrators can review and fulfill deletion requests via /admin/support.
 */
export function DataDeletionForm() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [details, setDetails] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (honeypot.trim().length > 0) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanDetails = details.trim();

    if (!cleanName || cleanName.length > 200) {
      setError(t('legal.deletion.errors.name'));
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError(t('legal.deletion.errors.email'));
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      setError(t('legal.deletion.errors.phone'));
      return;
    }
    if (!cleanDetails) {
      setError(t('legal.deletion.errors.details'));
      return;
    }

    const composedMessage = [
      '[DATA DELETION REQUEST]',
      referenceId.trim() ? `Related Reference ID: ${referenceId.trim().slice(0, 64)}` : '',
      cleanDetails,
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 2000);

    setSubmitting(true);
    try {
      const res = await submitAssistanceRequest({
        type: AssistanceType.OTHER,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        message: composedMessage,
      });
      setSubmittedRef(res.referenceId);
      setName('');
      setEmail('');
      setPhone('');
      setReferenceId('');
      setDetails('');
    } catch {
      setError(t('legal.deletion.errors.submit'));
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-6"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <h3 className="font-serif text-lg font-medium text-emerald-950">
              {t('legal.deletion.successTitle')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-emerald-900">
              {t('legal.deletion.successBody', { referenceId: submittedRef })}
            </p>
            <button
              type="button"
              onClick={() => setSubmittedRef(null)}
              className="mt-4 inline-flex items-center rounded-lg border border-emerald-300 bg-white px-4 py-2 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-50"
            >
              {t('legal.deletion.submitAnother')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-lg border border-hairline bg-white p-6 sm:p-7"
      noValidate
    >
      <div className="flex items-center gap-2 text-brand-deep">
        <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
        <h3 className="font-serif text-xl font-medium">{t('legal.deletion.title')}</h3>
      </div>
      <p className="text-sm leading-relaxed text-ink-muted">{t('legal.deletion.description')}</p>

      {/* Honeypot */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="del-website">Website</label>
        <input
          id="del-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="del-name" className="mb-1.5 block text-xs font-medium text-ink">
            {t('legal.deletion.fields.name')} <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="del-name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-hairline bg-ivory/40 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label htmlFor="del-email" className="mb-1.5 block text-xs font-medium text-ink">
            {t('legal.deletion.fields.email')} <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="del-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-hairline bg-ivory/40 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label htmlFor="del-phone" className="mb-1.5 block text-xs font-medium text-ink">
            {t('legal.deletion.fields.phone')} <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="del-phone"
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-hairline bg-ivory/40 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label htmlFor="del-ref" className="mb-1.5 block text-xs font-medium text-ink">
            {t('legal.deletion.fields.referenceId')}
          </label>
          <input
            id="del-ref"
            type="text"
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            placeholder={t('legal.deletion.fields.referencePlaceholder')}
            className="w-full rounded-lg border border-hairline bg-ivory/40 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
      </div>

      <div>
        <label htmlFor="del-details" className="mb-1.5 block text-xs font-medium text-ink">
          {t('legal.deletion.fields.details')} <span className="text-red-700" aria-hidden="true">*</span>
        </label>
        <textarea
          id="del-details"
          required
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={t('legal.deletion.fields.detailsPlaceholder')}
          className="w-full rounded-lg border border-hairline bg-ivory/40 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron disabled:opacity-60"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {t('legal.deletion.submit')}
      </button>
    </form>
  );
}
