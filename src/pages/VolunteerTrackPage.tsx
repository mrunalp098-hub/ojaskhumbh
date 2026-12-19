import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, Search, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApplicationStatus, type ApplicationTracking } from '../types/database';
import {
  trackApplicationSchema,
  type TrackApplicationValues,
} from '../lib/formSchemas';
import { TRACKING_STATUS_ORDER } from '../lib/formOptions';
import { trackApplication } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import {
  FormErrorBanner,
  FormField,
  SubmitButtonContent,
  TextInput,
} from '../components/forms';

function formatTrackingDate(value: unknown, formatDate: (d: Date | number | string) => string): string | null {
  if (!value) return null;
  if (value instanceof Date) return formatDate(value);
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return formatDate((value as { toDate: () => Date }).toDate());
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return formatDate(value);
  }
  return null;
}

export function VolunteerTrackPage() {
  const { t } = useTranslation();
  const { formatDate } = useLanguage();
  const [searchParams] = useSearchParams();
  const [result, setResult] = useState<ApplicationTracking | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TrackApplicationValues>({
    resolver: zodResolver(trackApplicationSchema),
    defaultValues: {
      referenceId: searchParams.get('ref') ?? '',
      email: '',
    },
  });

  const onSubmit = async (values: TrackApplicationValues) => {
    setLookupError(null);
    setResult(null);
    try {
      const tracking = await trackApplication(values.referenceId, values.email);
      setResult(tracking);
    } catch {
      // Never disclose whether the reference ID or email existed.
      setLookupError(t('volunteerTrack.notFound'));
    }
  };

  const submittedLabel = result ? formatTrackingDate(result.createdAt, formatDate) : null;
  const activeStepIndex = result
    ? TRACKING_STATUS_ORDER.indexOf(
        result.status as (typeof TRACKING_STATUS_ORDER)[number],
      )
    : -1;
  const isRejected = result?.status === ApplicationStatus.REJECTED;

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        <SectionHeading
          as="h1"
          eyebrow={t('volunteerTrack.eyebrow')}
          title={t('volunteerTrack.title')}
          subtitle={t('volunteerTrack.subtitle')}
        />

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="mt-10 rounded-2xl border border-hairline bg-white p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField
              id="track-ref"
              label={t('volunteerTrack.referenceLabel')}
              required
              error={errors.referenceId?.message}
            >
              <TextInput
                id="track-ref"
                placeholder={t('volunteerTrack.referencePlaceholder')}
                hasError={Boolean(errors.referenceId)}
                {...register('referenceId')}
              />
            </FormField>

            <FormField
              id="track-email"
              label={t('volunteerTrack.emailLabel')}
              required
              error={errors.email?.message}
            >
              <TextInput
                id="track-email"
                type="email"
                autoComplete="email"
                hasError={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>
          </div>

          <FormErrorBanner message={lookupError} />

          <div>
            <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
              {isSubmitting ? (
                <SubmitButtonContent isSubmitting label={t('volunteerTrack.submit')} />
              ) : (
                <>
                  <Search aria-hidden="true" className="h-4 w-4" />
                  <span>{t('volunteerTrack.submit')}</span>
                </>
              )}
            </Button>
          </div>
        </form>

        {result && (
          <section
            aria-live="polite"
            className="mt-8 rounded-2xl border border-hairline bg-white p-6 sm:p-8 shadow-xs"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-hairline pb-5">
              <div>
                <p className="font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink-subtle">
                  {t('forms.referenceIdLabel')}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-brand-deep">
                  {result.referenceId}
                </p>
              </div>
              <div className="flex flex-wrap gap-6 text-sm">
                <div>
                  <p className="font-sans text-xs text-ink-subtle">
                    {t('volunteerTrack.categoryLabel')}
                  </p>
                  <p className="font-sans font-medium text-brand-deep">
                    {t(`volunteerTrack.categories.${result.category}`)}
                  </p>
                </div>
                {submittedLabel && (
                  <div>
                    <p className="font-sans text-xs text-ink-subtle">
                      {t('volunteerTrack.submittedOn')}
                    </p>
                    <p className="font-sans font-medium text-brand-deep">
                      {submittedLabel}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6">
              <h2 className="font-serif text-xl font-medium text-brand-deep">
                {t('volunteerTrack.timelineTitle')}
              </h2>

              <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-4">
                {[...TRACKING_STATUS_ORDER, ApplicationStatus.REJECTED].map((step) => {
                  const isCurrent = result.status === step;
                  const isStepRejected = step === ApplicationStatus.REJECTED;
                  const completed =
                    !isRejected &&
                    !isStepRejected &&
                    activeStepIndex >= 0 &&
                    TRACKING_STATUS_ORDER.indexOf(step as (typeof TRACKING_STATUS_ORDER)[number]) <= activeStepIndex;

                  return (
                    <li
                      key={step}
                      className={`flex items-center gap-3 rounded-xl border p-3.5 ${
                        isCurrent && isStepRejected
                          ? 'border-red-300 bg-red-50 text-red-900'
                          : isCurrent || completed
                            ? 'border-brand/40 bg-brand/6 text-brand-deep'
                            : 'border-hairline bg-ivory/60 text-ink-subtle'
                      }`}
                    >
                      {isStepRejected && isCurrent ? (
                        <XCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-red-700" />
                      ) : completed || isCurrent ? (
                        <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-saffron" />
                      ) : (
                        <Clock aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-subtle/60" />
                      )}
                      <span className="font-sans text-sm font-medium">
                        {t(`volunteerTrack.statuses.${step}`)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
        )}
      </Container>
    </div>
  );
}
