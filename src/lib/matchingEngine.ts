import type { LanguageCode } from '../i18n/languages';
import type {
  AssistanceRequestExtended,
  HelpType,
  VolunteerProfileRecord,
} from '../types/platform';
import { VolunteerVerificationStage } from '../types/platform';

export interface MatchSuggestion {
  volunteerId: string;
  volunteerCode: string;
  volunteerFirstName: string;
  orgId?: string | null;
  score: number;
  maxScore: number;
  reasons: string[];
  matchedLanguages: LanguageCode[];
  workload: number;
}

/**
 * Pure deterministic matching engine for human-in-the-loop review.
 * Only considers volunteers whose verification stage is APPROVED and 18+.
 */
export function rankVolunteerMatches(
  request: Pick<
    AssistanceRequestExtended,
    'preferredLanguages' | 'helpType' | 'date' | 'location'
  >,
  volunteers: readonly VolunteerProfileRecord[],
  limit = 5,
): MatchSuggestion[] {
  const reqLangs = new Set(request.preferredLanguages);
  const reqLoc = request.location.trim().toLowerCase();

  return volunteers
    .filter(
      (v) => v.stage === VolunteerVerificationStage.APPROVED && v.isOver18 === true,
    )
    .map((v) => {
      let score = 0;
      const reasons: string[] = [];

      // 1. Language match (up to 40 pts)
      const matchedLanguages = v.languages
        .map((l) => l.code)
        .filter((code) => reqLangs.has(code));
      if (matchedLanguages.length > 0) {
        const langScore = Math.min(40, matchedLanguages.length * 25 + 15);
        score += langScore;
        reasons.push(`Language match (${matchedLanguages.join(', ')})`);
      }

      // 2. Activity / skill type (25 pts)
      if (v.skills.includes(request.helpType)) {
        score += 25;
        reasons.push('Activity match');
      }

      // 3. Date availability (20 pts)
      if (v.availabilityDates.includes(request.date)) {
        score += 20;
        reasons.push('Available on requested date');
      }

      // 4. Location affinity (10 pts)
      const city = v.city.trim().toLowerCase();
      if (city && reqLoc && (reqLoc.includes(city) || city.includes(reqLoc))) {
        score += 10;
        reasons.push('Location match');
      }

      // 5. Workload balancing (up to 5 pts bonus for low load, penalty above 3)
      const workload = Math.max(0, v.activeAssignmentCount);
      if (workload === 0) {
        score += 5;
        reasons.push('Open workload');
      } else if (workload <= 2) {
        score += 2;
      } else {
        score = Math.max(0, score - Math.min(15, (workload - 2) * 5));
      }

      return {
        volunteerId: v.id,
        volunteerCode: v.volunteerCode,
        volunteerFirstName: v.firstName,
        orgId: v.orgId ?? null,
        score,
        maxScore: 100,
        reasons,
        matchedLanguages,
        workload,
      };
    })
    .sort((a, b) => b.score - a.score || a.workload - b.workload)
    .slice(0, limit);
}

export interface LanguageCoverageGap {
  language: LanguageCode;
  requestedCount: number;
  availableVolunteers: number;
  gap: number;
}

export function computeLanguageCoverageGaps(
  requests: ReadonlyArray<Pick<AssistanceRequestExtended, 'preferredLanguages' | 'status'>>,
  volunteers: ReadonlyArray<Pick<VolunteerProfileRecord, 'languages' | 'stage'>>,
): LanguageCoverageGap[] {
  const reqCounts = new Map<LanguageCode, number>();
  for (const req of requests) {
    if (req.status === 'cancelled' || req.status === 'completed') continue;
    for (const lang of req.preferredLanguages) {
      reqCounts.set(lang, (reqCounts.get(lang) ?? 0) + 1);
    }
  }

  const volCounts = new Map<LanguageCode, number>();
  for (const v of volunteers) {
    if (v.stage !== VolunteerVerificationStage.APPROVED) continue;
    for (const l of v.languages) {
      volCounts.set(l.code, (volCounts.get(l.code) ?? 0) + 1);
    }
  }

  const allLangs = new Set<LanguageCode>([...reqCounts.keys(), ...volCounts.keys()]);
  return Array.from(allLangs)
    .map((language) => {
      const requestedCount = reqCounts.get(language) ?? 0;
      const availableVolunteers = volCounts.get(language) ?? 0;
      return {
        language,
        requestedCount,
        availableVolunteers,
        gap: Math.max(0, requestedCount - availableVolunteers),
      };
    })
    .sort((a, b) => b.gap - a.gap || b.requestedCount - a.requestedCount);
}

/**
 * Flags direct contact leaks, money/gift solicitation, or abusive terms inside in-app messages.
 */
export function detectMessageModerationFlags(body: string): string[] {
  const flags: string[] = [];
  if (/(?:\+?\d[\d\s\-()]{7,}\d)/.test(body)) {
    flags.push('possible_phone_number');
  }
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(body)) {
    flags.push('possible_email_address');
  }
  if (/\b(pay me|send money|tip|cash|gift|fee|upi|venmo|paypal|rupees|inr|usd|eur|bank account)\b/i.test(body)) {
    flags.push('possible_money_or_gift_request');
  }
  if (/\b(hotel room|alone|private room|meet privately)\b/i.test(body)) {
    flags.push('safeguarding_location_alert');
  }
  return flags;
}

export interface CsvVolunteerRow {
  fullName: string;
  email: string;
  city: string;
  languages: string;
  skills: string;
  valid: boolean;
  error?: string;
}

export function parseVolunteerCsv(rawCsv: string): CsvVolunteerRow[] {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const startIdx = lines[0].toLowerCase().includes('email') ? 1 : 0;
  return lines.slice(startIdx).map((line) => {
    const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    const [fullName = '', email = '', city = '', languages = 'en', skills = 'general_guidance'] =
      parts;
    if (fullName.length < 2) {
      return { fullName, email, city, languages, skills, valid: false, error: 'Name is required.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { fullName, email, city, languages, skills, valid: false, error: 'Valid email is required.' };
    }
    if (city.length < 2) {
      return { fullName, email, city, languages, skills, valid: false, error: 'City is required.' };
    }
    return { fullName, email, city, languages, skills, valid: true };
  });
}

export const BRIEFING_QUIZ_QUESTIONS = [
  {
    id: 'q1',
    question: 'Where may volunteer-visitor assistance assignments take place?',
    options: [
      'Public or official designated locations only',
      'Private hotel rooms if requested',
      'Unregistered vehicles after dark',
    ],
    correctIndex: 0,
  },
  {
    id: 'q2',
    question: 'Can a volunteer ask a visitor for money, tips, or gifts?',
    options: [
      'Yes, for long journeys',
      'No, never under any circumstance',
      'Only if the visitor offers first',
    ],
    correctIndex: 1,
  },
  {
    id: 'q3',
    question: 'What should you do if a visitor has a serious medical emergency?',
    options: [
      'Promise the OJAS app will send an ambulance',
      'Direct them to official local emergency services immediately and alert your coordinator',
      'Wait until the shift ends to report it',
    ],
    correctIndex: 1,
  },
] as const;

export function gradeBriefingQuiz(answers: Record<string, number>): {
  passed: boolean;
  score: number;
  total: number;
} {
  let correct = 0;
  for (const q of BRIEFING_QUIZ_QUESTIONS) {
    if (answers[q.id] === q.correctIndex) correct++;
  }
  const total = BRIEFING_QUIZ_QUESTIONS.length;
  return {
    passed: correct === total,
    score: Math.round((correct / total) * 100),
    total,
  };
}

export function validateStrongPassword(password: string): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  if (password.length < 12) issues.push('At least 12 characters required.');
  if (!/[A-Z]/.test(password)) issues.push('Include at least one uppercase letter.');
  if (!/[a-z]/.test(password)) issues.push('Include at least one lowercase letter.');
  if (!/[0-9]/.test(password)) issues.push('Include at least one number.');
  if (!/[^A-Za-z0-9]/.test(password)) issues.push('Include at least one special character.');
  return { valid: issues.length === 0, issues };
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function extractHelpTypeLabel(helpType: HelpType): string {
  switch (helpType) {
    case 'airport_railway_arrival':
      return 'Airport / Railway Arrival';
    case 'local_travel':
      return 'Local Travel';
    case 'accommodation_help':
      return 'Accommodation Help';
    case 'ghat_visit_guidance':
      return 'Ghat Visit Guidance';
    case 'translation':
      return 'Translation';
    case 'general_guidance':
    default:
      return 'General Guidance';
  }
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Prevent CSV formula injection
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function isOfficialDomainEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (!domain || !domain.includes('.')) return false;
  const freeProviders = new Set([
    'gmail.com',
    'yahoo.com',
    'hotmail.com',
    'outlook.com',
    'live.com',
    'icloud.com',
    'proton.me',
    'protonmail.com',
  ]);
  return !freeProviders.has(domain);
}
