import { z } from 'zod';
import { LANGUAGE_CODES } from '../i18n/languages';
import { HelpType, LanguageProficiency, OrganizationType } from '../types/platform';

const languageCodeEnum = z.enum(LANGUAGE_CODES as unknown as [string, ...string[]]);

export const organizationRegistrationSchema = z.object({
  name: z.string().trim().min(2).max(200),
  type: z.nativeEnum(OrganizationType),
  registrationNumber: z.string().trim().min(3).max(100),
  officialEmail: z.string().trim().email().max(254),
  address: z.string().trim().min(5).max(400),
  representativeName: z.string().trim().min(2).max(200),
  representativeDesignation: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/),
  volunteerCapacity: z.coerce.number().int().min(1).max(10000),
  preferredActivities: z.array(z.nativeEnum(HelpType)).min(1),
  preferredDates: z.string().trim().min(3).max(200),
  consentAccepted: z.literal(true),
  safeguardingAccepted: z.literal(true),
  websiteHoneypot: z.string().max(0).optional(),
});

export type OrganizationRegistrationInput = z.infer<typeof organizationRegistrationSchema>;

export const volunteerOnboardingSchema = z.object({
  orgCode: z.string().trim().max(40).optional(),
  fullName: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(254),
  city: z.string().trim().min(2).max(120),
  languages: z
    .array(
      z.object({
        code: languageCodeEnum,
        proficiency: z.nativeEnum(LanguageProficiency),
      }),
    )
    .min(1)
    .max(22),
  skills: z.array(z.nativeEnum(HelpType)).min(1),
  availabilityDates: z.string().trim().min(4).max(300),
  emergencyContactName: z.string().trim().min(2).max(200),
  emergencyContactPhone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/),
  isOver18: z.literal(true),
  codeOfConductAccepted: z.literal(true),
  consentAccepted: z.literal(true),
  websiteHoneypot: z.string().max(0).optional(),
});

export type VolunteerOnboardingInput = z.infer<typeof volunteerOnboardingSchema>;

export const internationalTravelSchema = z
  .object({
    nationality: z.string().trim().max(100).optional(),
    arrivalMode: z.enum(['flight', 'train', 'bus', 'road']).optional(),
    carrierName: z.string().trim().max(100).optional(),
    flightOrTrainNumber: z.string().trim().max(40).optional(),
    arrivalHub: z.string().trim().max(160).optional(),
    ticketReference: z.string().trim().max(60).optional(),
    arrivalDateTime: z.string().trim().max(40).optional(),
    departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    visaType: z
      .enum(['e_tourist', 'tourist', 'business', 'entry', 'other', 'not_applicable'])
      .optional(),
    visaExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    passportExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .optional();

export const visitorAssistanceSchema = z.object({
  visitorFirstName: z.string().trim().min(2).max(100),
  visitorEmail: z.string().trim().email().max(254),
  helpType: z.nativeEnum(HelpType),
  preferredLanguages: z.array(languageCodeEnum).min(1).max(5),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeWindow: z.string().trim().min(2).max(100),
  location: z.string().trim().min(3).max(200),
  groupSize: z.coerce.number().int().min(1).max(50),
  accessibilityNeeds: z.string().trim().max(500).optional(),
  travelDetails: internationalTravelSchema,
  consentAccepted: z.literal(true),
  websiteHoneypot: z.string().max(0).optional(),
});

export type VisitorAssistanceInput = z.infer<typeof visitorAssistanceSchema>;

export const incidentReportSchema = z.object({
  assignmentId: z.string().trim().max(120).optional(),
  volunteerCode: z.string().trim().max(40).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  category: z.enum(['safeguarding', 'conduct', 'money_request', 'safety', 'other']),
  description: z.string().trim().min(10).max(2000),
});

export type IncidentReportInput = z.infer<typeof incidentReportSchema>;

export const shiftSchema = z.object({
  volunteerId: z.string().trim().min(1).max(128),
  volunteerName: z.string().trim().min(2).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  location: z.string().trim().min(3).max(200),
  activityType: z.nativeEnum(HelpType),
});
