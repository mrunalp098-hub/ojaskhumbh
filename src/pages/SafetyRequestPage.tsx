import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AssistanceType } from '../types/database';
import { ASSISTANCE_TYPE_OPTIONS } from '../lib/formOptions';
import {
  assistanceRequestSchema,
  type AssistanceRequestValues,
} from '../lib/formSchemas';
import { submitAssistanceRequest } from '../lib/repository';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import {
  ConsentCheckbox,
  FormErrorBanner,
  FormField,
  FormSuccessCard,
  HoneypotField,
  SelectInput,
  SubmitButtonContent,
  TextArea,
  TextInput,
  useSpamGuard,
} from '../components/forms';

export function SafetyRequestPage() {
  const { t } = useTranslation();
  const { checkSpam, resetTimer } = useSpamGuard();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssistanceRequestValues>({
    resolver: zodResolver(assistanceRequestSchema),
    defaultValues: {
      type: AssistanceType.SUPPORT,
      name: '',
      phone: '',
      email: '',
      message: '',
      consent: false,
      website: '',
    },
  });

  const onSubmit = async (values: AssistanceRequestValues) => {
    setSubmitError(null);
    const spam = checkSpam(values.website);
    if (spam === 'honeypot') {
      setSubmitError(t('forms.validation.spamBlocked'));
      return;
    }
    if (spam === 'too_fast') {
      setSubmitError(t('forms.spamTooFast'));
      return;
    }

    try {
      const result = await submitAssistanceRequest({
        type: values.type,
        name: values.name,
        email: values.email,
        phone: values.phone,
        message: values.message,
      });
      setReferenceId(result.referenceId);
    } catch {
      setSubmitError(t('forms.errorRetry'));
    }
  };

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        <SectionHeading
          as="h1"
          eyebrow={t('safetyRequest.eyebrow')}
          title={t('safetyRequest.title')}
          subtitle={t('safetyRequest.subtitle')}
        />

        <div
          role="note"
          className="mt-8 rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-6 text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="font-sans text-sm font-semibold">
                {t('safetyRequest.emergencyBannerTitle')}
              </h2>
              <p className="mt-1 font-sans text-sm leading-relaxed text-amber-900">
                {t('safetyRequest.emergencyBannerText')}
              </p>
              <div className="mt-3 rounded-xl border border-amber-200 bg-white/80 px-4 py-3">
                <p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-amber-800">
                  {t('safetyRequest.emergencyNumbersLabel')}
                </p>
                <p className="mt-1 font-sans text-sm text-ink-muted">
                  {t('safetyRequest.emergencyNumbersPlaceholder')}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8">
          {referenceId ? (
            <FormSuccessCard
              title={t('safetyRequest.success.title')}
              description={t('safetyRequest.success.description')}
              referenceId={referenceId}
              onReset={() => {
                reset();
                resetTimer();
                setReferenceId(null);
                setSubmitError(null);
              }}
            />
          ) : (
            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="rounded-2xl border border-hairline bg-white p-6 sm:p-9 shadow-xs space-y-6"
            >
              <HoneypotField id="safety-website" {...register('website')} />
              <FormErrorBanner message={submitError} />

              <FormField
                id="safety-type"
                label={t('safetyRequest.fields.type')}
                required
                error={errors.type?.message}
              >
                <SelectInput
                  id="safety-type"
                  hasError={Boolean(errors.type)}
                  {...register('type')}
                >
                  {ASSISTANCE_TYPE_OPTIONS.map((typeValue) => (
                    <option key={typeValue} value={typeValue}>
                      {t(`safetyRequest.types.${typeValue}`)}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <FormField
                  id="safety-name"
                  label={t('safetyRequest.fields.name')}
                  required
                  error={errors.name?.message}
                >
                  <TextInput
                    id="safety-name"
                    autoComplete="name"
                    hasError={Boolean(errors.name)}
                    {...register('name')}
                  />
                </FormField>

                <FormField
                  id="safety-phone"
                  label={t('safetyRequest.fields.phone')}
                  required
                  error={errors.phone?.message}
                >
                  <TextInput
                    id="safety-phone"
                    type="tel"
                    autoComplete="tel"
                    hasError={Boolean(errors.phone)}
                    {...register('phone')}
                  />
                </FormField>
              </div>

              <FormField
                id="safety-email"
                label={t('safetyRequest.fields.email')}
                required
                error={errors.email?.message}
              >
                <TextInput
                  id="safety-email"
                  type="email"
                  autoComplete="email"
                  hasError={Boolean(errors.email)}
                  {...register('email')}
                />
              </FormField>

              <FormField
                id="safety-message"
                label={t('safetyRequest.fields.message')}
                required
                error={errors.message?.message}
              >
                <TextArea
                  id="safety-message"
                  rows={5}
                  hasError={Boolean(errors.message)}
                  {...register('message')}
                />
              </FormField>

              <ConsentCheckbox
                id="safety-consent"
                error={errors.consent?.message}
                {...register('consent')}
              />

              <div>
                <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
                  <SubmitButtonContent isSubmitting={isSubmitting} label={t('forms.submit')} />
                </Button>
              </div>
            </form>
          )}
        </div>
      </Container>
    </div>
  );
}
