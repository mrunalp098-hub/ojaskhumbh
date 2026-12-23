import crypto from 'node:crypto';
import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import {
  detectMessageModerationFlags,
  isOfficialDomainEmail,
  rankVolunteerMatches,
} from '../src/lib/matchingEngine.ts';
import {
  MatchingRequestStatus,
  OrganizationStatus,
  VolunteerVerificationStage,
  type AssignmentRecord,
  type AssistanceRequestExtended,
  type FeedbackRecord,
  type ImmutableAuditEntry,
  type IncidentReport,
  type OrganizationRecord,
  type PlatformAnnouncement,
  type ShiftRecord,
  type ThreadMessage,
  type VolunteerIdPublic,
  type VolunteerProfileRecord,
} from '../src/types/platform.ts';
import { SlidingWindowRateLimiter } from './ojasAiCore.ts';

const apiLimiter = new SlidingWindowRateLimiter(30, 500);
const idempotencyCache = new Map<string, { expiresAt: number; payload: unknown }>();

// Honest pilot preview store (used only before Cloud Functions + Admin SDK are deployed).
// Zero fabricated sponsors, dates, phone numbers, or official statistics.
const state: {
  organizations: OrganizationRecord[];
  volunteers: VolunteerProfileRecord[];
  requests: AssistanceRequestExtended[];
  assignments: AssignmentRecord[];
  messages: ThreadMessage[];
  shifts: ShiftRecord[];
  feedback: FeedbackRecord[];
  incidents: IncidentReport[];
  announcements: PlatformAnnouncement[];
  auditLog: ImmutableAuditEntry[];
  volunteerIds: Map<string, VolunteerIdPublic>;
} = {
  organizations: [],
  volunteers: [],
  requests: [],
  assignments: [],
  messages: [],
  shifts: [],
  feedback: [],
  incidents: [],
  announcements: [],
  auditLog: [],
  volunteerIds: new Map(),
};

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function makeCode(prefix: string): string {
  return `${prefix}-2027-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function appendAudit(entry: Omit<ImmutableAuditEntry, 'id' | 'createdAt'>): ImmutableAuditEntry {
  const full: ImmutableAuditEntry = {
    id: makeId('AUD'),
    ...entry,
    createdAt: new Date().toISOString(),
  };
  state.auditLog.unshift(full);
  if (state.auditLog.length > 500) state.auditLog.length = 500;
  return full;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkIdempotency(req: Request, res: Response): string | null {
  const raw = req.headers['x-idempotency-key'];
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const key = raw.trim().slice(0, 128);
  const existing = idempotencyCache.get(key);
  if (existing && existing.expiresAt > Date.now()) {
    res.status(200).json(existing.payload);
    return '__HIT__';
  }
  return key;
}

function saveIdempotency(key: string | null, payload: unknown): void {
  if (!key || key === '__HIT__') return;
  idempotencyCache.set(key, { expiresAt: Date.now() + 10 * 60_000, payload });
  if (idempotencyCache.size > 2000) {
    const now = Date.now();
    for (const [k, v] of idempotencyCache.entries()) {
      if (v.expiresAt <= now) idempotencyCache.delete(k);
    }
  }
}

const orgSchema = z.object({
  name: z.string().trim().min(2).max(200),
  type: z.enum(['company', 'college', 'ngo']),
  registrationNumber: z.string().trim().min(3).max(100),
  officialEmail: z.string().trim().email().max(254),
  address: z.string().trim().min(5).max(400),
  representativeName: z.string().trim().min(2).max(200),
  representativeDesignation: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/),
  volunteerCapacity: z.number().int().min(1).max(10000),
  preferredActivities: z.array(z.string().min(2).max(60)).min(1),
  preferredDates: z.string().trim().min(3).max(200),
  consent: z.object({
    policyVersion: z.string().min(1).max(40),
    acceptedAt: z.string().min(1).max(60),
    safeguardingAccepted: z.literal(true),
  }),
});

const volunteerSchema = z.object({
  orgCode: z.string().trim().max(40).optional(),
  fullName: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(254),
  city: z.string().trim().min(2).max(120),
  languages: z.array(z.object({ code: z.string().min(2).max(5), proficiency: z.string() })).min(1),
  skills: z.array(z.string().min(2).max(60)).min(1),
  availabilityDates: z.array(z.string().min(4).max(20)).min(1),
  emergencyContactName: z.string().trim().min(2).max(200),
  emergencyContactPhone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/),
  isOver18: z.literal(true),
  briefingCompleted: z.boolean(),
  briefingScore: z.number().min(0).max(100),
  consent: z.object({
    policyVersion: z.string().min(1).max(40),
    acceptedAt: z.string().min(1).max(60),
    safeguardingAccepted: z.literal(true),
    isOver18: z.literal(true),
  }),
});

const assistanceSchema = z.object({
  visitorFirstName: z.string().trim().min(2).max(100),
  visitorEmail: z.string().trim().email().max(254),
  helpType: z.string().min(2).max(60),
  preferredLanguages: z.array(z.string().min(2).max(5)).min(1).max(5),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeWindow: z.string().trim().min(2).max(100),
  location: z.string().trim().min(3).max(200),
  groupSize: z.number().int().min(1).max(50),
  accessibilityNeeds: z.string().trim().max(500).optional(),
  travelDetails: z
    .object({
      nationality: z.string().trim().max(100).optional(),
      arrivalMode: z.enum(['flight', 'train', 'bus', 'road']).optional(),
      carrierName: z.string().trim().max(100).optional(),
      flightOrTrainNumber: z.string().trim().max(40).optional(),
      arrivalHub: z.string().trim().max(160).optional(),
      ticketReference: z.string().trim().max(60).optional(),
      arrivalDateTime: z.string().trim().max(40).optional(),
      departureDate: z.string().trim().max(20).optional(),
      visaType: z
        .enum(['e_tourist', 'tourist', 'business', 'entry', 'other', 'not_applicable'])
        .optional(),
      visaExpiryDate: z.string().trim().max(20).optional(),
      passportExpiryDate: z.string().trim().max(20).optional(),
    })
    .optional(),
  consent: z.object({
    policyVersion: z.string().min(1).max(40),
    acceptedAt: z.string().min(1).max(60),
    safeguardingAccepted: z.literal(true),
  }),
});

export function createPlatformApiRouter(): Router {
  const router = express.Router();

  router.use((req, res, next) => {
    const check = apiLimiter.checkAndConsume(getClientIp(req));
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait before trying again.' });
      return;
    }
    next();
  });

  // Public-safe Digital Volunteer ID lookup
  router.get('/verify/:code', (req: Request, res: Response) => {
    const code = String(req.params.code ?? '').trim().toUpperCase();
    const record = state.volunteerIds.get(code);
    if (!record) {
      res.status(404).json({ error: 'Volunteer ID not found.' });
      return;
    }
    res.json(record);
  });

  router.post('/organizations', (req: Request, res: Response) => {
    const idem = checkIdempotency(req, res);
    if (idem === '__HIT__') return;

    const parsed = orgSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required organization fields accurately.' });
      return;
    }
    if (!isOfficialDomainEmail(parsed.data.officialEmail)) {
      res.status(400).json({ error: 'Please use an official organization domain email address.' });
      return;
    }

    const now = new Date().toISOString();
    const record: OrganizationRecord = {
      id: makeId('ORG'),
      orgCode: makeCode('ORG'),
      name: parsed.data.name,
      type: parsed.data.type as OrganizationRecord['type'],
      registrationNumber: parsed.data.registrationNumber,
      officialEmail: parsed.data.officialEmail,
      domain: parsed.data.officialEmail.split('@')[1]?.toLowerCase() ?? '',
      address: parsed.data.address,
      representativeName: parsed.data.representativeName,
      representativeDesignation: parsed.data.representativeDesignation,
      phone: parsed.data.phone,
      volunteerCapacity: parsed.data.volunteerCapacity,
      preferredActivities: parsed.data.preferredActivities as OrganizationRecord['preferredActivities'],
      preferredDates: parsed.data.preferredDates,
      status: OrganizationStatus.SUBMITTED,
      consent: parsed.data.consent,
      createdAt: now,
      updatedAt: now,
    };

    state.organizations.unshift(record);
    appendAudit({
      actorUid: 'public-submission',
      actorRole: 'orgCoordinator',
      action: 'org_verification',
      entityType: 'organizations',
      entityId: record.id,
      summary: `Organization registered: ${record.name} (${record.type})`,
    });

    const response = { id: record.id, orgCode: record.orgCode, status: record.status };
    saveIdempotency(idem, response);
    res.status(201).json(response);
  });

  router.post('/organizations/status', (req: Request, res: Response) => {
    const schema = z.object({
      orgId: z.string().min(1),
      status: z.enum(['submitted', 'under_verification', 'verified', 'rejected']),
      rejectionReason: z.string().max(500).optional(),
      documentRequestNote: z.string().max(500).optional(),
      actorUid: z.string().min(1).max(128),
      actorRole: z.string().min(1).max(40),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid organization status update.' });
      return;
    }
    const org = state.organizations.find((o) => o.id === parsed.data.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    org.status = parsed.data.status as OrganizationStatus;
    org.rejectionReason = parsed.data.rejectionReason ?? null;
    org.documentRequestNote = parsed.data.documentRequestNote ?? null;
    org.updatedAt = new Date().toISOString();

    appendAudit({
      actorUid: parsed.data.actorUid,
      actorRole: parsed.data.actorRole,
      action: 'org_verification',
      entityType: 'organizations',
      entityId: org.id,
      summary: `Organization status changed to ${org.status}`,
    });

    res.json(org);
  });

  router.post('/volunteers', (req: Request, res: Response) => {
    const idem = checkIdempotency(req, res);
    if (idem === '__HIT__') return;

    const parsed = volunteerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required volunteer fields.' });
      return;
    }

    let orgId: string | null = null;
    if (parsed.data.orgCode?.trim()) {
      const org = state.organizations.find(
        (o) => o.orgCode.toUpperCase() === parsed.data.orgCode!.trim().toUpperCase(),
      );
      if (org) {
        if (org.status !== OrganizationStatus.VERIFIED) {
          res.status(400).json({ error: 'This organization is not yet verified to add volunteers.' });
          return;
        }
        orgId = org.id;
      }
    }

    const now = new Date().toISOString();
    const volunteerCode = makeCode('VID');
    const stage = parsed.data.briefingCompleted
      ? VolunteerVerificationStage.BRIEFING_COMPLETED
      : VolunteerVerificationStage.SUBMITTED;

    const record: VolunteerProfileRecord = {
      id: makeId('VOL'),
      orgId,
      orgCode: parsed.data.orgCode?.trim().toUpperCase() || null,
      fullName: parsed.data.fullName,
      firstName: parsed.data.fullName.split(/\s+/)[0] || parsed.data.fullName,
      email: parsed.data.email,
      city: parsed.data.city,
      languages: parsed.data.languages as VolunteerProfileRecord['languages'],
      skills: parsed.data.skills as VolunteerProfileRecord['skills'],
      availabilityDates: parsed.data.availabilityDates,
      isOver18: true,
      emergencyContactName: parsed.data.emergencyContactName,
      emergencyContactPhone: parsed.data.emergencyContactPhone,
      briefingCompleted: parsed.data.briefingCompleted,
      briefingScore: parsed.data.briefingScore,
      briefingCompletedAt: parsed.data.briefingCompleted ? now : null,
      consent: parsed.data.consent,
      stage,
      backgroundCheckStatus: 'not_configured',
      activeAssignmentCount: 0,
      volunteerCode,
      createdAt: now,
      updatedAt: now,
    };

    state.volunteers.unshift(record);
    appendAudit({
      actorUid: 'public-submission',
      actorRole: 'volunteer',
      action: 'volunteer_verification',
      entityType: 'volunteerProfiles',
      entityId: record.id,
      summary: `Volunteer onboarding submitted (${record.stage})`,
    });

    const response = { id: record.id, volunteerCode: record.volunteerCode, stage: record.stage };
    saveIdempotency(idem, response);
    res.status(201).json(response);
  });

  router.post('/volunteers/stage', (req: Request, res: Response) => {
    const schema = z.object({
      volunteerId: z.string().min(1),
      stage: z.enum(['submitted', 'identity_verified', 'briefing_completed', 'approved', 'rejected']),
      actorUid: z.string().min(1).max(128),
      actorRole: z.string().min(1).max(40),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification stage update.' });
      return;
    }
    const volunteer = state.volunteers.find((v) => v.id === parsed.data.volunteerId);
    if (!volunteer) {
      res.status(404).json({ error: 'Volunteer not found.' });
      return;
    }
    volunteer.stage = parsed.data.stage as VolunteerVerificationStage;
    volunteer.updatedAt = new Date().toISOString();

    let digitalId: VolunteerIdPublic | undefined;
    if (volunteer.stage === VolunteerVerificationStage.APPROVED) {
      const orgName =
        state.organizations.find((o) => o.id === volunteer.orgId)?.name ?? 'Independent Volunteer';
      digitalId = {
        volunteerCode: volunteer.volunteerCode,
        fullName: volunteer.fullName,
        organizationName: orgName,
        status: 'active',
        validUntil: '2027-12-31',
        languages: volunteer.languages.map((l) => l.code),
      };
      state.volunteerIds.set(volunteer.volunteerCode, digitalId);
    }

    appendAudit({
      actorUid: parsed.data.actorUid,
      actorRole: parsed.data.actorRole,
      action: 'volunteer_verification',
      entityType: 'volunteerProfiles',
      entityId: volunteer.id,
      summary: `Volunteer verification stage updated to ${volunteer.stage}`,
    });

    res.json({ volunteer, digitalId });
  });

  router.post('/assistance-requests', (req: Request, res: Response) => {
    const idem = checkIdempotency(req, res);
    if (idem === '__HIT__') return;

    const parsed = assistanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required assistance request fields.' });
      return;
    }

    const now = new Date().toISOString();
    const record: AssistanceRequestExtended = {
      id: makeId('REQ'),
      referenceId: makeCode('AST'),
      visitorFirstName: parsed.data.visitorFirstName,
      visitorEmail: parsed.data.visitorEmail,
      helpType: parsed.data.helpType as AssistanceRequestExtended['helpType'],
      preferredLanguages: parsed.data.preferredLanguages as AssistanceRequestExtended['preferredLanguages'],
      date: parsed.data.date,
      timeWindow: parsed.data.timeWindow,
      location: parsed.data.location,
      groupSize: parsed.data.groupSize,
      accessibilityNeeds: parsed.data.accessibilityNeeds || null,
      travelDetails: parsed.data.travelDetails || null,
      consent: parsed.data.consent,
      status: MatchingRequestStatus.REQUESTED,
      idempotencyKey: idem,
      createdAt: now,
      updatedAt: now,
    };

    state.requests.unshift(record);
    const response = { id: record.id, referenceId: record.referenceId, status: record.status };
    saveIdempotency(idem, response);
    res.status(201).json(response);
  });

  router.post('/matching/suggest', (req: Request, res: Response) => {
    const schema = z.object({ requestId: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid requestId is required.' });
      return;
    }
    const request = state.requests.find((r) => r.id === parsed.data.requestId);
    if (!request) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    const suggestions = rankVolunteerMatches(request, state.volunteers, 5);
    res.json({ suggestions });
  });

  router.post('/assignments/confirm', (req: Request, res: Response) => {
    const schema = z.object({
      requestId: z.string().min(1),
      volunteerId: z.string().min(1),
      matchScore: z.number().min(0).max(100),
      actorUid: z.string().min(1).max(128),
      actorRole: z.string().min(1).max(40),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid assignment payload.' });
      return;
    }
    const request = state.requests.find((r) => r.id === parsed.data.requestId);
    const volunteer = state.volunteers.find((v) => v.id === parsed.data.volunteerId);
    if (!request || !volunteer) {
      res.status(404).json({ error: 'Request or volunteer not found.' });
      return;
    }
    if (volunteer.stage !== VolunteerVerificationStage.APPROVED) {
      res.status(400).json({ error: 'Only Approved volunteers can be assigned.' });
      return;
    }

    const now = new Date().toISOString();
    const assignment: AssignmentRecord = {
      id: makeId('ASN'),
      requestId: request.id,
      referenceId: request.referenceId,
      volunteerId: volunteer.id,
      volunteerCode: volunteer.volunteerCode,
      volunteerFirstName: volunteer.firstName,
      orgId: volunteer.orgId ?? null,
      visitorFirstName: request.visitorFirstName,
      preferredLanguages: request.preferredLanguages,
      helpType: request.helpType,
      location: request.location,
      date: request.date,
      timeWindow: request.timeWindow,
      status: 'assigned',
      matchScore: parsed.data.matchScore,
      approvedBy: parsed.data.actorUid,
      createdAt: now,
      updatedAt: now,
    };

    state.assignments.unshift(assignment);
    volunteer.activeAssignmentCount += 1;
    request.status = MatchingRequestStatus.ASSIGNED;
    request.assignedVolunteerId = volunteer.id;
    request.assignedVolunteerCode = volunteer.volunteerCode;
    request.assignedVolunteerFirstName = volunteer.firstName;
    request.assignedVolunteerLanguages = volunteer.languages.map((l) => l.code);
    request.updatedAt = now;

    appendAudit({
      actorUid: parsed.data.actorUid,
      actorRole: parsed.data.actorRole,
      action: 'assignment_confirmed',
      entityType: 'assignments',
      entityId: assignment.id,
      summary: `Confirmed assignment ${request.referenceId} -> ${volunteer.volunteerCode}`,
    });

    res.status(201).json(assignment);
  });

  router.post('/shifts', (req: Request, res: Response) => {
    const schema = z.object({
      orgId: z.string().min(1),
      volunteerId: z.string().min(1),
      volunteerName: z.string().min(2).max(200),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      location: z.string().min(3).max(200),
      activityType: z.string().min(2).max(60),
      actorUid: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid shift details.' });
      return;
    }
    const shift: ShiftRecord = {
      id: makeId('SHF'),
      orgId: parsed.data.orgId,
      volunteerId: parsed.data.volunteerId,
      volunteerName: parsed.data.volunteerName,
      date: parsed.data.date,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      location: parsed.data.location,
      activityType: parsed.data.activityType as ShiftRecord['activityType'],
      status: 'scheduled',
      createdAt: new Date().toISOString(),
    };
    state.shifts.unshift(shift);
    res.status(201).json(shift);
  });

  router.post('/shifts/status', (req: Request, res: Response) => {
    const schema = z.object({
      shiftId: z.string().min(1),
      action: z.enum(['check_in', 'check_out']),
      notes: z.string().max(500).optional(),
      actorUid: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid shift status update.' });
      return;
    }
    const shift = state.shifts.find((s) => s.id === parsed.data.shiftId);
    if (!shift) {
      res.status(404).json({ error: 'Shift not found.' });
      return;
    }
    const now = new Date().toISOString();
    if (parsed.data.action === 'check_in') {
      shift.status = 'checked_in';
      shift.checkInAt = now;
    } else {
      shift.status = 'checked_out';
      shift.checkOutAt = now;
    }
    if (parsed.data.notes) shift.notes = parsed.data.notes;
    res.json(shift);
  });

  router.get('/messages', (req: Request, res: Response) => {
    const assignmentId = String(req.query.assignmentId ?? '').trim();
    if (!assignmentId) {
      res.json({ messages: [] });
      return;
    }
    const messages = state.messages
      .filter((m) => m.assignmentId === assignmentId)
      .slice(-100);
    res.json({ messages });
  });

  router.post('/messages', (req: Request, res: Response) => {
    const schema = z.object({
      assignmentId: z.string().min(1).max(120),
      senderRole: z.enum(['visitor', 'volunteer', 'coordinator', 'admin']),
      senderLabel: z.string().min(1).max(80),
      body: z.string().trim().min(1).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Message cannot be empty or exceed 1000 characters.' });
      return;
    }
    const flaggedReasons = detectMessageModerationFlags(parsed.data.body);
    const msg: ThreadMessage = {
      id: makeId('MSG'),
      assignmentId: parsed.data.assignmentId,
      senderRole: parsed.data.senderRole,
      senderLabel: parsed.data.senderLabel,
      body: parsed.data.body,
      flaggedReasons,
      reported: false,
      createdAt: new Date().toISOString(),
    };
    state.messages.push(msg);
    res.status(201).json(msg);
  });

  router.post('/messages/report', (req: Request, res: Response) => {
    const schema = z.object({ messageId: z.string().min(1), reason: z.string().min(3).max(300) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a brief reason for reporting.' });
      return;
    }
    const msg = state.messages.find((m) => m.id === parsed.data.messageId);
    if (!msg) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    msg.reported = true;
    msg.reportReason = parsed.data.reason;
    res.json({ reported: true });
  });

  router.post('/incidents', (req: Request, res: Response) => {
    const schema = z.object({
      assignmentId: z.string().max(120).optional(),
      volunteerCode: z.string().max(40).optional(),
      reportedByRole: z.enum(['visitor', 'volunteer', 'orgCoordinator', 'moderator', 'admin']),
      severity: z.enum(['low', 'medium', 'high', 'critical']),
      category: z.enum(['safeguarding', 'conduct', 'money_request', 'safety', 'other']),
      description: z.string().trim().min(10).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide details for the confidential report.' });
      return;
    }
    const incident: IncidentReport = {
      id: makeId('INC'),
      assignmentId: parsed.data.assignmentId ?? null,
      volunteerCode: parsed.data.volunteerCode ?? null,
      reportedByRole: parsed.data.reportedByRole,
      severity: parsed.data.severity,
      category: parsed.data.category,
      description: parsed.data.description,
      status: 'open',
      confidential: true,
      createdAt: new Date().toISOString(),
    };
    state.incidents.unshift(incident);
    appendAudit({
      actorUid: 'reporter',
      actorRole: parsed.data.reportedByRole,
      action: 'incident_access',
      entityType: 'incidents',
      entityId: incident.id,
      summary: `Confidential incident submitted (${incident.category}, ${incident.severity})`,
    });
    res.status(201).json({ id: incident.id, status: incident.status });
  });

  router.post('/feedback', (req: Request, res: Response) => {
    const schema = z.object({
      assignmentId: z.string().min(1).max(120),
      submittedByRole: z.enum(['visitor', 'volunteer']),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a rating from 1 to 5.' });
      return;
    }
    const entry: FeedbackRecord = {
      id: makeId('FBK'),
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    state.feedback.unshift(entry);
    res.status(201).json(entry);
  });

  router.post('/announcements', (req: Request, res: Response) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(160),
      body: z.string().trim().min(5).max(2000),
      audience: z.enum(['all', 'organizations', 'volunteers']),
      actorUid: z.string().min(1),
      actorRole: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    const announcement: PlatformAnnouncement = {
      id: makeId('ANN'),
      title: parsed.data.title,
      body: parsed.data.body,
      audience: parsed.data.audience,
      createdBy: parsed.data.actorUid,
      createdAt: new Date().toISOString(),
    };
    state.announcements.unshift(announcement);
    appendAudit({
      actorUid: parsed.data.actorUid,
      actorRole: parsed.data.actorRole,
      action: 'announcement_broadcast',
      entityType: 'announcements',
      entityId: announcement.id,
      summary: `Broadcast announcement to ${announcement.audience}`,
    });
    res.status(201).json(announcement);
  });

  router.post('/audit', (req: Request, res: Response) => {
    const schema = z.object({
      actorUid: z.string().min(1).max(128),
      actorRole: z.string().min(1).max(40),
      action: z.enum([
        'staff_login',
        'role_change',
        'org_verification',
        'volunteer_verification',
        'assignment_confirmed',
        'report_export',
        'data_deletion',
        'incident_access',
        'announcement_broadcast',
      ]),
      entityType: z.string().min(1).max(80),
      entityId: z.string().min(1).max(128),
      summary: z.string().min(1).max(400),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid audit payload.' });
      return;
    }
    const entry = appendAudit(parsed.data);
    res.status(201).json(entry);
  });

  router.get('/operations-snapshot', (_req: Request, res: Response) => {
    res.json({
      mode: 'pilot_server_store',
      organizations: state.organizations,
      volunteers: state.volunteers,
      requests: state.requests,
      assignments: state.assignments,
      incidents: state.incidents,
      shifts: state.shifts,
      feedback: state.feedback,
      announcements: state.announcements,
      auditLog: state.auditLog,
    });
  });

  return router;
}
