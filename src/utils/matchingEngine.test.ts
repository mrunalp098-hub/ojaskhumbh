import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRIEFING_QUIZ_QUESTIONS,
  computeLanguageCoverageGaps,
  detectMessageModerationFlags,
  gradeBriefingQuiz,
  isOfficialDomainEmail,
  parseVolunteerCsv,
  rankVolunteerMatches,
  sanitizeCsvCell,
  validateStrongPassword,
} from '../lib/matchingEngine.ts';
import {
  HelpType,
  LanguageProficiency,
  MatchingRequestStatus,
  VolunteerVerificationStage,
  type VolunteerProfileRecord,
} from '../types/platform.ts';

function makeVolunteer(overrides: Partial<VolunteerProfileRecord> = {}): VolunteerProfileRecord {
  return {
    id: 'vol-1',
    volunteerCode: 'OJAS-VOL-101',
    fullName: 'Asha Deshmukh',
    firstName: 'Asha',
    email: 'asha@college.edu.in',
    city: 'Nashik',
    orgId: 'org-1',
    languages: [{ code: 'en', proficiency: LanguageProficiency.FLUENT }],
    skills: [HelpType.GENERAL],
    availabilityDates: ['2027-08-15'],
    isOver18: true,
    emergencyContactName: 'Guardian',
    emergencyContactPhone: '+91 0000000000',
    briefingCompleted: true,
    briefingScore: 100,
    consent: {
      policyVersion: '2027.1',
      acceptedAt: '2027-01-01T00:00:00.000Z',
      safeguardingAccepted: true,
      isOver18: true,
    },
    backgroundCheckStatus: 'not_configured',
    stage: VolunteerVerificationStage.APPROVED,
    activeAssignmentCount: 0,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('rankVolunteerMatches excludes unapproved and under-18 volunteers', () => {
  const results = rankVolunteerMatches(
    {
      preferredLanguages: ['fr'],
      helpType: HelpType.TRANSLATION,
      date: '2027-08-15',
      location: 'Ramkund',
    },
    [
      makeVolunteer({ id: 'unapproved', stage: VolunteerVerificationStage.SUBMITTED }),
      makeVolunteer({ id: 'minor', isOver18: false as unknown as true }),
      makeVolunteer({
        id: 'approved-fr',
        volunteerCode: 'OJAS-VOL-202',
        firstName: 'Rohan',
        languages: [{ code: 'fr', proficiency: LanguageProficiency.FLUENT }],
        skills: [HelpType.TRANSLATION],
        city: 'Ramkund',
      }),
    ],
  );
  assert.equal(results.length, 1);
  assert.equal(results[0].volunteerId, 'approved-fr');
  assert.ok(results[0].score >= 85);
});

test('rankVolunteerMatches penalizes high workload and prefers open volunteers', () => {
  const results = rankVolunteerMatches(
    {
      preferredLanguages: ['en'],
      helpType: HelpType.GENERAL,
      date: '2027-08-15',
      location: 'Nashik',
    },
    [
      makeVolunteer({ id: 'busy', activeAssignmentCount: 5 }),
      makeVolunteer({ id: 'free', activeAssignmentCount: 0 }),
    ],
  );
  assert.equal(results[0].volunteerId, 'free');
  assert.ok(results[0].score > results[1].score);
});

test('computeLanguageCoverageGaps reports demand shortages and skips completed requests', () => {
  const gaps = computeLanguageCoverageGaps(
    [
      { preferredLanguages: ['fr', 'de'], status: MatchingRequestStatus.REQUESTED },
      { preferredLanguages: ['fr'], status: MatchingRequestStatus.MATCHING },
      { preferredLanguages: ['es'], status: MatchingRequestStatus.COMPLETED },
    ],
    [makeVolunteer({ languages: [{ code: 'de', proficiency: LanguageProficiency.CONVERSATIONAL }] })],
  );
  const fr = gaps.find((g) => g.language === 'fr');
  const de = gaps.find((g) => g.language === 'de');
  const es = gaps.find((g) => g.language === 'es');
  assert.equal(fr?.gap, 2);
  assert.equal(de?.gap, 0);
  assert.equal(es, undefined);
});

test('detectMessageModerationFlags catches phone, email, money, and private locations', () => {
  const flags = detectMessageModerationFlags(
    'Call me at +91 9876543210 or mail test@example.com, send cash and meet privately in hotel room',
  );
  assert.ok(flags.includes('possible_phone_number'));
  assert.ok(flags.includes('possible_email_address'));
  assert.ok(flags.includes('possible_money_or_gift_request'));
  assert.ok(flags.includes('safeguarding_location_alert'));
  assert.deepEqual(detectMessageModerationFlags('See you at Ramkund public help desk at 10am.'), []);
});

test('parseVolunteerCsv validates rows and handles headers', () => {
  const csv = [
    'fullName,email,city,languages,skills',
    'Ananya Joshi,ananya@university.edu.in,Nashik,en;fr,translation',
    'X,bad-email,Nashik,en,general_guidance',
  ].join('\n');
  const parsed = parseVolunteerCsv(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].valid, true);
  assert.equal(parsed[1].valid, false);
});

test('gradeBriefingQuiz requires all answers correct to pass', () => {
  const allCorrect: Record<string, number> = {};
  for (const q of BRIEFING_QUIZ_QUESTIONS) allCorrect[q.id] = q.correctIndex;
  assert.deepEqual(gradeBriefingQuiz(allCorrect), { passed: true, score: 100, total: 3 });

  const oneWrong = { ...allCorrect, q1: 1 };
  assert.equal(gradeBriefingQuiz(oneWrong).passed, false);
});

test('validateStrongPassword enforces 12+ chars with mixed classes', () => {
  assert.equal(validateStrongPassword('short1A!').valid, false);
  assert.equal(validateStrongPassword('alllowercase1234!').valid, false);
  assert.equal(validateStrongPassword('StrongPass!2027').valid, true);
});

test('sanitizeCsvCell prevents formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
  assert.equal(sanitizeCsvCell('Ramkund Ghat'), '"Ramkund Ghat"');
});

test('isOfficialDomainEmail rejects free consumer email providers', () => {
  assert.equal(isOfficialDomainEmail('coord@gmail.com'), false);
  assert.equal(isOfficialDomainEmail('coord@outlook.com'), false);
  assert.equal(isOfficialDomainEmail('nss@unipune.ac.in'), true);
});
