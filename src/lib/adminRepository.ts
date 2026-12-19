import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type WriteBatch,
} from 'firebase/firestore';
import type { LanguageCode } from '../i18n/languages';
import {
  AppRole,
  COLLECTIONS,
  type Announcement,
  type ApplicationStatus,
  type AssistanceRequest,
  type AssistanceStatus,
  type AuditLogEntry,
  type CulturalGuideEntry,
  type Destination,
  type EmergencyContact,
  type EventRecord,
  type Facility,
  type FaqEntry,
  type PartnershipInquiry,
  type PartnershipStatus,
  type Profile,
  type Sponsor,
  type SponsorCategory,
  type StaffInvite,
  type TranslationEntry,
  type UserRole,
  type VisitorProfile,
  type VisitorRegistration,
  type VolunteerApplication,
  type VolunteerGroup,
  type VolunteerParticipant,
} from '../types/database';
import { canChangeOrRemoveAdmin, type ParsedFacilityCsvRow } from '../utils/adminUtils';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { buildTranslationDocId, computeTrackingHash } from './validation';

function newId(): string {
  return globalThis.crypto.randomUUID();
}

function appendAuditEntry(
  batch: WriteBatch,
  action: string,
  tableName: string,
  recordId: string,
  details?: Record<string, unknown>,
): void {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const logId = newId();
  batch.set(doc(db, COLLECTIONS.AUDIT_LOG, logId), {
    id: logId,
    userId: uid,
    userEmail: auth.currentUser?.email ?? null,
    action: action.slice(0, 80),
    tableName: tableName.slice(0, 80),
    recordId: recordId.slice(0, 200),
    details: details ?? {},
    createdAt: serverTimestamp(),
  });
}

async function listCollection<T>(
  collectionName: string,
  maxItems = 500,
  sortField?: string,
  sortDir: 'asc' | 'desc' = 'desc',
): Promise<Array<T & { _docId: string }>> {
  try {
    const ref = collection(db, collectionName);
    const q = sortField
      ? query(ref, orderBy(sortField, sortDir), limit(maxItems))
      : query(ref, limit(maxItems));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as T), _docId: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export type WithDocId<T> = T & { _docId: string };

// -----------------------------------------------------------------------------
// Reads (Enforced by Firestore Security Rules)
// -----------------------------------------------------------------------------
export const listVisitorProfiles = () => listCollection<VisitorProfile>(COLLECTIONS.VISITOR_PROFILES, 500, 'createdAt', 'desc');
export const listVisitorRegistrations = () => listCollection<VisitorRegistration>(COLLECTIONS.VISITOR_REGISTRATIONS, 500, 'createdAt', 'desc');
export const listVolunteerApplications = () => listCollection<VolunteerApplication>(COLLECTIONS.VOLUNTEER_APPLICATIONS, 500, 'createdAt', 'desc');
export const listVolunteerGroups = () => listCollection<VolunteerGroup>(COLLECTIONS.VOLUNTEER_GROUPS, 500, 'createdAt', 'desc');
export const listPartnershipInquiries = () => listCollection<PartnershipInquiry>(COLLECTIONS.PARTNERSHIP_INQUIRIES, 500, 'createdAt', 'desc');
export const listSponsorCategories = () => listCollection<SponsorCategory>(COLLECTIONS.SPONSOR_CATEGORIES, 100, 'sortOrder', 'asc');
export const listSponsors = () => listCollection<Sponsor>(COLLECTIONS.SPONSORS, 200, 'createdAt', 'desc');
export const listDestinations = () => listCollection<Destination>(COLLECTIONS.DESTINATIONS, 200, 'createdAt', 'desc');
export const listEvents = () => listCollection<EventRecord>(COLLECTIONS.EVENTS, 200, 'createdAt', 'desc');
export const listFacilities = () => listCollection<Facility>(COLLECTIONS.FACILITIES, 500, 'createdAt', 'desc');
export const listEmergencyContacts = () => listCollection<EmergencyContact>(COLLECTIONS.EMERGENCY_CONTACTS, 100, 'sortOrder', 'asc');
export const listAnnouncements = () => listCollection<Announcement>(COLLECTIONS.ANNOUNCEMENTS, 200, 'createdAt', 'desc');
export const listFaqs = () => listCollection<FaqEntry>(COLLECTIONS.FAQS, 200, 'sortOrder', 'asc');
export const listCulturalGuides = () => listCollection<CulturalGuideEntry>(COLLECTIONS.CULTURAL_GUIDES, 200, 'sortOrder', 'asc');
export const listAssistanceRequests = () => listCollection<AssistanceRequest>(COLLECTIONS.ASSISTANCE_REQUESTS, 500, 'createdAt', 'desc');
export const listTranslations = () => listCollection<TranslationEntry>(COLLECTIONS.TRANSLATIONS, 1000);
export const listUserRoles = () => listCollection<UserRole>(COLLECTIONS.USER_ROLES, 200);
export const listProfiles = () => listCollection<Profile>(COLLECTIONS.PROFILES, 500);
export const listStaffInvites = () => listCollection<StaffInvite>(COLLECTIONS.STAFF_INVITES, 200, 'createdAt', 'desc');
export const listAuditLogs = () => listCollection<AuditLogEntry>(COLLECTIONS.AUDIT_LOG, 500, 'createdAt', 'desc');

export async function listParticipantsByGroup(groupId: string): Promise<WithDocId<VolunteerParticipant>[]> {
  try {
    const q = query(
      collection(db, COLLECTIONS.VOLUNTEER_PARTICIPANTS),
      where('groupId', '==', groupId),
      limit(200),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as VolunteerParticipant), _docId: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTIONS.VOLUNTEER_PARTICIPANTS);
  }
}

// -----------------------------------------------------------------------------
// Volunteer Actions (Atomic status + tracking + audit_log)
// -----------------------------------------------------------------------------
export async function adminUpdateVolunteerStatus(
  app: WithDocId<VolunteerApplication>,
  nextStatus: ApplicationStatus,
  adminNotes?: string,
  includeNotes = false,
): Promise<void> {
  const path = `${COLLECTIONS.VOLUNTEER_APPLICATIONS}/${app._docId}`;
  try {
    const trackingHash = await computeTrackingHash(app.referenceId, app.email);
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (includeNotes) {
      updatePayload.adminNotes = adminNotes?.trim() ? adminNotes.trim().slice(0, 2000) : null;
    }
    batch.update(doc(db, COLLECTIONS.VOLUNTEER_APPLICATIONS, app._docId), updatePayload);
    batch.update(doc(db, COLLECTIONS.APPLICATION_TRACKING, trackingHash), { status: nextStatus });
    appendAuditEntry(batch, 'status_change', COLLECTIONS.VOLUNTEER_APPLICATIONS, app.referenceId, {
      fromStatus: app.status,
      toStatus: nextStatus,
      notesUpdated: includeNotes,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateVolunteerNotes(
  app: WithDocId<VolunteerApplication>,
  adminNotes: string,
): Promise<void> {
  const path = `${COLLECTIONS.VOLUNTEER_APPLICATIONS}/${app._docId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, COLLECTIONS.VOLUNTEER_APPLICATIONS, app._docId), {
      adminNotes: adminNotes.trim() ? adminNotes.trim().slice(0, 2000) : null,
      updatedAt: serverTimestamp(),
    });
    appendAuditEntry(batch, 'notes_update', COLLECTIONS.VOLUNTEER_APPLICATIONS, app.referenceId);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminBulkUpdateVolunteerStatus(
  apps: readonly WithDocId<VolunteerApplication>[],
  nextStatus: ApplicationStatus,
): Promise<{ updated: number; failed: number }> {
  let updated = 0;
  let failed = 0;
  for (const app of apps) {
    try {
      await adminUpdateVolunteerStatus(app, nextStatus);
      updated++;
    } catch {
      failed++;
    }
  }
  return { updated, failed };
}

export async function adminUpdateGroupStatus(
  group: WithDocId<VolunteerGroup>,
  nextStatus: ApplicationStatus,
): Promise<void> {
  const path = `${COLLECTIONS.VOLUNTEER_GROUPS}/${group._docId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, COLLECTIONS.VOLUNTEER_GROUPS, group._docId), { status: nextStatus });
    appendAuditEntry(batch, 'status_change', COLLECTIONS.VOLUNTEER_GROUPS, group.referenceId, {
      fromStatus: group.status,
      toStatus: nextStatus,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Assistance Requests
// -----------------------------------------------------------------------------
export async function adminUpdateAssistanceRequest(
  reqItem: WithDocId<AssistanceRequest>,
  nextStatus: AssistanceStatus,
  adminNotes: string,
): Promise<void> {
  const path = `${COLLECTIONS.ASSISTANCE_REQUESTS}/${reqItem._docId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, COLLECTIONS.ASSISTANCE_REQUESTS, reqItem._docId), {
      status: nextStatus,
      adminNotes: adminNotes.trim() ? adminNotes.trim().slice(0, 2000) : null,
    });
    appendAuditEntry(batch, 'status_change', COLLECTIONS.ASSISTANCE_REQUESTS, reqItem.referenceId, {
      fromStatus: reqItem.status,
      toStatus: nextStatus,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Sponsors & Partnership Inquiries
// -----------------------------------------------------------------------------
export async function adminUpdateInquiry(
  inquiry: WithDocId<PartnershipInquiry>,
  nextStatus: PartnershipStatus,
  adminNotes: string,
): Promise<void> {
  const path = `${COLLECTIONS.PARTNERSHIP_INQUIRIES}/${inquiry._docId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, COLLECTIONS.PARTNERSHIP_INQUIRIES, inquiry._docId), {
      status: nextStatus,
      adminNotes: adminNotes.trim() ? adminNotes.trim().slice(0, 2000) : null,
    });
    appendAuditEntry(batch, 'status_change', COLLECTIONS.PARTNERSHIP_INQUIRIES, inquiry.referenceId, {
      fromStatus: inquiry.status,
      toStatus: nextStatus,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveSponsorCategory(
  slug: string,
  payload: Pick<SponsorCategory, 'name' | 'sortOrder'>,
  isNew: boolean,
): Promise<void> {
  const path = `${COLLECTIONS.SPONSOR_CATEGORIES}/${slug}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.SPONSOR_CATEGORIES, slug);
    if (isNew) {
      batch.set(ref, { slug, name: payload.name, sortOrder: payload.sortOrder, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, { name: payload.name, sortOrder: payload.sortOrder });
    }
    appendAuditEntry(batch, isNew ? 'create' : 'update', COLLECTIONS.SPONSOR_CATEGORIES, slug, {
      sortOrder: payload.sortOrder,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveSponsor(
  sponsorId: string | null,
  payload: Omit<Sponsor, 'createdAt'>,
): Promise<string> {
  const id = sponsorId ?? newId();
  const path = `${COLLECTIONS.SPONSORS}/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.SPONSORS, id);
    if (!sponsorId) {
      batch.set(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, {
        categoryId: payload.categoryId,
        name: payload.name,
        logoUrl: payload.logoUrl ?? null,
        websiteUrl: payload.websiteUrl ?? null,
        isVisible: payload.isVisible,
        isConfirmed: payload.isConfirmed,
      });
    }
    appendAuditEntry(
      batch,
      sponsorId ? 'sponsor_visibility' : 'create',
      COLLECTIONS.SPONSORS,
      id,
      { name: payload.name, isConfirmed: payload.isConfirmed, isVisible: payload.isVisible },
    );
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteRecord(
  collectionName: string,
  docId: string,
  label?: string,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, collectionName, docId));
    appendAuditEntry(batch, 'delete', collectionName, docId, label ? { label } : undefined);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Content Management Helpers
// -----------------------------------------------------------------------------
export async function adminSaveDestination(
  slug: string,
  payload: Omit<Destination, 'slug' | 'createdAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `${COLLECTIONS.DESTINATIONS}/${slug}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.DESTINATIONS, slug);
    const cleanPayload = {
      name: payload.name,
      description: payload.description,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      category: payload.category || null,
      imageUrl: payload.imageUrl || null,
      address: payload.address || null,
      etiquette: payload.etiquette ?? {},
      whatToCarry: payload.whatToCarry ?? {},
      bestTime: payload.bestTime ?? {},
      isVerified: Boolean(payload.isVerified),
      sourceUrl: payload.sourceUrl || null,
      isPublished: Boolean(payload.isPublished),
    };
    if (isNew) {
      batch.set(ref, { slug, ...cleanPayload, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, cleanPayload);
    }
    appendAuditEntry(
      batch,
      payload.isPublished ? 'publish' : isNew ? 'create' : 'update',
      COLLECTIONS.DESTINATIONS,
      slug,
      { isPublished: cleanPayload.isPublished, isVerified: cleanPayload.isVerified },
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveEvent(
  slug: string,
  payload: {
    title: EventRecord['title'];
    description: EventRecord['description'];
    explanation?: EventRecord['explanation'];
    visitorInstructions?: EventRecord['visitorInstructions'];
    location?: string | null;
    startDate?: Timestamp | null;
    endDate?: Timestamp | null;
    isOfficial: boolean;
    isVerified?: boolean;
    sourceUrl?: string | null;
    isPublished: boolean;
  },
  isNew: boolean,
): Promise<void> {
  const path = `${COLLECTIONS.EVENTS}/${slug}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.EVENTS, slug);
    const clean = {
      title: payload.title,
      description: payload.description,
      explanation: payload.explanation ?? {},
      visitorInstructions: payload.visitorInstructions ?? {},
      location: payload.location || null,
      startDate: payload.startDate ?? null,
      endDate: payload.endDate ?? null,
      isOfficial: Boolean(payload.isOfficial),
      isVerified: Boolean(payload.isVerified),
      sourceUrl: payload.sourceUrl || null,
      isPublished: Boolean(payload.isPublished),
    };
    if (isNew) {
      batch.set(ref, { slug, ...clean, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, clean);
    }
    appendAuditEntry(
      batch,
      payload.isPublished ? 'publish' : isNew ? 'create' : 'update',
      COLLECTIONS.EVENTS,
      slug,
      { isOfficial: clean.isOfficial, isPublished: clean.isPublished },
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveFacility(
  id: string,
  payload: Omit<Facility, 'id' | 'createdAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `${COLLECTIONS.FACILITIES}/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.FACILITIES, id);
    const clean = {
      category: payload.category,
      name: payload.name,
      description: payload.description,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      address: payload.address || null,
      phone: payload.phone || null,
      accommodationType: payload.accommodationType || null,
      area: payload.area || null,
      priceRange: payload.priceRange || null,
      bookingUrl: payload.bookingUrl || null,
      isVerified: Boolean(payload.isVerified),
      sourceUrl: payload.sourceUrl || null,
      isPublished: Boolean(payload.isPublished),
    };
    if (isNew) {
      batch.set(ref, { id, ...clean, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, clean);
    }
    appendAuditEntry(
      batch,
      payload.isPublished ? 'publish' : isNew ? 'create' : 'update',
      COLLECTIONS.FACILITIES,
      id,
      { category: clean.category, isVerified: clean.isVerified, isPublished: clean.isPublished },
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminBulkImportFacilities(
  rows: readonly ParsedFacilityCsvRow[],
): Promise<{ imported: number }> {
  const validRows = rows.filter((r) => r.errors.length === 0);
  if (validRows.length === 0) return { imported: 0 };
  const chunkSize = 150;
  let imported = 0;

  try {
    for (let i = 0; i < validRows.length; i += chunkSize) {
      const chunk = validRows.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const row of chunk) {
        batch.set(doc(db, COLLECTIONS.FACILITIES, row.id), {
          id: row.id,
          category: row.category,
          name: { en: row.nameEn },
          description: { en: row.descriptionEn },
          latitude: row.latitude,
          longitude: row.longitude,
          address: row.address,
          phone: row.phone,
          accommodationType: null,
          area: null,
          priceRange: null,
          bookingUrl: null,
          isVerified: row.isVerified,
          sourceUrl: row.sourceUrl,
          isPublished: row.isPublished,
          createdAt: serverTimestamp(),
        });
      }
      appendAuditEntry(batch, 'bulk_import', COLLECTIONS.FACILITIES, `batch-${chunk.length}`, {
        count: chunk.length,
      });
      await batch.commit();
      imported += chunk.length;
    }
    return { imported };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.FACILITIES);
  }
}

export async function adminSaveEmergencyContact(
  id: string,
  payload: Omit<EmergencyContact, 'id' | 'createdAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `${COLLECTIONS.EMERGENCY_CONTACTS}/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.EMERGENCY_CONTACTS, id);
    const clean = {
      label: payload.label,
      phone: payload.phone.trim(),
      isVerified: Boolean(payload.isVerified),
      sourceUrl: payload.sourceUrl || null,
      sortOrder: payload.sortOrder,
      isPublished: Boolean(payload.isPublished),
    };
    if (isNew) {
      batch.set(ref, { id, ...clean, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, clean);
    }
    appendAuditEntry(
      batch,
      payload.isPublished ? 'publish' : isNew ? 'create' : 'update',
      COLLECTIONS.EMERGENCY_CONTACTS,
      id,
      { isVerified: clean.isVerified, isPublished: clean.isPublished },
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveAnnouncement(
  id: string | null,
  payload: {
    title: Announcement['title'];
    body: Announcement['body'];
    isPublished: boolean;
    publishedAt?: Timestamp | null;
  },
): Promise<void> {
  const docId = id ?? newId();
  const path = `${COLLECTIONS.ANNOUNCEMENTS}/${docId}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.ANNOUNCEMENTS, docId);
    const clean = {
      title: payload.title,
      body: payload.body,
      isPublished: payload.isPublished,
      publishedAt: payload.publishedAt ?? null,
    };
    if (!id) {
      batch.set(ref, { ...clean, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, clean);
    }
    appendAuditEntry(batch, payload.isPublished ? 'publish' : 'update', COLLECTIONS.ANNOUNCEMENTS, docId, {
      isPublished: payload.isPublished,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveFaq(
  id: string | null,
  payload: Omit<FaqEntry, 'id' | 'createdAt'>,
): Promise<void> {
  const docId = id ?? newId();
  const path = `${COLLECTIONS.FAQS}/${docId}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.FAQS, docId);
    const clean = {
      question: payload.question,
      answer: payload.answer,
      category: payload.category || null,
      sortOrder: payload.sortOrder,
      isPublished: payload.isPublished,
    };
    if (!id) {
      batch.set(ref, { id: docId, ...clean, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, clean);
    }
    appendAuditEntry(batch, payload.isPublished ? 'publish' : 'update', COLLECTIONS.FAQS, docId);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveCulturalGuide(
  id: string | null,
  payload: Omit<CulturalGuideEntry, 'id' | 'createdAt'>,
): Promise<void> {
  const docId = id ?? newId();
  const path = `${COLLECTIONS.CULTURAL_GUIDES}/${docId}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.CULTURAL_GUIDES, docId);
    const clean = {
      title: payload.title,
      body: payload.body,
      section: payload.section || null,
      sortOrder: payload.sortOrder,
      isPublished: payload.isPublished,
    };
    if (!id) {
      batch.set(ref, { id: docId, ...clean, createdAt: serverTimestamp() });
    } else {
      batch.update(ref, clean);
    }
    appendAuditEntry(batch, payload.isPublished ? 'publish' : 'update', COLLECTIONS.CULTURAL_GUIDES, docId);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveTranslationOverride(
  language: LanguageCode,
  fullKey: string,
  value: string,
): Promise<void> {
  const dotIdx = fullKey.indexOf('.');
  const namespace = dotIdx > 0 ? fullKey.slice(0, dotIdx) : 'common';
  const key = dotIdx > 0 ? fullKey.slice(dotIdx + 1) : fullKey;
  const docId = buildTranslationDocId(language, namespace, key);
  const path = `${COLLECTIONS.TRANSLATIONS}/${docId}`;

  try {
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.TRANSLATIONS, docId);
    batch.set(ref, {
      language,
      namespace,
      key,
      value: value.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    appendAuditEntry(batch, 'translation_update', COLLECTIONS.TRANSLATIONS, docId, { language });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Team & Role Management (Admin-only, Last-Admin Protected)
// -----------------------------------------------------------------------------
export async function adminSetUserRole(
  allRoles: readonly UserRole[],
  targetUserId: string,
  nextRole: AppRole,
): Promise<void> {
  const check = canChangeOrRemoveAdmin(allRoles, targetUserId, nextRole);
  if (!check.allowed) {
    throw new Error(check.reason ?? 'Cannot demote the last admin.');
  }
  const path = `${COLLECTIONS.USER_ROLES}/${targetUserId}`;
  try {
    const exists = allRoles.some((r) => r.userId === targetUserId);
    const batch = writeBatch(db);
    const ref = doc(db, COLLECTIONS.USER_ROLES, targetUserId);
    if (exists) {
      batch.update(ref, { role: nextRole, updatedAt: serverTimestamp() });
    } else {
      batch.set(ref, { userId: targetUserId, role: nextRole, updatedAt: serverTimestamp() });
    }
    appendAuditEntry(batch, 'role_change', COLLECTIONS.USER_ROLES, targetUserId, { role: nextRole });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminRemoveUserRole(
  allRoles: readonly UserRole[],
  targetUserId: string,
): Promise<void> {
  const check = canChangeOrRemoveAdmin(allRoles, targetUserId, null);
  if (!check.allowed) {
    throw new Error(check.reason ?? 'Cannot remove the last admin.');
  }
  const path = `${COLLECTIONS.USER_ROLES}/${targetUserId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, COLLECTIONS.USER_ROLES, targetUserId));
    appendAuditEntry(batch, 'role_remove', COLLECTIONS.USER_ROLES, targetUserId);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminCreateStaffInvite(
  email: string,
  role: AppRole.ADMIN | AppRole.MODERATOR,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  const id = newId();
  const path = `${COLLECTIONS.STAFF_INVITES}/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, COLLECTIONS.STAFF_INVITES, id), {
      id,
      email: email.trim().toLowerCase(),
      role,
      invitedBy: uid,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    appendAuditEntry(batch, 'staff_invite', COLLECTIONS.STAFF_INVITES, id, {
      email: email.trim().toLowerCase(),
      role,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminRevokeStaffInvite(inviteId: string): Promise<void> {
  const path = `${COLLECTIONS.STAFF_INVITES}/${inviteId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, COLLECTIONS.STAFF_INVITES, inviteId), { status: 'revoked' });
    appendAuditEntry(batch, 'invite_revoked', COLLECTIONS.STAFF_INVITES, inviteId);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateDocQuick(
  collectionName: string,
  docId: string,
  updates: Record<string, unknown>,
  auditAction: string,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await updateDoc(doc(db, collectionName, docId), updates);
    const logId = newId();
    if (auth.currentUser?.uid) {
      await setDoc(doc(db, COLLECTIONS.AUDIT_LOG, logId), {
        id: logId,
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email ?? null,
        action: auditAction,
        tableName: collectionName,
        recordId: docId,
        details: {},
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCollectionDocDirect(collectionName: string, docId: string): Promise<void> {
  await deleteDoc(doc(db, collectionName, docId));
}
