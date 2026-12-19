import { ApplicationStatus, AssistanceType } from '../types/database';

export const VOLUNTEER_OPPORTUNITY_IDS = [
  'internationalVisitorAssistance',
  'touristGuidanceHospitality',
  'crowdAssistancePublicGuidance',
  'informationDeskManagement',
  'languageTranslation',
  'medicalSupportCoordination',
  'digitalTechnicalSupport',
  'environmentalAwarenessCleanliness',
  'culturalEventAssistance',
  'communitySupport',
] as const;

export type VolunteerOpportunityId = (typeof VOLUNTEER_OPPORTUNITY_IDS)[number];

export const VOLUNTEER_SKILL_IDS = [
  'communication',
  'hospitality',
  'firstAid',
  'crowdManagement',
  'translation',
  'itSupport',
  'eventCoordination',
  'accessibility',
  'sustainability',
  'documentation',
] as const;

export const ORG_TYPE_IDS = [
  'corporation',
  'startup',
  'ngo',
  'university',
  'hospitalityGroup',
  'culturalInstitution',
  'publicBody',
  'other',
] as const;

export const VISITOR_INTEREST_IDS = [
  'ghats',
  'temples',
  'akhadas',
  'culture',
  'cuisine',
  'heritage',
  'nature',
  'reflection',
] as const;

export const ACCOMMODATION_PREF_IDS = [
  'hotel',
  'heritageStay',
  'guestHouse',
  'ashram',
  'undecided',
] as const;

export const ASSISTANCE_TYPE_OPTIONS = [
  AssistanceType.SUPPORT,
  AssistanceType.LOST_FOUND,
  AssistanceType.MISSING_PERSON,
  AssistanceType.OTHER,
] as const;

export const TRACKING_STATUS_ORDER = [
  ApplicationStatus.PENDING,
  ApplicationStatus.UNDER_REVIEW,
  ApplicationStatus.APPROVED,
] as const;

export const SPONSOR_CATEGORY_SLUGS = [
  'title-partners',
  'associate-partners',
  'technology-partners',
  'hospitality-partners',
  'community-csr-partners',
  'knowledge-institutional-partners',
] as const;

export const ARRIVAL_LOCATION_IDS = [
  'nashikRoadRail',
  'nashikAirport',
  'mumbaiAirport',
  'puneAirport',
  'roadHighway',
  'other',
] as const;
