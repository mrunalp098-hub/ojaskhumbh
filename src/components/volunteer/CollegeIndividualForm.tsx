import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { VolunteerCategory } from '../../types/database';
import {
  collegeIndividualSchema,
  type CollegeIndividualValues,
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

export function CollegeIndividualForm() {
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
  } = useForm<CollegeIndividualValues>({
    resolver: zodResolver(collegeIndividualSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      college: '',
      department: '',
      academicYear: '',
      studentId: '',
      skills: [],
      languages: ['en'],
      interests: [],
      preferredDates: '',
      availability: '',
      consent: false,
      website: '',
    },
  });

  const onSubmit = async (values: CollegeIndividualValues) => {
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
        category: VolunteerCategory.COLLEGE,
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        details: {
          mode: 'individual_student',
          college: values.college,
          department: values.department,
          academicYear: values.academicYear,
          studentId: values.studentId || null,
        },
        skills: values.skills,
        languages: values.languages,
        interests: values.interests,
        preferredDates: values.preferredDates || undefined,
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
      <HoneypotField id="col-ind-website" {...register('website')} />
      <FormErrorBanner message={submitError} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          id="col-ind-fullName"
          label={t('volunteerRegister.fields.fullName')}
          required
          error={errors.fullName?.message}
        >
          <TextInput
            id="col-ind-fullName"
            autoComplete="name"
            hasError={Boolean(errors.fullName)}
            {...register('fullName')}
          />
        </FormField>

        <FormField
          id="col-ind-email"
          label={t('volunteerRegister.fields.email')}
          required
          error={errors.email?.message}
        >
          <TextInput
            id="col-ind-email"
            type="email"
            autoComplete="email"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="col-ind-phone"
          label={t('volunteerRegister.fields.phone')}
          required
          error={errors.phone?.message}
        >
          <TextInput
            id="col-ind-phone"
            type="tel"
            autoComplete="tel"
            hasError={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>

        <FormField
          id="col-ind-college"
          label={t('volunteerRegister.fields.college')}
          required
          error={errors.college?.message}
        >
          <TextInput
            id="col-ind-college"
            hasError={Boolean(errors.college)}
            {...register('college')}
          />
        </FormField>

        <FormField
          id="col-ind-department"
          label={t('volunteerRegister.fields.department')}
          required
          error={errors.department?.message}
        >
          <TextInput
            id="col-ind-department"
            hasError={Boolean(errors.department)}
            {...register('department')}
          />
        </FormField>

        <FormField
          id="col-ind-academicYear"
          label={t('volunteerRegister.fields.academicYear')}
          required
          error={errors.academicYear?.message}
        >
          <TextInput
            id="col-ind-academicYear"
            hasError={Boolean(errors.academicYear)}
            {...register('academicYear')}
          />
        </FormField>

        <FormField
          id="col-ind-studentId"
          label={t('volunteerRegister.fields.studentId')}
          optional
          error={errors.studentId?.message}
        >
          <TextInput
            id="col-ind-studentId"
            hasError={Boolean(errors.studentId)}
            {...register('studentId')}
          />
        </FormField>

        <FormField
          id="col-ind-preferredDates"
          label={t('volunteerRegister.fields.preferredDates')}
          optional
          error={errors.preferredDates?.message}
        >
          <TextInput
            id="col-ind-preferredDates"
            hasError={Boolean(errors.preferredDates)}
            {...register('preferredDates')}
          />
        </FormField>
      </div>

      <FormField
        id="col-ind-availability"
        label={t('volunteerRegister.fields.availability')}
        optional
        error={errors.availability?.message}
      >
        <TextInput
          id="col-ind-availability"
          hasError={Boolean(errors.availability)}
          {...register('availability')}
        />
      </FormField>

      <FormField
        id="col-ind-skills"
        label={t('volunteerRegister.fields.skills')}
        optional
        error={errors.skills?.message}
      >
        <Controller
          control={control}
          name="skills"
          render={({ field }) => (
            <MultiSelectTags
              id="col-ind-skills"
              options={skillOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.skills)}
            />
          )}
        />
      </FormField>

      <FormField
        id="col-ind-languages"
        label={t('volunteerRegister.fields.languages')}
        optional
        error={errors.languages?.message}
      >
        <Controller
          control={control}
          name="languages"
          render={({ field }) => (
            <MultiSelectTags
              id="col-ind-languages"
              options={languageOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.languages)}
            />
          )}
        />
      </FormField>

      <FormField
        id="col-ind-interests"
        label={t('volunteerRegister.fields.interests')}
        required
        error={errors.interests?.message}
      >
        <Controller
          control={control}
          name="interests"
          render={({ field }) => (
            <MultiSelectTags
              id="col-ind-interests"
              options={opportunityOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.interests)}
            />
          )}
        />
      </FormField>

      <ConsentCheckbox
        id="col-ind-consent"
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
