import { z } from 'zod';
import { LANGUAGE_CODES } from '../i18n/languages';
import { AssistanceType } from '../types/database';
import { VALIDATION_LIMITS, VALIDATION_PATTERNS } from './validation';

/**
 * Shared Zod schemas returning translation keys as error messages
 * so changing the active language immediately re-renders inline validation errors.
 */
const requiredString = (max: number) =>
  z
    .string()
    .trim()
    .min(1, 'forms.validation.required')
    .max(max, 'forms.validation.tooLong');

const optionalString = (max: number) =>
  z.string().trim().max(max, 'forms.validation.tooLong').optional().or(z.literal(''));

const emailSchema = z
  .string()
  .trim()
  .min(1, 'forms.validation.required')
  .max(VALIDATION_LIMITS.MAX_EMAIL_LENGTH, 'forms.validation.tooLong')
  .regex(VALIDATION_PATTERNS.EMAIL, 'forms.validation.invalidEmail');

const phoneSchema = z
  .string()
  .trim()
  .min(1, 'forms.validation.required')
  .max(VALIDATION_LIMITS.MAX_PHONE_LENGTH, 'forms.validation.invalidPhone')
  .regex(VALIDATION_PATTERNS.PHONE, 'forms.validation.invalidPhone');

const consentSchema = z.boolean().refine((val) => val === true, {
  message: 'forms.validation.consentRequired',
});

export const honeypotSchema = z.string().max(0, 'forms.validation.spamBlocked').optional();

export const participantRowSchema = z.object({
  fullName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  email: emailSchema,
  phone: phoneSchema,
  department: optionalString(120),
  year: optionalString(60),
});

export const collegeIndividualSchema = z.object({
  fullName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  email: emailSchema,
  phone: phoneSchema,
  college: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  department: requiredString(120),
  academicYear: requiredString(60),
  studentId: optionalString(80),
  skills: z.array(z.string()).max(VALIDATION_LIMITS.MAX_LIST_ITEMS),
  languages: z.array(z.string()).max(VALIDATION_LIMITS.MAX_LANGUAGES_LIST),
  interests: z
    .array(z.string())
    .min(1, 'forms.validation.selectAtLeastOne')
    .max(VALIDATION_LIMITS.MAX_LIST_ITEMS),
  preferredDates: optionalString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  availability: optionalString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  consent: consentSchema,
  website: honeypotSchema,
});

export const collegeGroupSchema = z.object({
  organizationName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  representativeName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  designation: requiredString(VALIDATION_LIMITS.MAX_DESIGNATION_LENGTH),
  email: emailSchema,
  phone: phoneSchema,
  participants: z
    .array(participantRowSchema)
    .min(1, 'forms.validation.atLeastOneParticipant')
    .max(100, 'forms.validation.maxParticipants'),
  consent: consentSchema,
  website: honeypotSchema,
});

export const corporateVolunteerSchema = z.object({
  companyName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  organizationType: requiredString(120),
  representativeName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  designation: requiredString(VALIDATION_LIMITS.MAX_DESIGNATION_LENGTH),
  email: emailSchema,
  phone: phoneSchema,
  participantCount: z.coerce
    .number()
    .int('forms.validation.invalidNumber')
    .min(1, 'forms.validation.minOne')
    .max(VALIDATION_LIMITS.MAX_PARTICIPANTS, 'forms.validation.maxCount'),
  preferredActivities: z
    .array(z.string())
    .min(1, 'forms.validation.selectAtLeastOne')
    .max(VALIDATION_LIMITS.MAX_LIST_ITEMS),
  csrInterest: optionalString(VALIDATION_LIMITS.MAX_MESSAGE_LENGTH),
  preferredDates: optionalString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  message: optionalString(VALIDATION_LIMITS.MAX_MESSAGE_LENGTH),
  employees: z.array(participantRowSchema).max(100, 'forms.validation.maxParticipants'),
  consent: consentSchema,
  website: honeypotSchema,
});

export const individualVolunteerSchema = z.object({
  fullName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  age: z.coerce
    .number()
    .int('forms.validation.invalidNumber')
    .min(18, 'forms.validation.ageMinimum')
    .max(110, 'forms.validation.invalidAge'),
  email: emailSchema,
  phone: phoneSchema,
  city: requiredString(120),
  skills: z.array(z.string()).max(VALIDATION_LIMITS.MAX_LIST_ITEMS),
  languages: z.array(z.string()).max(VALIDATION_LIMITS.MAX_LANGUAGES_LIST),
  interests: z
    .array(z.string())
    .min(1, 'forms.validation.selectAtLeastOne')
    .max(VALIDATION_LIMITS.MAX_LIST_ITEMS),
  availability: optionalString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  emergencyContactName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  emergencyContactPhone: phoneSchema,
  consent: consentSchema,
  website: honeypotSchema,
});

export const trackApplicationSchema = z.object({
  referenceId: z
    .string()
    .trim()
    .min(1, 'forms.validation.required')
    .max(30, 'forms.validation.tooLong'),
  email: emailSchema,
});

export const partnershipInquirySchema = z.object({
  organizationName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  organizationType: requiredString(120),
  contactPerson: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  designation: requiredString(VALIDATION_LIMITS.MAX_DESIGNATION_LENGTH),
  email: emailSchema,
  phone: phoneSchema,
  partnershipCategory: requiredString(150),
  proposedContribution: optionalString(VALIDATION_LIMITS.MAX_MESSAGE_LENGTH),
  message: requiredString(VALIDATION_LIMITS.MAX_MESSAGE_LENGTH),
  consent: consentSchema,
  website: honeypotSchema,
});

export const visitorOnboardingSchema = z
  .object({
    preferredLanguage: z.enum(LANGUAGE_CODES),
    country: requiredString(100),
    fullName: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
    email: emailSchema,
    arrivalLocation: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
    arrivalDate: z.string().regex(VALIDATION_PATTERNS.ISO_DATE, 'forms.validation.invalidDate'),
    departureDate: z.string().regex(VALIDATION_PATTERNS.ISO_DATE, 'forms.validation.invalidDate'),
    numberOfVisitors: z.coerce
      .number()
      .int('forms.validation.invalidNumber')
      .min(VALIDATION_LIMITS.MIN_VISITORS, 'forms.validation.minOne')
      .max(VALIDATION_LIMITS.MAX_VISITORS, 'forms.validation.maxVisitors'),
    interests: z
      .array(z.string())
      .min(1, 'forms.validation.selectAtLeastOne')
      .max(VALIDATION_LIMITS.MAX_LIST_ITEMS),
    accommodationPreference: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
    notes: optionalString(VALIDATION_LIMITS.MAX_MESSAGE_LENGTH),
    consent: consentSchema,
    website: honeypotSchema,
  })
  .refine((data) => data.departureDate >= data.arrivalDate, {
    message: 'forms.validation.dateOrder',
    path: ['departureDate'],
  });

export const assistanceRequestSchema = z.object({
  type: z.nativeEnum(AssistanceType),
  name: requiredString(VALIDATION_LIMITS.MAX_NAME_LENGTH),
  phone: phoneSchema,
  email: emailSchema,
  message: requiredString(VALIDATION_LIMITS.MAX_MESSAGE_LENGTH),
  consent: consentSchema,
  website: honeypotSchema,
});

export type CollegeIndividualValues = z.infer<typeof collegeIndividualSchema>;
export type CollegeGroupValues = z.infer<typeof collegeGroupSchema>;
export type CorporateVolunteerValues = z.infer<typeof corporateVolunteerSchema>;
export type IndividualVolunteerValues = z.infer<typeof individualVolunteerSchema>;
export type TrackApplicationValues = z.infer<typeof trackApplicationSchema>;
export type PartnershipInquiryValues = z.infer<typeof partnershipInquirySchema>;
export type VisitorOnboardingValues = z.infer<typeof visitorOnboardingSchema>;
export type AssistanceRequestValues = z.infer<typeof assistanceRequestSchema>;
export type ParticipantRowValues = z.infer<typeof participantRowSchema>;
