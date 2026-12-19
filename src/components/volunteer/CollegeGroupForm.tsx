import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { VolunteerGroupType } from '../../types/database';
import {
  collegeGroupSchema,
  type CollegeGroupValues,
} from '../../lib/formSchemas';
import {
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
  ParticipantListEditor,
  SubmitButtonContent,
  TextInput,
  useSpamGuard,
} from '../forms';

export function CollegeGroupForm() {
  const { t } = useTranslation();
  const { checkSpam, resetTimer } = useSpamGuard();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CollegeGroupValues>({
    resolver: zodResolver(collegeGroupSchema),
    defaultValues: {
      organizationName: '',
      representativeName: '',
      designation: '',
      email: '',
      phone: '',
      participants: [
        { fullName: '', email: '', phone: '', department: '', year: '' },
      ],
      consent: false,
      website: '',
    },
  });

  const onSubmit = async (values: CollegeGroupValues) => {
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
      // Commit volunteer_groups first so Firestore exists() rules allow participant writes.
      const groupResult = await submitVolunteerGroup({
        groupType: VolunteerGroupType.COLLEGE,
        organizationName: values.organizationName,
        representativeName: values.representativeName,
        designation: values.designation,
        email: values.email,
        phone: values.phone,
        participantCount: values.participants.length,
      });

      await submitVolunteerParticipants(
        groupResult.referenceId,
        values.participants.map((p) => ({
          fullName: p.fullName,
          email: p.email,
          phone: p.phone,
          details: {
            department: p.department || null,
            year: p.year || null,
          },
        })),
      );

      setReferenceId(groupResult.referenceId);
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
      <HoneypotField id="col-grp-website" {...register('website')} />
      <FormErrorBanner message={submitError} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          id="col-grp-orgName"
          label={t('volunteerRegister.fields.organizationName')}
          required
          error={errors.organizationName?.message}
        >
          <TextInput
            id="col-grp-orgName"
            hasError={Boolean(errors.organizationName)}
            {...register('organizationName')}
          />
        </FormField>

        <FormField
          id="col-grp-repName"
          label={t('volunteerRegister.fields.representativeName')}
          required
          error={errors.representativeName?.message}
        >
          <TextInput
            id="col-grp-repName"
            hasError={Boolean(errors.representativeName)}
            {...register('representativeName')}
          />
        </FormField>

        <FormField
          id="col-grp-designation"
          label={t('volunteerRegister.fields.designation')}
          required
          error={errors.designation?.message}
        >
          <TextInput
            id="col-grp-designation"
            hasError={Boolean(errors.designation)}
            {...register('designation')}
          />
        </FormField>

        <FormField
          id="col-grp-email"
          label={t('volunteerRegister.fields.officialEmail')}
          required
          error={errors.email?.message}
        >
          <TextInput
            id="col-grp-email"
            type="email"
            autoComplete="email"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="col-grp-phone"
          label={t('volunteerRegister.fields.phone')}
          required
          error={errors.phone?.message}
        >
          <TextInput
            id="col-grp-phone"
            type="tel"
            autoComplete="tel"
            hasError={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>
      </div>

      <ParticipantListEditor
        control={control}
        register={register}
        name="participants"
        errors={errors}
        title={t('volunteerRegister.fields.participantsTitle')}
        helperText={t('volunteerRegister.fields.participantsHelp')}
        roleLabel={t('volunteerRegister.fields.department')}
        noteLabel={t('volunteerRegister.fields.academicYear')}
        minRows={1}
      />

      <ConsentCheckbox
        id="col-grp-consent"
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
