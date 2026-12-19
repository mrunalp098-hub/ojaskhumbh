import { useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { VolunteerCategory, VolunteerGroupType } from '../../types/database';
import {
  corporateVolunteerSchema,
  type CorporateVolunteerValues,
} from '../../lib/formSchemas';
import {
  submitVolunteerApplication,
  submitVolunteerGroup,
  submitVolunteerParticipants,
} from '../../lib/repository';
import { Button } from '../Button';
import {
  ConsentCheckbox,
  FormErrorBanner,
  FormField,
  FormSuccessCard,
  HoneypotField,
  MultiSelectTags,
  ParticipantListEditor,
  SelectInput,
  SubmitButtonContent,
  TextArea,
  TextInput,
  useSpamGuard,
} from '../forms';
import { useVolunteerTagOptions } from './volunteerHelpers';

export function CorporateVolunteerForm() {
  const { t } = useTranslation();
  const { opportunityOptions, orgTypeOptions } = useVolunteerTagOptions();
  const { checkSpam, resetTimer } = useSpamGuard();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CorporateVolunteerValues>({
    resolver: zodResolver(corporateVolunteerSchema) as Resolver<CorporateVolunteerValues>,
    defaultValues: {
      companyName: '',
      organizationType: '',
      representativeName: '',
      designation: '',
      email: '',
      phone: '',
      participantCount: 1,
      preferredActivities: [],
      csrInterest: '',
      preferredDates: '',
      message: '',
      employees: [],
      consent: false,
      website: '',
    },
  });

  const onSubmit = async (values: CorporateVolunteerValues) => {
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
      // Commit volunteer_groups first so Firestore exists() rules pass for application & participants.
      const groupResult = await submitVolunteerGroup({
        groupType: VolunteerGroupType.COMPANY,
        organizationName: values.companyName,
        representativeName: values.representativeName,
        designation: values.designation,
        email: values.email,
        phone: values.phone,
        participantCount: values.participantCount,
      });

      if (values.employees.length > 0) {
        await submitVolunteerParticipants(
          groupResult.referenceId,
          values.employees.map((emp) => ({
            fullName: emp.fullName,
            email: emp.email,
            phone: emp.phone,
            details: {
              role: emp.department || null,
              note: emp.year || null,
            },
          })),
        );
      }

      const appResult = await submitVolunteerApplication({
        category: VolunteerCategory.CORPORATE,
        groupId: groupResult.referenceId,
        fullName: values.representativeName,
        email: values.email,
        phone: values.phone,
        details: {
          companyName: values.companyName,
          organizationType: values.organizationType,
          designation: values.designation,
          participantCount: values.participantCount,
          csrInterest: values.csrInterest || null,
          message: values.message || null,
        },
        interests: values.preferredActivities,
        preferredDates: values.preferredDates || undefined,
        consent: true,
      });

      setReferenceId(appResult.referenceId);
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
      <HoneypotField id="corp-website" {...register('website')} />
      <FormErrorBanner message={submitError} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          id="corp-companyName"
          label={t('volunteerRegister.fields.companyName')}
          required
          error={errors.companyName?.message}
        >
          <TextInput
            id="corp-companyName"
            hasError={Boolean(errors.companyName)}
            {...register('companyName')}
          />
        </FormField>

        <FormField
          id="corp-orgType"
          label={t('volunteerRegister.fields.organizationType')}
          required
          error={errors.organizationType?.message}
        >
          <SelectInput
            id="corp-orgType"
            hasError={Boolean(errors.organizationType)}
            {...register('organizationType')}
          >
            <option value="">{t('forms.selectPlaceholder')}</option>
            {orgTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          id="corp-repName"
          label={t('volunteerRegister.fields.representativeName')}
          required
          error={errors.representativeName?.message}
        >
          <TextInput
            id="corp-repName"
            hasError={Boolean(errors.representativeName)}
            {...register('representativeName')}
          />
        </FormField>

        <FormField
          id="corp-designation"
          label={t('volunteerRegister.fields.designation')}
          required
          error={errors.designation?.message}
        >
          <TextInput
            id="corp-designation"
            hasError={Boolean(errors.designation)}
            {...register('designation')}
          />
        </FormField>

        <FormField
          id="corp-email"
          label={t('volunteerRegister.fields.officialEmail')}
          required
          error={errors.email?.message}
        >
          <TextInput
            id="corp-email"
            type="email"
            autoComplete="email"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="corp-phone"
          label={t('volunteerRegister.fields.phone')}
          required
          error={errors.phone?.message}
        >
          <TextInput
            id="corp-phone"
            type="tel"
            autoComplete="tel"
            hasError={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>

        <FormField
          id="corp-count"
          label={t('volunteerRegister.fields.participantCount')}
          required
          error={errors.participantCount?.message}
        >
          <TextInput
            id="corp-count"
            type="number"
            min={1}
            max={5000}
            hasError={Boolean(errors.participantCount)}
            {...register('participantCount')}
          />
        </FormField>

        <FormField
          id="corp-dates"
          label={t('volunteerRegister.fields.preferredDates')}
          optional
          error={errors.preferredDates?.message}
        >
          <TextInput
            id="corp-dates"
            hasError={Boolean(errors.preferredDates)}
            {...register('preferredDates')}
          />
        </FormField>
      </div>

      <FormField
        id="corp-activities"
        label={t('volunteerRegister.fields.interests')}
        required
        error={errors.preferredActivities?.message}
      >
        <Controller
          control={control}
          name="preferredActivities"
          render={({ field }) => (
            <MultiSelectTags
              id="corp-activities"
              options={opportunityOptions}
              value={field.value}
              onChange={field.onChange}
              hasError={Boolean(errors.preferredActivities)}
            />
          )}
        />
      </FormField>

      <FormField
        id="corp-csr"
        label={t('volunteerRegister.fields.csrInterest')}
        optional
        error={errors.csrInterest?.message}
      >
        <TextArea
          id="corp-csr"
          rows={3}
          hasError={Boolean(errors.csrInterest)}
          {...register('csrInterest')}
        />
      </FormField>

      <FormField
        id="corp-message"
        label={t('volunteerRegister.fields.message')}
        optional
        error={errors.message?.message}
      >
        <TextArea
          id="corp-message"
          rows={3}
          hasError={Boolean(errors.message)}
          {...register('message')}
        />
      </FormField>

      <ParticipantListEditor
        control={control}
        register={register}
        name="employees"
        errors={errors}
        title={t('volunteerRegister.fields.employeesTitle')}
        helperText={t('volunteerRegister.fields.employeesHelp')}
        roleLabel={t('volunteerRegister.fields.roleOrDept')}
        noteLabel={t('volunteerRegister.fields.yearOrNote')}
        minRows={0}
      />

      <ConsentCheckbox
        id="corp-consent"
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
