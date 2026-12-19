import { useMemo, useState } from 'react';
import { Controller, useForm, type FieldPath, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, type LanguageCode } from '../i18n/languages';
import { useLanguage } from '../i18n/useLanguage';
import { getCountryOptions } from '../lib/countries';
import {
  ACCOMMODATION_PREF_IDS,
  ARRIVAL_LOCATION_IDS,
  VISITOR_INTEREST_IDS,
} from '../lib/formOptions';
import {
  visitorOnboardingSchema,
  type VisitorOnboardingValues,
} from '../lib/formSchemas';
import { buildSampleItinerary, type SampleItineraryDay } from '../lib/itinerary';
import { submitVisitorRegistrationWithProfile } from '../lib/repository';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import {
  ConsentCheckbox,
  FormErrorBanner,
  FormField,
  FormSuccessCard,
  HoneypotField,
  MultiSelectTags,
  SearchableCountrySelect,
  SelectInput,
  SubmitButtonContent,
  TextArea,
  TextInput,
  useSpamGuard,
} from '../components/forms';

const TOTAL_STEPS = 4;

const STEP_FIELDS: Record<number, FieldPath<VisitorOnboardingValues>[]> = {
  1: ['preferredLanguage', 'country', 'fullName', 'email'],
  2: ['arrivalLocation', 'arrivalDate', 'departureDate', 'numberOfVisitors'],
  3: ['interests', 'accommodationPreference', 'notes'],
  4: ['consent'],
};

export function VisitorOnboardingPage() {
  const { t } = useTranslation();
  const { language, changeLanguage, formatDate } = useLanguage();
  const { checkSpam, resetTimer } = useSpamGuard();
  const [step, setStep] = useState(1);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [sampleDays, setSampleDays] = useState<SampleItineraryDay[]>([]);

  const countries = useMemo(() => getCountryOptions(language), [language]);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VisitorOnboardingValues>({
    resolver: zodResolver(visitorOnboardingSchema) as Resolver<VisitorOnboardingValues>,
    defaultValues: {
      preferredLanguage: language,
      country: '',
      fullName: '',
      email: '',
      arrivalLocation: '',
      arrivalDate: '2027-07-15',
      departureDate: '2027-07-18',
      numberOfVisitors: 2,
      interests: ['ghats', 'temples'],
      accommodationPreference: '',
      notes: '',
      consent: false,
      website: '',
    },
  });

  const interestOptions = useMemo(
    () =>
      VISITOR_INTEREST_IDS.map((id) => ({
        value: id,
        label: t(`onboarding.interests.${id}`),
      })),
    [t, language],
  );

  const handleNext = async () => {
    const valid = await trigger(STEP_FIELDS[step]);
    if (valid && step < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((prev) => prev - 1);
    }
  };

  const onSubmit = async (values: VisitorOnboardingValues) => {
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
      const countryName =
        countries.find((c) => c.code === values.country)?.englishName ?? values.country;

      const result = await submitVisitorRegistrationWithProfile({
        fullName: values.fullName,
        email: values.email,
        country: countryName,
        preferredLanguage: values.preferredLanguage,
        interests: values.interests,
        accommodationPreference: values.accommodationPreference,
        arrivalLocation: values.arrivalLocation,
        arrivalDate: values.arrivalDate,
        departureDate: values.departureDate,
        numberOfVisitors: values.numberOfVisitors,
        notes: values.notes || undefined,
      });

      const itinerary = buildSampleItinerary({
        arrivalDate: values.arrivalDate,
        departureDate: values.departureDate,
        interests: values.interests,
      });

      setSampleDays(itinerary);
      setReferenceId(result.referenceId);
    } catch {
      setSubmitError(t('forms.errorRetry'));
    }
  };

  const reviewValues = step === 4 ? getValues() : null;
  const reviewCountryName = reviewValues
    ? countries.find((c) => c.code === reviewValues.country)?.name ?? reviewValues.country
    : '';

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        <SectionHeading
          as="h1"
          eyebrow={t('onboarding.eyebrow')}
          title={t('onboarding.title')}
          subtitle={t('onboarding.subtitle')}
        />

        <div className="mt-10">
          {referenceId ? (
            <FormSuccessCard
              title={t('onboarding.success.title')}
              description={t('onboarding.success.description')}
              referenceId={referenceId}
              onReset={() => {
                reset({
                  preferredLanguage: language,
                  country: '',
                  fullName: '',
                  email: '',
                  arrivalLocation: '',
                  arrivalDate: '2027-07-15',
                  departureDate: '2027-07-18',
                  numberOfVisitors: 2,
                  interests: ['ghats', 'temples'],
                  accommodationPreference: '',
                  notes: '',
                  consent: false,
                  website: '',
                });
                resetTimer();
                setStep(1);
                setSampleDays([]);
                setReferenceId(null);
                setSubmitError(null);
              }}
            >
              {sampleDays.length > 0 && (
                <div className="mt-6 w-full rounded-2xl border border-gold/40 bg-ivory p-5 sm:p-6">
                  <div className="flex items-center gap-2.5 text-brand">
                    <CalendarDays aria-hidden="true" className="h-5 w-5 text-saffron" />
                    <h3 className="font-serif text-xl font-medium text-brand-deep">
                      {t('onboarding.itinerary.title')}
                    </h3>
                  </div>
                  <p className="mt-2 font-sans text-xs sm:text-sm leading-relaxed text-ink-muted">
                    {t('onboarding.itinerary.disclaimer')}
                  </p>

                  <ol className="mt-5 space-y-3">
                    {sampleDays.map((day) => (
                      <li
                        key={day.dayNumber}
                        className="rounded-xl border border-hairline bg-white p-4"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-saffron">
                            {t('onboarding.itinerary.dayLabel', { day: day.dayNumber })}
                          </span>
                          <span className="font-sans text-xs text-ink-subtle">
                            {formatDate(day.date)}
                          </span>
                        </div>
                        <h4 className="mt-1 font-serif text-lg font-medium text-brand-deep">
                          {t(day.titleKey)}
                        </h4>
                        <p className="mt-1 font-sans text-sm leading-relaxed text-ink-muted">
                          {t(day.descriptionKey)}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </FormSuccessCard>
          ) : (
            <div className="rounded-2xl border border-hairline bg-white p-6 sm:p-9 shadow-xs">
              <div className="mb-8">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-saffron">
                    {t('onboarding.stepProgress', { current: step, total: TOTAL_STEPS })}
                  </span>
                  <span className="font-serif text-base font-medium text-brand-deep">
                    {t(
                      step === 1
                        ? 'onboarding.steps.preferences'
                        : step === 2
                          ? 'onboarding.steps.travel'
                          : step === 3
                            ? 'onboarding.steps.interests'
                            : 'onboarding.steps.review',
                    )}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={step}
                  aria-valuemin={1}
                  aria-valuemax={TOTAL_STEPS}
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-ivory-warm"
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-300"
                    style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
                  />
                </div>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
                <HoneypotField id="onb-website" {...register('website')} />
                <FormErrorBanner message={submitError} />

                {step === 1 && (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <FormField
                      id="onb-language"
                      label={t('onboarding.fields.preferredLanguage')}
                      required
                      helperText={t('onboarding.fields.preferredLanguageHelp')}
                      error={errors.preferredLanguage?.message}
                    >
                      <Controller
                        control={control}
                        name="preferredLanguage"
                        render={({ field }) => (
                          <SelectInput
                            id="onb-language"
                            value={field.value}
                            hasError={Boolean(errors.preferredLanguage)}
                            onChange={(e) => {
                              const nextLang = e.target.value as LanguageCode;
                              field.onChange(nextLang);
                              // Immediately switch website language while preserving all RHF state.
                              void changeLanguage(nextLang);
                            }}
                          >
                            {LANGUAGES.map((entry) => (
                              <option key={entry.code} value={entry.code}>
                                {entry.nativeName}
                              </option>
                            ))}
                          </SelectInput>
                        )}
                      />
                    </FormField>

                    <FormField
                      id="onb-country"
                      label={t('onboarding.fields.country')}
                      required
                      error={errors.country?.message}
                    >
                      <Controller
                        control={control}
                        name="country"
                        render={({ field }) => (
                          <SearchableCountrySelect
                            id="onb-country"
                            value={field.value}
                            onChange={field.onChange}
                            hasError={Boolean(errors.country)}
                          />
                        )}
                      />
                    </FormField>

                    <FormField
                      id="onb-fullName"
                      label={t('onboarding.fields.fullName')}
                      required
                      error={errors.fullName?.message}
                    >
                      <TextInput
                        id="onb-fullName"
                        autoComplete="name"
                        hasError={Boolean(errors.fullName)}
                        {...register('fullName')}
                      />
                    </FormField>

                    <FormField
                      id="onb-email"
                      label={t('onboarding.fields.email')}
                      required
                      error={errors.email?.message}
                    >
                      <TextInput
                        id="onb-email"
                        type="email"
                        autoComplete="email"
                        hasError={Boolean(errors.email)}
                        {...register('email')}
                      />
                    </FormField>
                  </div>
                )}

                {step === 2 && (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <FormField
                      id="onb-arrivalLocation"
                      label={t('onboarding.fields.arrivalLocation')}
                      required
                      error={errors.arrivalLocation?.message}
                    >
                      <SelectInput
                        id="onb-arrivalLocation"
                        hasError={Boolean(errors.arrivalLocation)}
                        {...register('arrivalLocation')}
                      >
                        <option value="">{t('forms.selectPlaceholder')}</option>
                        {ARRIVAL_LOCATION_IDS.map((id) => (
                          <option key={id} value={id}>
                            {t(`onboarding.arrivals.${id}`)}
                          </option>
                        ))}
                      </SelectInput>
                    </FormField>

                    <FormField
                      id="onb-visitors"
                      label={t('onboarding.fields.numberOfVisitors')}
                      required
                      error={errors.numberOfVisitors?.message}
                    >
                      <TextInput
                        id="onb-visitors"
                        type="number"
                        min={1}
                        max={50}
                        hasError={Boolean(errors.numberOfVisitors)}
                        {...register('numberOfVisitors')}
                      />
                    </FormField>

                    <FormField
                      id="onb-arrivalDate"
                      label={t('onboarding.fields.arrivalDate')}
                      required
                      error={errors.arrivalDate?.message}
                    >
                      <TextInput
                        id="onb-arrivalDate"
                        type="date"
                        hasError={Boolean(errors.arrivalDate)}
                        {...register('arrivalDate')}
                      />
                    </FormField>

                    <FormField
                      id="onb-departureDate"
                      label={t('onboarding.fields.departureDate')}
                      required
                      error={errors.departureDate?.message}
                    >
                      <TextInput
                        id="onb-departureDate"
                        type="date"
                        hasError={Boolean(errors.departureDate)}
                        {...register('departureDate')}
                      />
                    </FormField>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-6">
                    <FormField
                      id="onb-interests"
                      label={t('onboarding.fields.interests')}
                      required
                      error={errors.interests?.message}
                    >
                      <Controller
                        control={control}
                        name="interests"
                        render={({ field }) => (
                          <MultiSelectTags
                            id="onb-interests"
                            options={interestOptions}
                            value={field.value}
                            onChange={field.onChange}
                            hasError={Boolean(errors.interests)}
                          />
                        )}
                      />
                    </FormField>

                    <FormField
                      id="onb-accommodation"
                      label={t('onboarding.fields.accommodationPreference')}
                      required
                      error={errors.accommodationPreference?.message}
                    >
                      <SelectInput
                        id="onb-accommodation"
                        hasError={Boolean(errors.accommodationPreference)}
                        {...register('accommodationPreference')}
                      >
                        <option value="">{t('forms.selectPlaceholder')}</option>
                        {ACCOMMODATION_PREF_IDS.map((id) => (
                          <option key={id} value={id}>
                            {t(`onboarding.accommodations.${id}`)}
                          </option>
                        ))}
                      </SelectInput>
                    </FormField>

                    <FormField
                      id="onb-notes"
                      label={t('onboarding.fields.notes')}
                      optional
                      error={errors.notes?.message}
                    >
                      <TextArea
                        id="onb-notes"
                        rows={3}
                        hasError={Boolean(errors.notes)}
                        {...register('notes')}
                      />
                    </FormField>
                  </div>
                )}

                {step === 4 && reviewValues && (
                  <div className="space-y-6">
                    <dl className="grid grid-cols-1 gap-4 rounded-xl border border-hairline bg-ivory/60 p-5 sm:grid-cols-2">
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.fullName')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {reviewValues.fullName}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.email')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {reviewValues.email}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.country')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {reviewCountryName}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.numberOfVisitors')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {reviewValues.numberOfVisitors}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.arrivalDate')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {formatDate(reviewValues.arrivalDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.departureDate')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {formatDate(reviewValues.departureDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.arrivalLocation')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {t(`onboarding.arrivals.${reviewValues.arrivalLocation}`, {
                            defaultValue: reviewValues.arrivalLocation,
                          })}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-sans text-xs text-ink-subtle">
                          {t('onboarding.fields.accommodationPreference')}
                        </dt>
                        <dd className="font-sans text-sm font-medium text-brand-deep">
                          {t(`onboarding.accommodations.${reviewValues.accommodationPreference}`, {
                            defaultValue: reviewValues.accommodationPreference,
                          })}
                        </dd>
                      </div>
                    </dl>

                    <ConsentCheckbox
                      id="onb-consent"
                      error={errors.consent?.message}
                      {...register('consent')}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
                  {step > 1 ? (
                    <Button variant="secondary" size="md" onClick={handleBack}>
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      <span>{t('forms.back')}</span>
                    </Button>
                  ) : (
                    <span />
                  )}

                  {step < TOTAL_STEPS ? (
                    <Button variant="primary" size="md" onClick={handleNext}>
                      <span>{t('forms.next')}</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
                      <SubmitButtonContent
                        isSubmitting={isSubmitting}
                        label={t('onboarding.submit')}
                      />
                    </Button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}
