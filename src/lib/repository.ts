import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { LanguageCode } from '../i18n/languages';
import {
  ApplicationStatus,
  AssistanceStatus,
  COLLECTIONS,
  PartnershipStatus,
  type Announcement,
  type ApplicationTracking,
  type AssistanceType,
  type Destination,
  type EmergencyContact,
  type EventRecord,
  type Facility,
  type FacilityCategory,
  type Sponsor,
  type SponsorCategory,
  type TranslationEntry,
  type VolunteerCategory,
  type VolunteerGroupType,
} from '../types/database';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import {
  computeTrackingHash,
  generateReferenceId,
  isValidEmail,
  isValidPhone,
  validateStringLength,
  validateVisitorRegistrationInput,
  validateVolunteerApplicationInput,
} from './validation';

/**
 * Submit a volunteer application atomically with its PII-free tracking lookup record.
 * Public callers can INSERT only; reading the application itself requires admin or moderator access.
 */
export async function submitVolunteerApplication(input: {
  category: VolunteerCategory;
  groupId?: string | null;
  fullName: string;
  email: string;
  phone: string;
  details?: Record<string, unknown>;
  skills?: string[];
  languages?: string[];
  interests?: string[];
  preferredDates?: string;
  availability?: string;
  consent: boolean;
}): Promise<{ referenceId: string }> {
  const check = validateVolunteerApplicationInput(input);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  const referenceId = generateReferenceId('VOL');
  const trackingHash = await computeTrackingHash(referenceId, input.email);
  const path = `${COLLECTIONS.VOLUNTEER_APPLICATIONS}/${referenceId}`;

  try {
    const batch = writeBatch(db);
    const appRef = doc(db, COLLECTIONS.VOLUNTEER_APPLICATIONS, referenceId);
    const trackingRef = doc(db, COLLECTIONS.APPLICATION_TRACKING, trackingHash);
    const now = serverTimestamp();

    batch.set(appRef, {
      referenceId,
      category: input.category,
      groupId: input.groupId ?? null,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      details: input.details ?? {},
      skills: input.skills ?? [],
      languages: input.languages ?? [],
      interests: input.interests ?? [],
      preferredDates: input.preferredDates?.trim() ?? null,
      availability: input.availability?.trim() ?? null,
      consent: true,
      status: ApplicationStatus.PENDING,
      adminNotes: null,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(trackingRef, {
      referenceId,
      category: input.category,
      status: ApplicationStatus.PENDING,
      createdAt: now,
    });

    await batch.commit();
    return { referenceId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Privacy-preserving application status lookup.
 * Returns ONLY referenceId, category, status, and createdAt when both match.
 * Always throws a generic "Application not found." error on mismatch.
 */
export async function trackApplication(
  referenceId: string,
  email: string,
): Promise<ApplicationTracking> {
  const cleanRef = referenceId.trim().toUpperCase();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanRef || !isValidEmail(cleanEmail)) {
    throw new Error('Application not found.');
  }

  const trackingHash = await computeTrackingHash(cleanRef, cleanEmail);
  const path = `${COLLECTIONS.APPLICATION_TRACKING}/${trackingHash}`;

  try {
    const snapshot = await getDoc(doc(db, COLLECTIONS.APPLICATION_TRACKING, trackingHash));
    if (!snapshot.exists()) {
      throw new Error('Application not found.');
    }
    const data = snapshot.data() as ApplicationTracking;
    if (data.referenceId !== cleanRef) {
      throw new Error('Application not found.');
    }
    return {
      referenceId: data.referenceId,
      category: data.category,
      status: data.status,
      createdAt: data.createdAt,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'Application not found.') {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitVolunteerGroup(input: {
  groupType: VolunteerGroupType;
  organizationName: string;
  representativeName: string;
  designation: string;
  email: string;
  phone: string;
  participantCount: number;
}): Promise<{ referenceId: string }> {
  if (
    !validateStringLength(input.organizationName, 1, 200) ||
    !validateStringLength(input.representativeName, 1, 200) ||
    !validateStringLength(input.designation, 1, 150) ||
    !isValidEmail(input.email) ||
    !isValidPhone(input.phone) ||
    !Number.isInteger(input.participantCount) ||
    input.participantCount < 1 ||
    input.participantCount > 5000
  ) {
    throw new Error('Invalid volunteer group details.');
  }

  const referenceId = generateReferenceId('GRP');
  const path = `${COLLECTIONS.VOLUNTEER_GROUPS}/${referenceId}`;

  try {
    await setDoc(doc(db, COLLECTIONS.VOLUNTEER_GROUPS, referenceId), {
      referenceId,
      groupType: input.groupType,
      organizationName: input.organizationName.trim(),
      representativeName: input.representativeName.trim(),
      designation: input.designation.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      participantCount: input.participantCount,
      status: ApplicationStatus.PENDING,
      createdAt: serverTimestamp(),
    });
    return { referenceId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface VolunteerParticipantInput {
  fullName: string;
  email: string;
  phone: string;
  details?: Record<string, unknown>;
}

/**
 * Persists participants belonging to an already-committed volunteer_groups document.
 * Called strictly after volunteer_groups creation so Firestore exists() rules succeed.
 */
export async function submitVolunteerParticipants(
  groupId: string,
  participants: readonly VolunteerParticipantInput[],
): Promise<void> {
  if (participants.length === 0) return;
  if (participants.length > 100) {
    throw new Error('Maximum 100 participants per submission.');
  }

  const path = COLLECTIONS.VOLUNTEER_PARTICIPANTS;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (const participant of participants) {
      if (
        !validateStringLength(participant.fullName, 1, 200) ||
        !isValidEmail(participant.email) ||
        !isValidPhone(participant.phone)
      ) {
        throw new Error('Invalid participant details.');
      }
      const participantId = globalThis.crypto.randomUUID();
      batch.set(doc(db, COLLECTIONS.VOLUNTEER_PARTICIPANTS, participantId), {
        groupId,
        fullName: participant.fullName.trim(),
        email: participant.email.trim().toLowerCase(),
        phone: participant.phone.trim(),
        details: participant.details ?? {},
        createdAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitVisitorRegistrationWithProfile(input: {
  fullName: string;
  email: string;
  country: string;
  preferredLanguage: LanguageCode;
  interests?: string[];
  accommodationPreference?: string;
  arrivalLocation: string;
  arrivalDate: string;
  departureDate: string;
  numberOfVisitors: number;
  notes?: string;
}): Promise<{ referenceId: string; visitorProfileId: string }> {
  const regCheck = validateVisitorRegistrationInput(input);
  if (!regCheck.valid) {
    throw new Error(regCheck.reason);
  }
  if (!validateStringLength(input.fullName, 1, 200) || !isValidEmail(input.email)) {
    throw new Error('Invalid visitor contact details.');
  }

  const visitorProfileId = globalThis.crypto.randomUUID();
  const referenceId = generateReferenceId('REG');
  const profilePath = `${COLLECTIONS.VISITOR_PROFILES}/${visitorProfileId}`;
  const path = `${COLLECTIONS.VISITOR_REGISTRATIONS}/${referenceId}`;

  try {
    // Commit visitor_profiles first because visitor_registrations security rules
    // check exists() on the parent visitor_profiles document.
    await setDoc(doc(db, COLLECTIONS.VISITOR_PROFILES, visitorProfileId), {
      userId: auth.currentUser?.uid ?? null,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      country: input.country.trim(),
      preferredLanguage: input.preferredLanguage,
      interests: input.interests ?? [],
      accommodationPreference: input.accommodationPreference?.trim() ?? null,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, profilePath);
  }

  try {
    await setDoc(doc(db, COLLECTIONS.VISITOR_REGISTRATIONS, referenceId), {
      referenceId,
      visitorProfileId,
      arrivalLocation: input.arrivalLocation.trim(),
      arrivalDate: input.arrivalDate,
      departureDate: input.departureDate,
      numberOfVisitors: input.numberOfVisitors,
      notes: input.notes?.trim() ?? null,
      createdAt: serverTimestamp(),
    });
    return { referenceId, visitorProfileId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitPartnershipInquiry(input: {
  organizationName: string;
  organizationType: string;
  contactPerson: string;
  designation: string;
  email: string;
  phone: string;
  partnershipCategory: string;
  proposedContribution?: string;
  message: string;
}): Promise<{ referenceId: string }> {
  if (
    !validateStringLength(input.organizationName, 1, 200) ||
    !validateStringLength(input.contactPerson, 1, 200) ||
    !isValidEmail(input.email) ||
    !isValidPhone(input.phone) ||
    !validateStringLength(input.message, 1, 2000)
  ) {
    throw new Error('Invalid partnership inquiry details.');
  }

  const referenceId = generateReferenceId('PRT');
  const path = `${COLLECTIONS.PARTNERSHIP_INQUIRIES}/${referenceId}`;

  try {
    await setDoc(doc(db, COLLECTIONS.PARTNERSHIP_INQUIRIES, referenceId), {
      referenceId,
      organizationName: input.organizationName.trim(),
      organizationType: input.organizationType.trim(),
      contactPerson: input.contactPerson.trim(),
      designation: input.designation.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      partnershipCategory: input.partnershipCategory.trim(),
      proposedContribution: input.proposedContribution?.trim() ?? null,
      message: input.message.trim(),
      status: PartnershipStatus.NEW,
      createdAt: serverTimestamp(),
    });
    return { referenceId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitAssistanceRequest(input: {
  type: AssistanceType;
  name: string;
  email: string;
  phone: string;
  message: string;
}): Promise<{ referenceId: string }> {
  if (
    !validateStringLength(input.name, 1, 200) ||
    !isValidEmail(input.email) ||
    !isValidPhone(input.phone) ||
    !validateStringLength(input.message, 1, 2000)
  ) {
    throw new Error('Invalid assistance request details.');
  }

  const referenceId = generateReferenceId('ASK');
  const path = `${COLLECTIONS.ASSISTANCE_REQUESTS}/${referenceId}`;

  try {
    await setDoc(doc(db, COLLECTIONS.ASSISTANCE_REQUESTS, referenceId), {
      referenceId,
      type: input.type,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      message: input.message.trim(),
      status: AssistanceStatus.OPEN,
      createdAt: serverTimestamp(),
    });
    return { referenceId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitFeedback(input: {
  message: string;
  rating?: number | null;
  language: LanguageCode;
}): Promise<void> {
  if (!validateStringLength(input.message, 1, 2000)) {
    throw new Error('Invalid feedback message.');
  }
  if (input.rating !== undefined && input.rating !== null) {
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
      throw new Error('Rating must be between 1 and 5.');
    }
  }

  const feedbackId = globalThis.crypto.randomUUID();
  const path = `${COLLECTIONS.FEEDBACK}/${feedbackId}`;

  try {
    await setDoc(doc(db, COLLECTIONS.FEEDBACK, feedbackId), {
      message: input.message.trim(),
      rating: input.rating ?? null,
      language: input.language,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Updates only status & updatedAt on volunteer_applications (and synced tracking projection).
 * Safe for both moderators (non-terminal states) and admins.
 */
export async function updateApplicationStatus(
  referenceId: string,
  applicantEmail: string,
  nextStatus: ApplicationStatus,
): Promise<void> {
  const path = `${COLLECTIONS.VOLUNTEER_APPLICATIONS}/${referenceId}`;
  try {
    const trackingHash = await computeTrackingHash(referenceId, applicantEmail);
    await updateDoc(doc(db, COLLECTIONS.VOLUNTEER_APPLICATIONS, referenceId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, COLLECTIONS.APPLICATION_TRACKING, trackingHash), {
      status: nextStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Public Read-Only Content Queries (Strictly Bounded)
// -----------------------------------------------------------------------------
export async function getPublishedDestinations(): Promise<Destination[]> {
  const path = COLLECTIONS.DESTINATIONS;
  try {
    const q = query(collection(db, path), where('isPublished', '==', true), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as Destination);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getPublishedDestinationBySlug(slug: string): Promise<Destination | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const path = `${COLLECTIONS.DESTINATIONS}/${cleanSlug}`;
  try {
    const snapshot = await getDoc(doc(db, COLLECTIONS.DESTINATIONS, cleanSlug));
    if (!snapshot.exists()) return null;
    const data = snapshot.data() as Destination;
    return data.isPublished ? data : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPublishedFacilities(
  category?: FacilityCategory,
): Promise<Facility[]> {
  const path = COLLECTIONS.FACILITIES;
  try {
    const constraints = category
      ? [where('isPublished', '==', true), where('category', '==', category), limit(200)]
      : [where('isPublished', '==', true), limit(200)];
    const q = query(collection(db, path), ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as Facility);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getPublishedEmergencyContacts(): Promise<EmergencyContact[]> {
  const path = COLLECTIONS.EMERGENCY_CONTACTS;
  try {
    const q = query(
      collection(db, path),
      where('isPublished', '==', true),
      orderBy('sortOrder', 'asc'),
      limit(50),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as EmergencyContact);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getSponsorCategories(): Promise<SponsorCategory[]> {
  const path = COLLECTIONS.SPONSOR_CATEGORIES;
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as SponsorCategory);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getConfirmedVisibleSponsors(): Promise<Sponsor[]> {
  const path = COLLECTIONS.SPONSORS;
  try {
    const q = query(
      collection(db, path),
      where('isVisible', '==', true),
      where('isConfirmed', '==', true),
      limit(100),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as Sponsor);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getPublishedEvents(): Promise<EventRecord[]> {
  const path = COLLECTIONS.EVENTS;
  try {
    const q = query(collection(db, path), where('isPublished', '==', true), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as EventRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getPublishedEventBySlug(slug: string): Promise<EventRecord | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const path = `${COLLECTIONS.EVENTS}/${cleanSlug}`;
  try {
    const snapshot = await getDoc(doc(db, COLLECTIONS.EVENTS, cleanSlug));
    if (!snapshot.exists()) return null;
    const data = snapshot.data() as EventRecord;
    return data.isPublished ? data : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPublishedAnnouncements(): Promise<Announcement[]> {
  const path = COLLECTIONS.ANNOUNCEMENTS;
  try {
    const q = query(collection(db, path), where('isPublished', '==', true), limit(20));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as Announcement);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getTranslationOverrides(
  language: LanguageCode,
): Promise<TranslationEntry[]> {
  const path = COLLECTIONS.TRANSLATIONS;
  try {
    const q = query(collection(db, path), where('language', '==', language), limit(200));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => item.data() as TranslationEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
