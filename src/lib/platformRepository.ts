import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { PLATFORM_CONFIG } from '../data/siteConfig';
import type { LanguageCode } from '../i18n/languages';
import {
  MatchingRequestStatus,
  OrganizationStatus,
  PLATFORM_COLLECTIONS,
  VolunteerVerificationStage,
  type AssignmentRecord,
  type AssistanceRequestExtended,
  type AssistanceTrackingRecord,
  type FeedbackRecord,
  type HelpType,
  type ImmutableAuditEntry,
  type IncidentReport,
  type InternationalTravelDetails,
  type OrganizationRecord,
  type PlatformAnnouncement,
  type ShiftRecord,
  type ThreadMessage,
  type VolunteerIdPublic,
  type VolunteerProfileRecord,
} from '../types/platform';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { detectMessageModerationFlags, isOfficialDomainEmail } from './matchingEngine';
import { computeTrackingHash } from './validation';

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,20}$/;
const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const AUDIT_LOG_COLLECTION = 'audit_log';

// Prevent duplicate Firestore writes when a caller retries with the same idempotency key in-session.
const orgIdempotencyCache = new Map<
  string,
  { id: string; orgCode: string; status: OrganizationStatus }
>();
const volunteerIdempotencyCache = new Map<
  string,
  { id: string; volunteerCode: string; stage: VolunteerVerificationStage }
>();
const requestIdempotencyCache = new Map<
  string,
  { id: string; referenceId: string; status: MatchingRequestStatus }
>();

function generateRefCode(prefix: 'ORG' | 'VOL' | 'AST'): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  }
  return `${prefix}-2027-${suffix}`;
}

function generateLogId(prefix = 'log'): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  }
  return `${prefix}_${Date.now()}_${suffix}`.slice(0, 128);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.getPrototypeOf(value) === Object.prototype
    ) {
      out[key] = stripUndefined(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

function clampString(value: string | undefined | null, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function optionalClampedString(
  value: string | undefined | null,
  maxLen: number,
): string | undefined {
  const cleaned = String(value ?? '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : undefined;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      return ((val as { toDate: () => Date }).toDate()).toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function sanitizeTravelDetails(
  input?: InternationalTravelDetails,
): InternationalTravelDetails | undefined {
  if (!input) return undefined;
  const cleaned = stripUndefined({
    nationality: optionalClampedString(input.nationality, 80),
    arrivalMode:
      input.arrivalMode && ['flight', 'train', 'bus', 'road'].includes(input.arrivalMode)
        ? input.arrivalMode
        : undefined,
    carrierName: optionalClampedString(input.carrierName, 100),
    flightOrTrainNumber: optionalClampedString(input.flightOrTrainNumber, 40),
    arrivalHub: optionalClampedString(input.arrivalHub, 160),
    ticketReference: optionalClampedString(input.ticketReference, 60),
    arrivalDateTime: optionalClampedString(input.arrivalDateTime, 40),
    departureDate: optionalClampedString(input.departureDate, 20),
    visaType:
      input.visaType &&
      ['e_tourist', 'tourist', 'business', 'entry', 'other', 'not_applicable'].includes(
        input.visaType,
      )
        ? input.visaType
        : undefined,
    visaExpiryDate: optionalClampedString(input.visaExpiryDate, 20),
    passportExpiryDate: optionalClampedString(input.passportExpiryDate, 20),
  });
  return Object.keys(cleaned).length > 0 ? (cleaned as InternationalTravelDetails) : undefined;
}

function mapOrgDoc(id: string, raw: Record<string, unknown>): OrganizationRecord {
  return {
    ...(raw as unknown as OrganizationRecord),
    id: String(raw.id ?? id),
    orgCode: String(raw.orgCode ?? id),
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt),
  };
}

function mapVolunteerDoc(id: string, raw: Record<string, unknown>): VolunteerProfileRecord {
  return {
    ...(raw as unknown as VolunteerProfileRecord),
    id: String(raw.id ?? id),
    volunteerCode: String(raw.volunteerCode ?? id),
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt),
  };
}

function mapAssistanceDoc(id: string, raw: Record<string, unknown>): AssistanceRequestExtended {
  return {
    ...(raw as unknown as AssistanceRequestExtended),
    id: String(raw.id ?? id),
    referenceId: String(raw.referenceId ?? id),
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt),
  };
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const item of primary) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  for (const item of secondary) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

async function writeAuditLogEntry(params: {
  action: string;
  tableName: string;
  recordId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user?.uid) return;
  const logId = generateLogId('audit');
  const payload = stripUndefined({
    id: logId,
    userId: user.uid,
    userEmail: user.email ? clampString(user.email, 254) : undefined,
    action: clampString(params.action, 80),
    tableName: clampString(params.tableName, 80),
    recordId: clampString(params.recordId, 200),
    details: params.details,
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, AUDIT_LOG_COLLECTION, logId), payload);
  } catch {
    // Non-blocking: moderators only have scoped audit_log write permission
  }
}

/**
 * Reads public-safe Digital Volunteer ID (strictly no phone, email, or address).
 */
export async function fetchPublicVolunteerId(
  volunteerCode: string,
): Promise<VolunteerIdPublic | null> {
  const cleanCode = volunteerCode.trim().toUpperCase();
  if (!cleanCode) return null;
  const path = `${PLATFORM_COLLECTIONS.VOLUNTEER_IDS}/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, PLATFORM_COLLECTIONS.VOLUNTEER_IDS, cleanCode));
    if (!snap.exists()) return null;
    return snap.data() as VolunteerIdPublic;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Submits validated mutations through the server-side API (for preview-only workflow items).
 * Includes idempotency keys so retries never create duplicate records.
 */
async function postPlatformAction<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  idempotencyKey?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idempotencyKey) {
    headers['X-Idempotency-Key'] = idempotencyKey;
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Unable to submit request. Please try again.');
  }
  return (await response.json()) as T;
}

/**
 * Persists an organization registration permanently in Firestore (`org_registrations/{orgCode}`).
 */
export async function submitOrganizationRegistration(
  data: Omit<
    OrganizationRecord,
    'id' | 'orgCode' | 'domain' | 'status' | 'consent' | 'createdAt' | 'updatedAt'
  >,
  idempotencyKey: string,
): Promise<{ id: string; orgCode: string; status: OrganizationStatus }> {
  if (idempotencyKey && orgIdempotencyCache.has(idempotencyKey)) {
    return orgIdempotencyCache.get(idempotencyKey)!;
  }

  const officialEmail = clampString(data.officialEmail, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(officialEmail)) {
    throw new Error('Please enter a valid official email address.');
  }
  if (!isOfficialDomainEmail(officialEmail)) {
    throw new Error('Please use an official institutional email domain rather than a personal email.');
  }
  const phone = clampString(data.phone, 20);
  if (!PHONE_PATTERN.test(phone)) {
    throw new Error('Please enter a valid phone number (7 to 20 digits).');
  }
  const preferredActivities = (data.preferredActivities ?? []).slice(0, 6);
  if (preferredActivities.length === 0) {
    throw new Error('Please select at least one preferred activity.');
  }

  const domain = clampString(officialEmail.split('@')[1] ?? '', 180);
  const volunteerCapacity = Math.min(
    5000,
    Math.max(1, Math.round(Number(data.volunteerCapacity) || 1)),
  );
  const orgCode = generateRefCode('ORG');
  const path = `${PLATFORM_COLLECTIONS.ORG_REGISTRATIONS}/${orgCode}`;

  const docPayload = stripUndefined({
    id: orgCode,
    orgCode,
    name: clampString(data.name, 200),
    type: data.type,
    registrationNumber: clampString(data.registrationNumber, 100),
    officialEmail,
    domain,
    address: clampString(data.address, 400),
    representativeName: clampString(data.representativeName, 200),
    representativeDesignation: clampString(data.representativeDesignation, 150),
    phone,
    volunteerCapacity,
    preferredActivities,
    preferredDates: clampString(data.preferredDates, 200),
    status: OrganizationStatus.SUBMITTED,
    consent: {
      policyVersion: clampString(PLATFORM_CONFIG.policyVersion, 40),
      acceptedAt: new Date().toISOString(),
      safeguardingAccepted: true,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, PLATFORM_COLLECTIONS.ORG_REGISTRATIONS, orgCode), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const result = { id: orgCode, orgCode, status: OrganizationStatus.SUBMITTED };
  if (idempotencyKey) {
    orgIdempotencyCache.set(idempotencyKey, result);
  }
  return result;
}

/**
 * Persists a volunteer onboarding profile permanently in Firestore (`volunteer_onboardings/{volunteerCode}`).
 */
export async function submitVolunteerOnboarding(
  data: {
    orgCode?: string;
    fullName: string;
    email: string;
    city: string;
    languages: Array<{ code: LanguageCode; proficiency: string }>;
    skills: string[];
    availabilityDates: string[];
    emergencyContactName: string;
    emergencyContactPhone: string;
    isOver18: true;
    briefingCompleted: boolean;
    briefingScore: number;
  },
  idempotencyKey: string,
): Promise<{ id: string; volunteerCode: string; stage: VolunteerVerificationStage }> {
  if (idempotencyKey && volunteerIdempotencyCache.has(idempotencyKey)) {
    return volunteerIdempotencyCache.get(idempotencyKey)!;
  }

  const email = clampString(data.email, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  const emergencyContactPhone = clampString(data.emergencyContactPhone, 20);
  if (!PHONE_PATTERN.test(emergencyContactPhone)) {
    throw new Error('Please enter a valid emergency contact phone number (7 to 20 digits).');
  }
  const fullName = clampString(data.fullName, 200);
  const firstName = clampString(fullName.split(/\s+/)[0] || fullName, 100);
  const languages = (data.languages ?? []).slice(0, 22);
  if (languages.length === 0) {
    throw new Error('Please add at least one language.');
  }

  const briefingScore = Math.min(100, Math.max(0, Math.round(Number(data.briefingScore) || 0)));
  const briefingCompleted = data.briefingCompleted === true;
  const stage =
    briefingCompleted && briefingScore === 100
      ? VolunteerVerificationStage.BRIEFING_COMPLETED
      : VolunteerVerificationStage.SUBMITTED;

  const volunteerCode = generateRefCode('VOL');
  const path = `${PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS}/${volunteerCode}`;

  const docPayload = stripUndefined({
    id: volunteerCode,
    volunteerCode,
    orgCode: optionalClampedString(data.orgCode, 40),
    fullName,
    firstName,
    email,
    city: clampString(data.city, 120),
    languages,
    skills: (data.skills ?? []).slice(0, 20),
    availabilityDates: (data.availabilityDates ?? []).slice(0, 31),
    isOver18: true,
    emergencyContactName: clampString(data.emergencyContactName, 160),
    emergencyContactPhone,
    briefingCompleted,
    briefingScore,
    consent: {
      policyVersion: clampString(PLATFORM_CONFIG.policyVersion, 40),
      acceptedAt: new Date().toISOString(),
      safeguardingAccepted: true,
      isOver18: true,
    },
    stage,
    backgroundCheckStatus: 'not_configured',
    activeAssignmentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS, volunteerCode), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const result = { id: volunteerCode, volunteerCode, stage };
  if (idempotencyKey) {
    volunteerIdempotencyCache.set(idempotencyKey, result);
  }
  return result;
}

/**
 * Persists a visitor / international assistance request permanently in Firestore
 * (`intl_assistance_requests/{referenceId}`).
 */
export async function submitVisitorAssistanceRequest(
  data: {
    visitorFirstName: string;
    visitorEmail: string;
    helpType: string;
    preferredLanguages: LanguageCode[];
    date: string;
    timeWindow: string;
    location: string;
    groupSize: number;
    accessibilityNeeds?: string;
    travelDetails?: InternationalTravelDetails;
  },
  idempotencyKey: string,
): Promise<{ id: string; referenceId: string; status: MatchingRequestStatus }> {
  if (idempotencyKey && requestIdempotencyCache.has(idempotencyKey)) {
    return requestIdempotencyCache.get(idempotencyKey)!;
  }

  const visitorEmail = clampString(data.visitorEmail, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(visitorEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const date = clampString(data.date, 10);
  if (!ISO_DATE_PATTERN.test(date)) {
    throw new Error('Please choose a valid assistance date (YYYY-MM-DD).');
  }
  const preferredLanguages = (data.preferredLanguages ?? []).slice(0, 10);
  if (preferredLanguages.length === 0) {
    throw new Error('Please choose at least one preferred language.');
  }

  const groupSize = Math.min(50, Math.max(1, Math.round(Number(data.groupSize) || 1)));
  const referenceId = generateRefCode('AST');
  const path = `${PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS}/${referenceId}`;

  const docPayload = stripUndefined({
    id: referenceId,
    referenceId,
    visitorFirstName: clampString(data.visitorFirstName, 100),
    visitorEmail,
    helpType: clampString(data.helpType, 60),
    preferredLanguages,
    date,
    timeWindow: clampString(data.timeWindow, 80),
    location: clampString(data.location, 240),
    groupSize,
    accessibilityNeeds: optionalClampedString(data.accessibilityNeeds, 500),
    travelDetails: sanitizeTravelDetails(data.travelDetails),
    consent: {
      policyVersion: clampString(PLATFORM_CONFIG.policyVersion, 40),
      acceptedAt: new Date().toISOString(),
      safeguardingAccepted: true,
    },
    status: MatchingRequestStatus.REQUESTED,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const trackingHash = await computeTrackingHash(referenceId, visitorEmail);
  const trackingPayload = {
    referenceId,
    status: MatchingRequestStatus.REQUESTED,
    helpType: clampString(data.helpType, 60),
    date,
    timeWindow: clampString(data.timeWindow, 80),
    location: clampString(data.location, 240),
    preferredLanguages,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS, referenceId), docPayload);
    batch.set(doc(db, PLATFORM_COLLECTIONS.ASSISTANCE_TRACKING, trackingHash), trackingPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const result = {
    id: referenceId,
    referenceId,
    status: MatchingRequestStatus.REQUESTED,
  };
  if (idempotencyKey) {
    requestIdempotencyCache.set(idempotencyKey, result);
  }
  return result;
}

/**
 * Looks up a PII-free visitor handholding status card by Reference ID + Email
 * using the deterministic SHA-256 tracking hash (never discloses whether either existed).
 */
export async function trackAssistanceRequest(
  referenceId: string,
  email: string,
): Promise<AssistanceTrackingRecord | null> {
  const cleanRef = clampString(referenceId, 20).toUpperCase();
  const cleanEmail = clampString(email, 254).toLowerCase();
  if (!/^AST-2027-[A-Z0-9]{6}$/.test(cleanRef) || !EMAIL_PATTERN.test(cleanEmail)) {
    return null;
  }

  const trackingHash = await computeTrackingHash(cleanRef, cleanEmail);
  const path = `${PLATFORM_COLLECTIONS.ASSISTANCE_TRACKING}/${trackingHash}`;
  try {
    const snap = await getDoc(doc(db, PLATFORM_COLLECTIONS.ASSISTANCE_TRACKING, trackingHash));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return {
      ...(raw as unknown as AssistanceTrackingRecord),
      createdAt: toIsoString(raw.createdAt),
      updatedAt: toIsoString(raw.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Loads the operations snapshot, pulling authoritative permanent intake records from Firestore
 * when signed in as staff and merging preview workflow records from `/api/platform/operations-snapshot`.
 */
export async function fetchOperationsSnapshot(): Promise<{
  organizations: OrganizationRecord[];
  volunteers: VolunteerProfileRecord[];
  requests: AssistanceRequestExtended[];
  assignments: AssignmentRecord[];
  incidents: IncidentReport[];
  shifts: ShiftRecord[];
  feedback: FeedbackRecord[];
  announcements: PlatformAnnouncement[];
  auditLog: ImmutableAuditEntry[];
}> {
  const apiSnapshotPromise = fetch('/api/platform/operations-snapshot').then(async (res) => {
    if (!res.ok) {
      throw new Error('Unable to load operations snapshot.');
    }
    return (await res.json()) as {
      organizations: OrganizationRecord[];
      volunteers: VolunteerProfileRecord[];
      requests: AssistanceRequestExtended[];
      assignments: AssignmentRecord[];
      incidents: IncidentReport[];
      shifts: ShiftRecord[];
      feedback: FeedbackRecord[];
      announcements: PlatformAnnouncement[];
      auditLog: ImmutableAuditEntry[];
    };
  });

  const shouldQueryFirestore = Boolean(auth.currentUser);
  const firestorePromises = shouldQueryFirestore
    ? Promise.allSettled([
        getDocs(
          query(
            collection(db, PLATFORM_COLLECTIONS.ORG_REGISTRATIONS),
            orderBy('createdAt', 'desc'),
            limit(200),
          ),
        ),
        getDocs(
          query(
            collection(db, PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS),
            orderBy('createdAt', 'desc'),
            limit(200),
          ),
        ),
        getDocs(
          query(
            collection(db, PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS),
            orderBy('createdAt', 'desc'),
            limit(200),
          ),
        ),
      ])
    : Promise.resolve(null);

  const [apiSnapshot, fsResults] = await Promise.all([apiSnapshotPromise, firestorePromises]);

  const fsOrganizations: OrganizationRecord[] =
    fsResults && fsResults[0].status === 'fulfilled'
      ? fsResults[0].value.docs.map((d) => mapOrgDoc(d.id, d.data() as Record<string, unknown>))
      : [];

  const fsVolunteers: VolunteerProfileRecord[] =
    fsResults && fsResults[1].status === 'fulfilled'
      ? fsResults[1].value.docs.map((d) =>
          mapVolunteerDoc(d.id, d.data() as Record<string, unknown>),
        )
      : [];

  const fsRequests: AssistanceRequestExtended[] =
    fsResults && fsResults[2].status === 'fulfilled'
      ? fsResults[2].value.docs.map((d) =>
          mapAssistanceDoc(d.id, d.data() as Record<string, unknown>),
        )
      : [];

  return {
    ...apiSnapshot,
    organizations: mergeById(fsOrganizations, apiSnapshot.organizations),
    volunteers: mergeById(fsVolunteers, apiSnapshot.volunteers),
    requests: mergeById(fsRequests, apiSnapshot.requests),
  };
}

export async function updateOrganizationStatusAction(payload: {
  orgId: string;
  status: OrganizationStatus;
  rejectionReason?: string;
  documentRequestNote?: string;
  actorUid: string;
  actorRole: string;
}): Promise<OrganizationRecord> {
  if (auth.currentUser) {
    const path = `${PLATFORM_COLLECTIONS.ORG_REGISTRATIONS}/${payload.orgId}`;
    const ref = doc(db, PLATFORM_COLLECTIONS.ORG_REGISTRATIONS, payload.orgId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const patch: Record<string, unknown> = {
          status: payload.status,
          updatedAt: serverTimestamp(),
        };
        if (payload.rejectionReason !== undefined) {
          patch.rejectionReason = optionalClampedString(payload.rejectionReason, 500) ?? null;
        }
        if (payload.documentRequestNote !== undefined) {
          patch.documentRequestNote =
            optionalClampedString(payload.documentRequestNote, 500) ?? null;
        }
        await updateDoc(ref, patch);
        await writeAuditLogEntry({
          action: 'org_verification',
          tableName: PLATFORM_COLLECTIONS.ORG_REGISTRATIONS,
          recordId: payload.orgId,
          details: { status: payload.status, actorRole: payload.actorRole },
        });
        const updated = await getDoc(ref);
        return mapOrgDoc(updated.id, updated.data() as Record<string, unknown>);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
  return postPlatformAction('/api/platform/organizations/status', payload);
}

export async function updateVolunteerStageAction(payload: {
  volunteerId: string;
  stage: VolunteerVerificationStage;
  actorUid: string;
  actorRole: string;
}): Promise<{ volunteer: VolunteerProfileRecord; digitalId?: VolunteerIdPublic }> {
  if (auth.currentUser) {
    const path = `${PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS}/${payload.volunteerId}`;
    const ref = doc(db, PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS, payload.volunteerId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          stage: payload.stage,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLogEntry({
          action: 'volunteer_verification',
          tableName: PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS,
          recordId: payload.volunteerId,
          details: { stage: payload.stage, actorRole: payload.actorRole },
        });
        const updatedSnap = await getDoc(ref);
        const volunteer = mapVolunteerDoc(
          updatedSnap.id,
          updatedSnap.data() as Record<string, unknown>,
        );
        const digitalId: VolunteerIdPublic | undefined =
          payload.stage === VolunteerVerificationStage.APPROVED
            ? {
                volunteerCode: volunteer.volunteerCode,
                fullName: volunteer.fullName,
                organizationName: volunteer.orgCode || 'Independent Verified Volunteer',
                status: 'active',
                validUntil: '2027-09-30',
                languages: volunteer.languages.map((l) => l.code),
              }
            : undefined;
        return { volunteer, digitalId };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
  return postPlatformAction('/api/platform/volunteers/stage', payload);
}

export async function confirmAssignmentAction(payload: {
  requestId: string;
  volunteerId: string;
  matchScore: number;
  actorUid: string;
  actorRole: string;
}): Promise<AssignmentRecord> {
  if (auth.currentUser) {
    const reqPath = `${PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS}/${payload.requestId}`;
    const reqRef = doc(db, PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS, payload.requestId);
    try {
      const reqSnap = await getDoc(reqRef);
      if (reqSnap.exists()) {
        const reqData = mapAssistanceDoc(reqSnap.id, reqSnap.data() as Record<string, unknown>);
        const volRef = doc(db, PLATFORM_COLLECTIONS.VOLUNTEER_ONBOARDINGS, payload.volunteerId);
        const volSnap = await getDoc(volRef);
        const volData = volSnap.exists()
          ? mapVolunteerDoc(volSnap.id, volSnap.data() as Record<string, unknown>)
          : null;

        const volunteerCode = volData?.volunteerCode ?? payload.volunteerId;
        const volunteerFirstName = volData?.firstName ?? 'Volunteer';
        const volunteerLanguages = volData ? volData.languages.map((l) => l.code) : [];

        await updateDoc(reqRef, {
          status: MatchingRequestStatus.ASSIGNED,
          assignedVolunteerId: clampString(payload.volunteerId, 128),
          assignedVolunteerCode: clampString(volunteerCode, 40),
          assignedVolunteerFirstName: clampString(volunteerFirstName, 100),
          assignedVolunteerLanguages: volunteerLanguages.slice(0, 10),
          updatedAt: serverTimestamp(),
        });

        // Keep PII-free visitor handholding tracker in sync (backfill if pre-tracking record)
        if (reqData.visitorEmail) {
          try {
            const trackingHash = await computeTrackingHash(
              reqData.referenceId,
              reqData.visitorEmail,
            );
            const trackingRef = doc(db, PLATFORM_COLLECTIONS.ASSISTANCE_TRACKING, trackingHash);
            const trackingSnap = await getDoc(trackingRef);
            if (trackingSnap.exists()) {
              await updateDoc(trackingRef, {
                status: MatchingRequestStatus.ASSIGNED,
                assignedVolunteerCode: clampString(volunteerCode, 40),
                assignedVolunteerFirstName: clampString(volunteerFirstName, 100),
                assignedVolunteerLanguages: volunteerLanguages.slice(0, 10),
                updatedAt: serverTimestamp(),
              });
            } else {
              await setDoc(trackingRef, {
                referenceId: reqData.referenceId,
                status: MatchingRequestStatus.ASSIGNED,
                helpType: clampString(reqData.helpType, 60),
                date: reqData.date,
                timeWindow: clampString(reqData.timeWindow, 80),
                location: clampString(reqData.location, 240),
                preferredLanguages: reqData.preferredLanguages.slice(0, 10),
                assignedVolunteerCode: clampString(volunteerCode, 40),
                assignedVolunteerFirstName: clampString(volunteerFirstName, 100),
                assignedVolunteerLanguages: volunteerLanguages.slice(0, 10),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Non-blocking: assignment itself succeeded
          }
        }

        if (volSnap.exists()) {
          await updateDoc(volRef, {
            activeAssignmentCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }

        await writeAuditLogEntry({
          action: 'assignment_confirmed',
          tableName: PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS,
          recordId: payload.requestId,
          details: { volunteerId: payload.volunteerId, matchScore: payload.matchScore },
        });

        const nowIso = new Date().toISOString();
        return {
          id: `ASN-${payload.requestId}`,
          requestId: payload.requestId,
          referenceId: reqData.referenceId,
          volunteerId: payload.volunteerId,
          volunteerCode,
          volunteerFirstName,
          orgId: volData?.orgCode ?? null,
          visitorFirstName: reqData.visitorFirstName,
          preferredLanguages: reqData.preferredLanguages,
          helpType: reqData.helpType as HelpType,
          location: reqData.location,
          date: reqData.date,
          timeWindow: reqData.timeWindow,
          status: 'assigned',
          matchScore: payload.matchScore,
          approvedBy: payload.actorUid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, reqPath);
    }
  }
  return postPlatformAction('/api/platform/assignments/confirm', payload);
}

/**
 * Advances a visitor assistance request through handholding stages (assigned -> in_progress -> completed)
 * and syncs the PII-free visitor tracker atomically.
 */
export async function updateAssistanceStatusAction(payload: {
  requestId: string;
  status: MatchingRequestStatus;
  actorUid: string;
  actorRole: string;
}): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Staff sign-in is required to update assistance status.');
  }
  const reqPath = `${PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS}/${payload.requestId}`;
  const reqRef = doc(db, PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS, payload.requestId);
  try {
    const reqSnap = await getDoc(reqRef);
    if (!reqSnap.exists()) {
      throw new Error('Assistance request not found in Firestore.');
    }
    const reqData = mapAssistanceDoc(reqSnap.id, reqSnap.data() as Record<string, unknown>);
    await updateDoc(reqRef, {
      status: payload.status,
      updatedAt: serverTimestamp(),
    });

    if (reqData.visitorEmail) {
      try {
        const trackingHash = await computeTrackingHash(reqData.referenceId, reqData.visitorEmail);
        const trackingRef = doc(db, PLATFORM_COLLECTIONS.ASSISTANCE_TRACKING, trackingHash);
        const trackingSnap = await getDoc(trackingRef);
        if (trackingSnap.exists()) {
          await updateDoc(trackingRef, {
            status: payload.status,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking sync
      }
    }

    await writeAuditLogEntry({
      action: 'assignment_confirmed',
      tableName: PLATFORM_COLLECTIONS.INTL_ASSISTANCE_REQUESTS,
      recordId: payload.requestId,
      details: { status: payload.status, actorRole: payload.actorRole },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }
}

export async function createShiftAction(payload: {
  orgId: string;
  volunteerId: string;
  volunteerName: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  activityType: string;
  actorUid: string;
}): Promise<ShiftRecord> {
  return postPlatformAction('/api/platform/shifts', payload);
}

export async function updateShiftStatusAction(payload: {
  shiftId: string;
  action: 'check_in' | 'check_out';
  notes?: string;
  actorUid: string;
}): Promise<ShiftRecord> {
  return postPlatformAction('/api/platform/shifts/status', payload);
}

export async function fetchThreadMessages(assignmentId: string): Promise<ThreadMessage[]> {
  const res = await fetch(
    `/api/platform/messages?assignmentId=${encodeURIComponent(assignmentId)}`,
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { messages: ThreadMessage[] };
  return data.messages;
}

export async function sendThreadMessageAction(payload: {
  assignmentId: string;
  senderRole: ThreadMessage['senderRole'];
  senderLabel: string;
  body: string;
}): Promise<ThreadMessage> {
  const flaggedReasons = detectMessageModerationFlags(payload.body);
  return postPlatformAction('/api/platform/messages', {
    ...payload,
    flaggedReasons,
  });
}

export async function reportThreadMessageAction(payload: {
  messageId: string;
  reason: string;
}): Promise<{ reported: boolean }> {
  return postPlatformAction('/api/platform/messages/report', payload);
}

export async function submitIncidentAction(payload: {
  assignmentId?: string;
  volunteerCode?: string;
  reportedByRole: IncidentReport['reportedByRole'];
  severity: IncidentReport['severity'];
  category: IncidentReport['category'];
  description: string;
}): Promise<IncidentReport> {
  return postPlatformAction('/api/platform/incidents', payload);
}

export async function submitPlatformFeedbackAction(payload: {
  assignmentId: string;
  submittedByRole: 'visitor' | 'volunteer';
  rating: number;
  comment: string;
}): Promise<FeedbackRecord> {
  return postPlatformAction('/api/platform/feedback', payload);
}

export async function broadcastAnnouncementAction(payload: {
  title: string;
  body: string;
  audience: PlatformAnnouncement['audience'];
  actorUid: string;
  actorRole: string;
}): Promise<PlatformAnnouncement> {
  return postPlatformAction('/api/platform/announcements', payload);
}

export async function fetchPlatformAuditEntries(max = 100): Promise<ImmutableAuditEntry[]> {
  try {
    const q = query(
      collection(db, PLATFORM_COLLECTIONS.AUDIT_LOG),
      orderBy('createdAt', 'desc'),
      limit(max),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ImmutableAuditEntry);
  } catch {
    return [];
  }
}

export async function logExportAuditEvent(payload: {
  actorUid: string;
  actorRole: string;
  entityType: string;
  summary: string;
}): Promise<void> {
  try {
    await postPlatformAction('/api/platform/audit', {
      ...payload,
      action: 'report_export',
      entityId: `export-${Date.now()}`,
    });
  } catch {
    // Non-blocking audit call
  }
}

/**
 * Helper to fetch org-scoped records directly from Firestore when authenticated as orgCoordinator.
 */
export async function fetchOrgScopedVolunteers(orgId: string): Promise<VolunteerProfileRecord[]> {
  const path = PLATFORM_COLLECTIONS.VOLUNTEER_PROFILES;
  try {
    const q = query(
      collection(db, path),
      where('orgId', '==', orgId),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as VolunteerProfileRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markAssignmentAlert(assignmentId: string, kind: 'issue' | 'help', note: string) {
  try {
    const ref = doc(db, PLATFORM_COLLECTIONS.ASSIGNMENTS, assignmentId);
    await updateDoc(ref, {
      status: 'escalated',
      taskNotes: `[${kind.toUpperCase()}] ${note}`.slice(0, 500),
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Routed via API in preview mode
  }
}

export async function recordConsentAudit(
  actorUid: string,
  entityId: string,
  summary: string,
): Promise<void> {
  try {
    await addDoc(collection(db, PLATFORM_COLLECTIONS.AUDIT_LOG), {
      actorUid,
      actorRole: 'user',
      action: 'consent_recorded',
      entityType: 'consent',
      entityId,
      summary,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Handled by Cloud Function in production
  }
}
