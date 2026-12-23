import type { Timestamp } from 'firebase/firestore';
import type { LanguageCode } from '../i18n/languages';

export enum PlatformRole {
  VISITOR = 'visitor',
  VOLUNTEER = 'volunteer',
  ORG_COORDINATOR = 'orgCoordinator',
  MODERATOR = 'moderator',
  ADMIN = 'admin',
}

export enum OrganizationType {
  COMPANY = 'company',
  COLLEGE = 'college',
  NGO = 'ngo',
}

export enum OrganizationStatus {
  SUBMITTED = 'submitted',
  UNDER_VERIFICATION = 'under_verification',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

export enum VolunteerVerificationStage {
  SUBMITTED = 'submitted',
  IDENTITY_VERIFIED = 'identity_verified',
  BRIEFING_COMPLETED = 'briefing_completed',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum HelpType {
  AIRPORT_RAILWAY = 'airport_railway_arrival',
  LOCAL_TRAVEL = 'local_travel',
  ACCOMMODATION = 'accommodation_help',
  GHAT_GUIDANCE = 'ghat_visit_guidance',
  TRANSLATION = 'translation',
  GENERAL = 'general_guidance',
}

export enum MatchingRequestStatus {
  REQUESTED = 'requested',
  MATCHING = 'matching',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  ESCALATED = 'escalated',
}

export enum LanguageProficiency {
  BASIC = 'basic',
  CONVERSATIONAL = 'conversational',
  FLUENT = 'fluent',
  NATIVE = 'native',
}

export interface LanguageSkill {
  code: LanguageCode;
  proficiency: LanguageProficiency;
}

export interface ConsentRecord {
  policyVersion: string;
  acceptedAt: string;
  safeguardingAccepted: boolean;
  isOver18?: boolean;
}

export interface RoleDocument {
  uid: string;
  role: PlatformRole;
  orgId?: string | null;
  mfaRequired: boolean;
  updatedAt: Timestamp | string;
}

export interface OrganizationRecord {
  id: string;
  orgCode: string;
  name: string;
  type: OrganizationType;
  registrationNumber: string;
  officialEmail: string;
  domain: string;
  address: string;
  representativeName: string;
  representativeDesignation: string;
  phone: string;
  volunteerCapacity: number;
  preferredActivities: HelpType[];
  preferredDates: string;
  status: OrganizationStatus;
  rejectionReason?: string | null;
  documentRequestNote?: string | null;
  documentUrls?: string[];
  consent: ConsentRecord;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMember {
  id: string;
  orgId: string;
  uid: string;
  email: string;
  role: 'coordinator' | 'volunteer';
  fullName: string;
  status: 'invited' | 'active' | 'removed';
  createdAt: string;
}

export interface VolunteerProfileRecord {
  id: string;
  uid?: string | null;
  orgId?: string | null;
  orgCode?: string | null;
  fullName: string;
  firstName: string;
  email: string;
  city: string;
  languages: LanguageSkill[];
  skills: HelpType[];
  availabilityDates: string[];
  isOver18: true;
  /** Sensitive field: restricted to admin/authorized coordinator */
  emergencyContactName: string;
  /** Sensitive field: restricted to admin/authorized coordinator */
  emergencyContactPhone: string;
  briefingCompleted: boolean;
  briefingScore?: number | null;
  briefingCompletedAt?: string | null;
  consent: ConsentRecord;
  stage: VolunteerVerificationStage;
  /** Configurable hook for optional official police/background check */
  backgroundCheckStatus: 'not_configured' | 'pending' | 'verified' | 'flagged';
  activeAssignmentCount: number;
  volunteerCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerVerificationRecord {
  id: string;
  volunteerId: string;
  stage: VolunteerVerificationStage;
  attestedBy: string;
  attestedByRole: PlatformRole;
  notes?: string | null;
  createdAt: string;
}

/**
 * Public-safe Digital Volunteer ID document.
 * Strictly NO phone, email, emergency contact, or home address.
 */
export interface VolunteerIdPublic {
  volunteerCode: string;
  fullName: string;
  organizationName: string;
  status: 'active' | 'suspended' | 'expired';
  validUntil: string;
  languages: LanguageCode[];
  photoUrl?: string | null;
}

export interface ShiftRecord {
  id: string;
  orgId: string;
  volunteerId: string;
  volunteerName: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  activityType: HelpType;
  status: 'scheduled' | 'checked_in' | 'checked_out' | 'cancelled';
  checkInAt?: string | null;
  checkOutAt?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface InternationalTravelDetails {
  nationality?: string;
  arrivalMode?: 'flight' | 'train' | 'bus' | 'road';
  carrierName?: string;
  flightOrTrainNumber?: string;
  arrivalHub?: string;
  ticketReference?: string;
  arrivalDateTime?: string;
  departureDate?: string;
  visaType?: 'e_tourist' | 'tourist' | 'business' | 'entry' | 'other' | 'not_applicable';
  visaExpiryDate?: string;
  passportExpiryDate?: string;
}

export interface AssistanceRequestExtended {
  id: string;
  referenceId: string;
  visitorUid?: string | null;
  visitorFirstName: string;
  visitorEmail?: string | null;
  helpType: HelpType;
  preferredLanguages: LanguageCode[];
  date: string;
  timeWindow: string;
  location: string;
  groupSize: number;
  /** Sensitive field: restricted to admin/moderator and assigned workflow */
  accessibilityNeeds?: string | null;
  /** Optional international arrival, ticket & expiry-date metadata (no raw passport numbers or scans) */
  travelDetails?: InternationalTravelDetails | null;
  consent: ConsentRecord;
  status: MatchingRequestStatus;
  assignedVolunteerId?: string | null;
  assignedVolunteerCode?: string | null;
  assignedVolunteerFirstName?: string | null;
  assignedVolunteerLanguages?: LanguageCode[];
  idempotencyKey?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentRecord {
  id: string;
  requestId: string;
  referenceId: string;
  volunteerId: string;
  volunteerCode: string;
  volunteerFirstName: string;
  orgId?: string | null;
  visitorFirstName: string;
  preferredLanguages: LanguageCode[];
  helpType: HelpType;
  location: string;
  date: string;
  timeWindow: string;
  status: 'assigned' | 'checked_in' | 'in_progress' | 'completed' | 'escalated' | 'cancelled';
  matchScore: number;
  approvedBy: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  taskNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ThreadMessage {
  id: string;
  assignmentId: string;
  senderRole: 'visitor' | 'volunteer' | 'coordinator' | 'admin';
  senderLabel: string;
  body: string;
  flaggedReasons: string[];
  reported: boolean;
  reportReason?: string | null;
  createdAt: string;
}

export interface FeedbackRecord {
  id: string;
  assignmentId: string;
  submittedByRole: 'visitor' | 'volunteer';
  rating: number;
  comment: string;
  createdAt: string;
}

export interface IncidentReport {
  id: string;
  assignmentId?: string | null;
  volunteerCode?: string | null;
  reportedByRole: 'visitor' | 'volunteer' | 'orgCoordinator' | 'moderator' | 'admin';
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'safeguarding' | 'conduct' | 'money_request' | 'safety' | 'other';
  description: string;
  status: 'open' | 'investigating' | 'resolved' | 'closed';
  confidential: true;
  createdAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'organizations' | 'volunteers';
  createdBy: string;
  createdAt: string;
}

export interface ImmutableAuditEntry {
  id: string;
  actorUid: string;
  actorRole: string;
  action:
    | 'staff_login'
    | 'role_change'
    | 'org_verification'
    | 'volunteer_verification'
    | 'assignment_confirmed'
    | 'report_export'
    | 'data_deletion'
    | 'incident_access'
    | 'announcement_broadcast';
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface AssistanceTrackingRecord {
  referenceId: string;
  status: MatchingRequestStatus;
  helpType: HelpType;
  date: string;
  timeWindow: string;
  location: string;
  preferredLanguages: LanguageCode[];
  assignedVolunteerCode?: string | null;
  assignedVolunteerFirstName?: string | null;
  assignedVolunteerLanguages?: LanguageCode[];
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export const PLATFORM_COLLECTIONS = {
  ROLES: 'roles',
  ORGANIZATIONS: 'organizations',
  ORGANIZATION_MEMBERS: 'organizationMembers',
  VOLUNTEER_PROFILES: 'volunteerProfiles',
  VOLUNTEER_VERIFICATIONS: 'volunteerVerifications',
  VOLUNTEER_IDS: 'volunteerIds',
  SHIFTS: 'shifts',
  ASSISTANCE_REQUESTS_EXT: 'assistanceRequests',
  ASSIGNMENTS: 'assignments',
  MESSAGES: 'messages',
  FEEDBACK: 'feedback',
  INCIDENTS: 'incidents',
  ANNOUNCEMENTS: 'announcements',
  AUDIT_LOG: 'auditLog',
  // Persistent client-writable intake collections (strictly validated insert-only rules)
  ORG_REGISTRATIONS: 'org_registrations',
  VOLUNTEER_ONBOARDINGS: 'volunteer_onboardings',
  INTL_ASSISTANCE_REQUESTS: 'intl_assistance_requests',
  ASSISTANCE_TRACKING: 'assistance_tracking',
} as const;
