import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import type { SponsorCategory } from '../types/database';
import {
  partnershipInquirySchema,
  type PartnershipInquiryValues,
} from '../lib/formSchemas';
import { ORG_TYPE_IDS, SPONSOR_CATEGORY_SLUGS } from '../lib/formOptions';
import {
  getSponsorCategories,
  submitPartnershipInquiry,
} from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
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

export function PartnerInquirePage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { checkSpam, resetTimer } = useSpamGuard();
  const [categories, setCategories] = useState<SponsorCategory[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSponsorCategories()
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const categoryOptions =
    categories.length > 0
      ? categories.map((cat) => ({
          value: cat.slug,
          label:
            cat.name[language] ??
            cat.name.en ??
            t(`partnersPage.categories.${cat.slug}`, { defaultValue: cat.slug }),
        }))
      : SPONSOR_CATEGORY_SLUGS.map((slug) => ({
          value: slug,
          label: t(`partnersPage.categories.${slug}`),
        }));

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PartnershipInquiryValues>({
    resolver: zodResolver(partnershipInquirySchema),
    defaultValues: {
      organizationName: '',
      organizationType: '',
      contactPerson: '',
      designation: '',
      email: '',
      phone: '',
      partnershipCategory: '',
      proposedContribution: '',
      message: '',
      consent: false,
      website: '',
    },
  });

  const onSubmit = async (values: PartnershipInquiryValues) => {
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
      const result = await submitPartnershipInquiry({
        organizationName: values.organizationName,
        organizationType: values.organizationType,
        contactPerson: values.contactPerson,
        designation: values.designation,
        email: values.email,
        phone: values.phone,
        partnershipCategory: values.partnershipCategory,
        proposedContribution: values.proposedContribution || undefined,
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
          eyebrow={t('partnerInquire.eyebrow')}
          title={t('partnerInquire.title')}
          subtitle={t('partnerInquire.subtitle')}
        />

        <div className="mt-10">
          {referenceId ? (
            <FormSuccessCard
              title={t('partnerInquire.success.title')}
              description={t('partnerInquire.success.description')}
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
              <HoneypotField id="partner-website" {...register('website')} />
              <FormErrorBanner message={submitError} />

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <FormField
                  id="partner-orgName"
                  label={t('partnerInquire.fields.organizationName')}
                  required
                  error={errors.organizationName?.message}
                >
                  <TextInput
                    id="partner-orgName"
                    hasError={Boolean(errors.organizationName)}
                    {...register('organizationName')}
                  />
                </FormField>

                <FormField
                  id="partner-orgType"
                  label={t('partnerInquire.fields.organizationType')}
                  required
                  error={errors.organizationType?.message}
                >
                  <SelectInput
                    id="partner-orgType"
                    hasError={Boolean(errors.organizationType)}
                    {...register('organizationType')}
                  >
                    <option value="">{t('forms.selectPlaceholder')}</option>
                    {ORG_TYPE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {t(`volunteerRegister.orgTypes.${id}`)}
                      </option>
                    ))}
                  </SelectInput>
                </FormField>

                <FormField
                  id="partner-contactPerson"
                  label={t('partnerInquire.fields.contactPerson')}
                  required
                  error={errors.contactPerson?.message}
                >
                  <TextInput
                    id="partner-contactPerson"
                    autoComplete="name"
                    hasError={Boolean(errors.contactPerson)}
                    {...register('contactPerson')}
                  />
                </FormField>

                <FormField
                  id="partner-designation"
                  label={t('partnerInquire.fields.designation')}
                  required
                  error={errors.designation?.message}
                >
                  <TextInput
                    id="partner-designation"
                    hasError={Boolean(errors.designation)}
                    {...register('designation')}
                  />
                </FormField>

                <FormField
                  id="partner-email"
                  label={t('partnerInquire.fields.email')}
                  required
                  error={errors.email?.message}
                >
                  <TextInput
                    id="partner-email"
                    type="email"
                    autoComplete="email"
                    hasError={Boolean(errors.email)}
                    {...register('email')}
                  />
                </FormField>

                <FormField
                  id="partner-phone"
                  label={t('partnerInquire.fields.phone')}
                  required
                  error={errors.phone?.message}
                >
                  <TextInput
                    id="partner-phone"
                    type="tel"
                    autoComplete="tel"
                    hasError={Boolean(errors.phone)}
                    {...register('phone')}
                  />
                </FormField>
              </div>

              <FormField
                id="partner-category"
                label={t('partnerInquire.fields.partnershipCategory')}
                required
                error={errors.partnershipCategory?.message}
              >
                <SelectInput
                  id="partner-category"
                  hasError={Boolean(errors.partnershipCategory)}
                  {...register('partnershipCategory')}
                >
                  <option value="">{t('forms.selectPlaceholder')}</option>
                  {categoryOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField
                id="partner-contribution"
                label={t('partnerInquire.fields.proposedContribution')}
                optional
                error={errors.proposedContribution?.message}
              >
                <TextArea
                  id="partner-contribution"
                  rows={3}
                  hasError={Boolean(errors.proposedContribution)}
                  {...register('proposedContribution')}
                />
              </FormField>

              <FormField
                id="partner-message"
                label={t('partnerInquire.fields.message')}
                required
                error={errors.message?.message}
              >
                <TextArea
                  id="partner-message"
                  rows={4}
                  hasError={Boolean(errors.message)}
                  {...register('message')}
                />
              </FormField>

              <ConsentCheckbox
                id="partner-consent"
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
