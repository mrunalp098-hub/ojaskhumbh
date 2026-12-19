import type { Timestamp } from 'firebase/firestore';
import type { LanguageCode } from '../i18n/languages';

export enum AppRole {
  ADMIN = 'admin',
  MODERATOR = 'moderator',
  USER = 'user',
}

export enum VolunteerCategory {
  COLLEGE = 'college',
  CORPORATE = 'corporate',
  INDIVIDUAL = 'individual',
}

export enum ApplicationStatus {
  PENDING = 'pending',
  UNDER_REVIEW = 'under_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum VolunteerGroupType {
  COLLEGE = 'college',
  COMPANY = 'company',
}

export enum PartnershipStatus {
  NEW = 'new',
  UNDER_REVIEW = 'under_review',
  CONTACTED = 'contacted',
  IN_DISCUSSION = 'in_discussion',
  CONFIRMED = 'confirmed',
  DECLINED = 'declined',
  CLOSED = 'closed',
}

export enum AssistanceType {
  SUPPORT = 'support',
  LOST_FOUND = 'lost_found',
  MISSING_PERSON = 'missing_person',
  OTHER = 'other',
}

export enum AssistanceStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
}

export enum FacilityCategory {
  HOSPITAL = 'hospital',
  POLICE = 'police',
  PARKING = 'parking',
  TOILET = 'toilet',
  FOOD = 'food',
  DRINKING_WATER = 'drinking_water',
  TRANSPORT_HUB = 'transport_hub',
  ACCOMMODATION = 'accommodation',
  INFORMATION_CENTRE = 'information_centre',
  GHAT = 'ghat',
  TEMPLE = 'temple',
  AKHADA = 'akhada',
}

export type AccommodationType = 'hotel' | 'dharamshala' | 'guest_house';

export type ReferencePrefix = 'VOL' | 'GRP' | 'PRT' | 'REG' | 'ASK';

export type LocalizedTextMap = Partial<Record<LanguageCode, string>>;

export interface Profile {
  id: string;
  fullName: string;
  preferredLanguage: LanguageCode;
  createdAt: Timestamp;
}

export interface UserRole {
  userId: string;
  role: AppRole;
  updatedAt: Timestamp;
}

export interface VisitorProfile {
  userId?: string | null;
  fullName: string;
  email: string;
  country: string;
  preferredLanguage: LanguageCode;
  interests?: string[];
  accommodationPreference?: string | null;
  createdAt: Timestamp;
}

export interface VisitorRegistration {
  referenceId: string;
  visitorProfileId: string;
  arrivalLocation: string;
  arrivalDate: string; // YYYY-MM-DD
  departureDate: string; // YYYY-MM-DD
  numberOfVisitors: number; // 1..50
  notes?: string | null;
  createdAt: Timestamp;
}

export interface VolunteerGroup {
  referenceId: string;
  groupType: VolunteerGroupType;
  organizationName: string;
  representativeName: string;
  designation: string;
  email: string;
  phone: string;
  participantCount: number;
  status: ApplicationStatus;
  createdAt: Timestamp;
}

export interface VolunteerApplication {
  referenceId: string;
  category: VolunteerCategory;
  groupId?: string | null;
  fullName: string;
  email: string;
  phone: string;
  details?: Record<string, unknown>;
  skills?: string[];
  languages?: string[];
  interests?: string[];
  preferredDates?: string | null;
  availability?: string | null;
  consent: true;
  status: ApplicationStatus;
  adminNotes?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface VolunteerParticipant {
  groupId: string;
  fullName: string;
  email: string;
  phone: string;
  details?: Record<string, unknown>;
  createdAt: Timestamp;
}

export interface PartnershipInquiry {
  referenceId: string;
  organizationName: string;
  organizationType: string;
  contactPerson: string;
  designation: string;
  email: string;
  phone: string;
  partnershipCategory: string;
  proposedContribution?: string | null;
  message: string;
  status: PartnershipStatus;
  adminNotes?: string | null;
  createdAt: Timestamp;
}

export interface SponsorCategory {
  slug: string;
  name: LocalizedTextMap;
  sortOrder: number;
  createdAt: Timestamp;
}

export interface Sponsor {
  categoryId: string;
  name: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  isVisible: boolean;
  isConfirmed: boolean;
  createdAt: Timestamp;
}

export interface Destination {
  slug: string;
  name: LocalizedTextMap;
  description: LocalizedTextMap;
  latitude?: number | null;
  longitude?: number | null;
  category?: string | null;
  imageUrl?: string | null;
  address?: string | null;
  etiquette?: LocalizedTextMap;
  whatToCarry?: LocalizedTextMap;
  bestTime?: LocalizedTextMap;
  isVerified?: boolean;
  sourceUrl?: string | null;
  isPublished: boolean;
  createdAt: Timestamp;
}

export interface EventRecord {
  slug: string;
  title: LocalizedTextMap;
  description: LocalizedTextMap;
  explanation?: LocalizedTextMap;
  visitorInstructions?: LocalizedTextMap;
  location?: string | null;
  startDate?: Timestamp | null;
  endDate?: Timestamp | null;
  isOfficial: boolean;
  isVerified?: boolean;
  sourceUrl?: string | null;
  isPublished: boolean;
  createdAt: Timestamp;
}

export interface Facility {
  id: string;
  category: FacilityCategory;
  name: LocalizedTextMap;
  description: LocalizedTextMap;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  phone?: string | null;
  accommodationType?: AccommodationType | null;
  area?: string | null;
  priceRange?: string | null;
  bookingUrl?: string | null;
  isVerified: boolean;
  sourceUrl?: string | null;
  isPublished: boolean;
  createdAt: Timestamp;
}

export interface EmergencyContact {
  id: string;
  label: LocalizedTextMap;
  phone: string;
  isVerified: boolean;
  sourceUrl?: string | null;
  sortOrder: number;
  isPublished: boolean;
  createdAt: Timestamp;
}

export interface Announcement {
  title: LocalizedTextMap;
  body: LocalizedTextMap;
  isPublished: boolean;
  publishedAt?: Timestamp | null;
  createdAt: Timestamp;
}

export interface AssistanceRequest {
  referenceId: string;
  type: AssistanceType;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: AssistanceStatus;
  adminNotes?: string | null;
  createdAt: Timestamp;
}

export interface FeedbackEntry {
  message: string;
  rating?: number | null;
  language: LanguageCode;
  createdAt: Timestamp;
}

export interface TranslationEntry {
  language: LanguageCode;
  namespace: string;
  key: string;
  value: string;
  createdAt: Timestamp;
}

/**
 * PII-free projection returned by trackApplication().
 */
export interface ApplicationTracking {
  referenceId: string;
  category: VolunteerCategory;
  status: ApplicationStatus;
  createdAt: Timestamp;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  userEmail?: string | null;
  action: string;
  tableName: string;
  recordId: string;
  details?: Record<string, unknown>;
  createdAt: Timestamp;
}

export interface FaqEntry {
  id: string;
  question: LocalizedTextMap;
  answer: LocalizedTextMap;
  category?: string | null;
  sortOrder: number;
  isPublished: boolean;
  createdAt: Timestamp;
}

export interface CulturalGuideEntry {
  id: string;
  title: LocalizedTextMap;
  body: LocalizedTextMap;
  section?: string | null;
  sortOrder: number;
  isPublished: boolean;
  createdAt: Timestamp;
}

export interface StaffInvite {
  id: string;
  email: string;
  role: AppRole.ADMIN | AppRole.MODERATOR;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: Timestamp;
}

export const COLLECTIONS = {
  PROFILES: 'profiles',
  USER_ROLES: 'user_roles',
  VISITOR_PROFILES: 'visitor_profiles',
  VISITOR_REGISTRATIONS: 'visitor_registrations',
  VOLUNTEER_GROUPS: 'volunteer_groups',
  VOLUNTEER_APPLICATIONS: 'volunteer_applications',
  VOLUNTEER_PARTICIPANTS: 'volunteer_participants',
  PARTNERSHIP_INQUIRIES: 'partnership_inquiries',
  SPONSOR_CATEGORIES: 'sponsor_categories',
  SPONSORS: 'sponsors',
  DESTINATIONS: 'destinations',
  FACILITIES: 'facilities',
  EMERGENCY_CONTACTS: 'emergency_contacts',
  EVENTS: 'events',
  ANNOUNCEMENTS: 'announcements',
  FAQS: 'faqs',
  CULTURAL_GUIDES: 'cultural_guides',
  ASSISTANCE_REQUESTS: 'assistance_requests',
  FEEDBACK: 'feedback',
  TRANSLATIONS: 'translations',
  APPLICATION_TRACKING: 'application_tracking',
  AUDIT_LOG: 'audit_log',
  STAFF_INVITES: 'staff_invites',
} as const;
