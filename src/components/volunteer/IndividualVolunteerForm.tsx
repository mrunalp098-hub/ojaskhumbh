import { useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { VolunteerCategory } from '../../types/database';
import {
  individualVolunteerSchema,
  type IndividualVolunteerValues,
} from '../../lib/formSchemas';
import { submitVolunteerApplication } from '../../lib/repository';
import { Button } from '../Button';
import {
  ConsentCheckbox,
  FormErrorBanner,
  FormField,
  FormSuccessCard,
  HoneypotField,
  MultiSelectTags,
  SubmitButtonContent,
  TextInput,
  useSpamGuard,
} from '../forms';
import { useVolunteerTagOptions } from './volunteerHelpers';

export function IndividualVolunteerForm() {
  const { t } = useTranslation();
  const { skillOptions, opportunityOptions, languageOptions } = useVolunteerTagOptions();
  const { checkSpam, resetTimer } = useSpamGuard();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IndividualVolunteerValues>({
    resolver: zodResolver(individualVolunteerSchema) as Resolver<IndividualVolunteerValues>,
    defaultValues: {
      fullName: '',
      age: undefined as unknown as number,
      email: '',
      phone: '',
      city: '',
      skills: [],
      languages: ['en'],
      interests: [],
      availability: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      consent: false,
      website: '',
    },
  });

  const onSubmit = async (values: IndividualVolunteerValues) => {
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
      const result = await submitVolunteerApplication({
        category: VolunteerCategory.INDIVIDUAL,
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        details: {
          age: values.age,
          city: values.city,
          emergencyContactName: values.emergencyContactName,
          emergencyContactPhone: values.emergencyContactPhone,
        },
        skills: values.skills,
        languages: values.languages,
        interests: values.interests,
        availability: values.availability || undefined,
        consent: true,
      });
      setReferenceId(result.referenceId);
    } catch {
      setSubmitError(t('forms.errorRetry'));
    }
  };

  if (referenceId) {
    return (
      <FormSuccessCard
        title={t('volunteerRegister.success.title')}
        description={t('volunteerRegister.success.description')}
        referenceId={referenceId}
        showTrackLink
        onReset={() => {
          reset();
          resetTimer();
          setReferenceId(null);
          setSubmitError(null);
        }}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <HoneypotField id="ind-website" {...register('website')} />
      <FormErrorBanner message={submitError} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          id="ind-fullName"
          label={t('volunteerRegister.fields.fullName')}
          required
          error={errors.fullName?.message}
        >
          <TextInput
            id="ind-fullName"
            autoComplete="name"
            hasError={Boolean(errors.fullName)}
            {...register('fullName')}
          />
        </FormField>

        <FormField
          id="ind-age"
          label={t('volunteerRegister.fields.age')}
          required
          helperText={t('volunteerRegister.fields.ageHelper')}
          error={errors.age?.message}
        >
          <TextInput
            id="ind-age"
            type="number"
            min={1}
            max={110}
            hasError={Boolean(errors.age)}
            {...register('age')}
          />
        </FormField>

        <FormField
          id="ind-email"
          label={t('volunteerRegister.fields.email')}
          required
          error={errors.email?.message}
        >
          <TextInput
            id="ind-email"
            type="email"
            autoComplete="email"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="ind-phone"
          label={t('volunteerRegister.fields.phone')}
          required
          error={errors.phone?.message}
        >
          <TextInput
            id="ind-phone"
            type="tel"
            autoComplete="tel"
            hasError={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>

        <FormField
          id="ind-city"
          label={t('volunteerRegister.fields.city')}
          required
          error={errors.city?.message}
        >
          <TextInput
            id="ind-city"
            hasError={Boolean(errors.city)}
            {...register('city')}
          />
        </FormField>

        <FormField
          id="ind-availability"
          label={t('volunteerRegister.fields.availability')}
          optional
          error={errors.availability?.message}
        >
          <TextInput
            id="ind-availability"
            hasError={Boolean(errors.availability)}
            {...register('availability')}
          />
        </FormField>

        <FormField
          id="ind-emergencyName"
          label={t('volunteerRegister.fields.emergencyContactName')}
          required
          error={errors.emergencyContactName?.message}
        >
          <TextInput
            id="ind-emergencyName"
            hasError={Boolean(errors.emergencyContactName)}
            {...register('emergencyContactName')}
          />
        </FormField>

        <FormField
          id="ind-emergencyPhone"
          label={t('volunteerRegister.fields.emergencyContactPhone')}
          required
          error={errors.emergencyContactPhone?.message}
        >
          <TextInput
            id="ind-emergencyPhone"
            type="tel"
            hasError={Boolean(errors.emergencyContactPhone)}
            {...register('emergencyContactPhone')}
          />
        </FormField>
      </div>

      <FormField
        id="ind-skills"
        label={t('volunteerRegister.fields.skills')}
        optional
        error={errors.skills?.message}
      >
        <Controller
          control={control}
          name="skills"
          render={({ field }) => (
            <MultiSelectTags
              id="ind-skills"
              options={skillOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.skills)}
            />
          )}
        />
      </FormField>

      <FormField
        id="ind-languages"
        label={t('volunteerRegister.fields.languages')}
        optional
        error={errors.languages?.message}
      >
        <Controller
          control={control}
          name="languages"
          render={({ field }) => (
            <MultiSelectTags
              id="ind-languages"
              options={languageOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.languages)}
            />
          )}
        />
      </FormField>

      <FormField
        id="ind-interests"
        label={t('volunteerRegister.fields.interests')}
        required
        error={errors.interests?.message}
      >
        <Controller
          control={control}
          name="interests"
          render={({ field }) => (
            <MultiSelectTags
              id="ind-interests"
              options={opportunityOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.interests)}
            />
          )}
        />
      </FormField>

      <ConsentCheckbox
        id="ind-consent"
        error={errors.consent?.message}
        {...register('consent')}
      />

      <div>
        <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
          <SubmitButtonContent isSubmitting={isSubmitting} label={t('forms.submit')} />
        </Button>
      </div>
    </form>
  );
}
