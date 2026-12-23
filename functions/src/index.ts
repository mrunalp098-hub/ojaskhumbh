import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

initializeApp();
const db = getFirestore();

// Enforce India region (Mumbai) for all Cloud Functions
setGlobalOptions({
  region: 'asia-south1',
  enforceAppCheck: true,
  maxInstances: 20,
});

const HELP_TYPES = [
  'airport_railway_arrival',
  'local_travel',
  'accommodation_help',
  'ghat_visit_guidance',
  'translation',
  'general_guidance',
] as const;

async function getCallerRole(uid: string): Promise<{ role: string; orgId?: string | null }> {
  const snap = await db.doc(`roles/${uid}`).get();
  if (!snap.exists) return { role: 'visitor', orgId: null };
  const data = snap.data() as { role?: string; orgId?: string | null };
  return { role: data.role ?? 'visitor', orgId: data.orgId ?? null };
}

async function writeAudit(entry: {
  actorUid: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}): Promise<void> {
  await db.collection('auditLog').add({
    ...entry,
    createdAt: FieldValue.serverTimestamp(),
  });
}

const orgInputSchema = z.object({
  name: z.string().trim().min(2).max(200),
  type: z.enum(['company', 'college', 'ngo']),
  registrationNumber: z.string().trim().min(3).max(100),
  officialEmail: z.string().trim().email().max(254),
  address: z.string().trim().min(5).max(400),
  representativeName: z.string().trim().min(2).max(200),
  representativeDesignation: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(7).max(20),
  volunteerCapacity: z.number().int().min(1).max(10000),
  preferredActivities: z.array(z.enum(HELP_TYPES)).min(1),
  preferredDates: z.string().trim().min(3).max(200),
  policyVersion: z.string().min(1).max(40),
  safeguardingAccepted: z.literal(true),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

export const registerOrganization = onCall(async (request) => {
  const parsed = orgInputSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid organization details.');
  }

  const refId = parsed.data.idempotencyKey
    ? `ORG-${parsed.data.idempotencyKey.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 24)}`
    : db.collection('organizations').doc().id;

  const docRef = db.doc(`organizations/${refId}`);
  const existing = await docRef.get();
  if (existing.exists) {
    return { id: refId, status: existing.data()?.status, duplicate: true };
  }

  const orgCode = `ORG-2027-${refId.slice(-6).toUpperCase()}`;
  await docRef.set({
    id: refId,
    orgCode,
    ...parsed.data,
    status: 'submitted',
    consent: {
      policyVersion: parsed.data.policyVersion,
      acceptedAt: FieldValue.serverTimestamp(),
      safeguardingAccepted: true,
    },
    createdBy: request.auth?.uid ?? null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAudit({
    actorUid: request.auth?.uid ?? 'anonymous',
    actorRole: 'orgCoordinator',
    action: 'org_verification',
    entityType: 'organizations',
    entityId: refId,
    summary: `Organization registered: ${parsed.data.name}`,
  });

  return { id: refId, orgCode, status: 'submitted' };
});

export const confirmVolunteerAssignment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const caller = await getCallerRole(request.auth.uid);
  if (caller.role !== 'admin' && caller.role !== 'moderator') {
    throw new HttpsError('permission-denied', 'Admin or moderator role required.');
  }

  const schema = z.object({
    requestId: z.string().min(1),
    volunteerId: z.string().min(1),
    matchScore: z.number().min(0).max(100),
  });
  const parsed = schema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid assignment parameters.');
  }

  const reqRef = db.doc(`assistanceRequests/${parsed.data.requestId}`);
  const volRef = db.doc(`volunteerProfiles/${parsed.data.volunteerId}`);

  await db.runTransaction(async (tx) => {
    const [reqSnap, volSnap] = await Promise.all([tx.get(reqRef), tx.get(volRef)]);
    if (!reqSnap.exists || !volSnap.exists) {
      throw new HttpsError('not-found', 'Request or volunteer not found.');
    }
    const vol = volSnap.data()!;
    if (vol.stage !== 'approved' || vol.isOver18 !== true) {
      throw new HttpsError('failed-precondition', 'Only approved 18+ volunteers can be assigned.');
    }

    const reqData = reqSnap.data()!;
    const assignRef = db.collection('assignments').doc();
    tx.set(assignRef, {
      id: assignRef.id,
      requestId: reqRef.id,
      referenceId: reqData.referenceId,
      volunteerId: volRef.id,
      volunteerCode: vol.volunteerCode,
      volunteerFirstName: vol.firstName,
      orgId: vol.orgId ?? null,
      visitorFirstName: reqData.visitorFirstName,
      preferredLanguages: reqData.preferredLanguages,
      helpType: reqData.helpType,
      location: reqData.location,
      date: reqData.date,
      timeWindow: reqData.timeWindow,
      status: 'assigned',
      matchScore: parsed.data.matchScore,
      approvedBy: request.auth!.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.update(reqRef, {
      status: 'assigned',
      assignedVolunteerId: volRef.id,
      assignedVolunteerCode: vol.volunteerCode,
      assignedVolunteerFirstName: vol.firstName,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.update(volRef, {
      activeAssignmentCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAudit({
    actorUid: request.auth.uid,
    actorRole: caller.role,
    action: 'assignment_confirmed',
    entityType: 'assignments',
    entityId: parsed.data.requestId,
    summary: `Assigned volunteer ${parsed.data.volunteerId} to request ${parsed.data.requestId}`,
  });

  return { ok: true };
});

export const healthCheck = onCall({ enforceAppCheck: false }, async () => {
  return {
    status: 'ok',
    region: 'asia-south1',
    timestamp: new Date().toISOString(),
  };
});
