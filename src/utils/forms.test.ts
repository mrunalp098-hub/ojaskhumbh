import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assistanceRequestSchema,
  collegeGroupSchema,
  collegeIndividualSchema,
  corporateVolunteerSchema,
  individualVolunteerSchema,
  partnershipInquirySchema,
  trackApplicationSchema,
  visitorOnboardingSchema,
} from '../lib/formSchemas';
import { filterCountries, getCountryOptions } from '../lib/countries';
import { buildSampleItinerary } from '../lib/itinerary';
import { AssistanceType } from '../types/database';

test('individualVolunteerSchema enforces 18+ age, valid phone/email, and consent', () => {
  const base = {
    fullName: 'Aarav Kulkarni',
    age: 22,
    email: 'aarav@example.org',
    phone: '+91 98230 12345',
    city: 'Nashik',
    skills: ['communication'],
    languages: ['en'],
    interests: ['internationalVisitorAssistance'],
    availability: 'Weekends',
    emergencyContactName: 'Meera Kulkarni',
    emergencyContactPhone: '+91 98230 54321',
    consent: true,
    website: '',
  };

  assert.equal(individualVolunteerSchema.safeParse(base).success, true);

  const minor = individualVolunteerSchema.safeParse({ ...base, age: 17 });
  assert.equal(minor.success, false);
  assert.equal(minor.error?.issues[0]?.message, 'forms.validation.ageMinimum');

  const noConsent = individualVolunteerSchema.safeParse({ ...base, consent: false });
  assert.equal(noConsent.success, false);
  assert.equal(noConsent.error?.issues[0]?.message, 'forms.validation.consentRequired');

  const badEmail = individualVolunteerSchema.safeParse({ ...base, email: 'invalid-email' });
  assert.equal(badEmail.success, false);

  const badPhone = individualVolunteerSchema.safeParse({ ...base, phone: '123' });
  assert.equal(badPhone.success, false);

  const honeypotHit = individualVolunteerSchema.safeParse({ ...base, website: 'http://spam.invalid' });
  assert.equal(honeypotHit.success, false);
});

test('collegeIndividualSchema and collegeGroupSchema validate required fields and participant limits', () => {
  assert.equal(
    collegeIndividualSchema.safeParse({
      fullName: 'Priya Joshi',
      email: 'priya@college.edu',
      phone: '+919823012345',
      college: 'KTHM College',
      department: 'History',
      academicYear: 'Third Year',
      studentId: '',
      skills: [],
      languages: ['en', 'fr'],
      interests: ['touristGuidanceHospitality'],
      preferredDates: '',
      availability: '',
      consent: true,
      website: '',
    }).success,
    true,
  );

  const emptyGroup = collegeGroupSchema.safeParse({
    organizationName: 'Sample Institute',
    representativeName: 'Dr. Deshmukh',
    designation: 'Coordinator',
    email: 'coord@college.edu',
    phone: '+91 98230 11111',
    participants: [],
    consent: true,
    website: '',
  });
  assert.equal(emptyGroup.success, false);

  const tooManyParticipants = Array.from({ length: 101 }, (_, idx) => ({
    fullName: `Student ${idx}`,
    email: `student${idx}@college.edu`,
    phone: '+91 98230 11111',
    department: '',
    year: '',
  }));
  assert.equal(
    collegeGroupSchema.safeParse({
      organizationName: 'Sample Institute',
      representativeName: 'Dr. Deshmukh',
      designation: 'Coordinator',
      email: 'coord@college.edu',
      phone: '+91 98230 11111',
      participants: tooManyParticipants,
      consent: true,
      website: '',
    }).success,
    false,
  );
});

test('corporateVolunteerSchema validates participantCount bounds and interests', () => {
  assert.equal(
    corporateVolunteerSchema.safeParse({
      companyName: 'Civic Works',
      organizationType: 'corporation',
      representativeName: 'Rohan Patil',
      designation: 'Community Lead',
      email: 'rohan@civic.org',
      phone: '+91 98230 22222',
      participantCount: 25,
      preferredActivities: ['environmentalAwarenessCleanliness'],
      csrInterest: '',
      preferredDates: '',
      message: '',
      employees: [],
      consent: true,
      website: '',
    }).success,
    true,
  );

  assert.equal(
    corporateVolunteerSchema.safeParse({
      companyName: 'Civic Works',
      organizationType: 'corporation',
      representativeName: 'Rohan Patil',
      designation: 'Community Lead',
      email: 'rohan@civic.org',
      phone: '+91 98230 22222',
      participantCount: 0,
      preferredActivities: [],
      employees: [],
      consent: true,
      website: '',
    }).success,
    false,
  );
});

test('visitorOnboardingSchema enforces 1..50 visitors and departure >= arrival', () => {
  const base = {
    preferredLanguage: 'fr' as const,
    country: 'FR',
    fullName: 'Claire Moreau',
    email: 'claire@example.fr',
    arrivalLocation: 'mumbaiAirport',
    arrivalDate: '2027-07-15',
    departureDate: '2027-07-18',
    numberOfVisitors: 4,
    interests: ['ghats', 'temples'],
    accommodationPreference: 'hotel',
    notes: '',
    consent: true,
    website: '',
  };

  assert.equal(visitorOnboardingSchema.safeParse(base).success, true);
  assert.equal(visitorOnboardingSchema.safeParse({ ...base, numberOfVisitors: 51 }).success, false);
  assert.equal(
    visitorOnboardingSchema.safeParse({
      ...base,
      arrivalDate: '2027-07-20',
      departureDate: '2027-07-18',
    }).success,
    false,
  );
});

test('partnershipInquirySchema, trackApplicationSchema, and assistanceRequestSchema validate properly', () => {
  assert.equal(
    partnershipInquirySchema.safeParse({
      organizationName: 'Heritage Trust',
      organizationType: 'ngo',
      contactPerson: 'Ananya Rao',
      designation: 'Director',
      email: 'ananya@trust.org',
      phone: '+91 98230 33333',
      partnershipCategory: 'community-csr-partners',
      proposedContribution: 'Cultural volunteers',
      message: 'We would like to discuss collaboration.',
      consent: true,
      website: '',
    }).success,
    true,
  );

  assert.equal(
    trackApplicationSchema.safeParse({
      referenceId: 'VOL-2027-ABC123',
      email: 'test@example.org',
    }).success,
    true,
  );
  assert.equal(trackApplicationSchema.safeParse({ referenceId: '', email: 'bad' }).success, false);

  assert.equal(
    assistanceRequestSchema.safeParse({
      type: AssistanceType.LOST_FOUND,
      name: 'Visitor Name',
      phone: '+91 98230 44444',
      email: 'visitor@example.org',
      message: 'Misplaced a blue backpack near the information counter.',
      consent: true,
      website: '',
    }).success,
    true,
  );
});

test('country helper returns localized options and supports diacritic-insensitive search', () => {
  const english = getCountryOptions('en');
  assert.ok(english.length >= 70);
  assert.ok(filterCountries('india', english).some((c) => c.code === 'IN'));
  assert.ok(filterCountries('DE', english).some((c) => c.code === 'DE'));
  assert.equal(filterCountries('zzzz-no-country', english).length, 0);

  const french = getCountryOptions('fr');
  assert.ok(filterCountries('allemagne', french).some((c) => c.code === 'DE'));
});

test('buildSampleItinerary generates deterministic demonstration slots bounded to 7 days', () => {
  const threeDays = buildSampleItinerary({
    arrivalDate: '2027-07-15',
    departureDate: '2027-07-17',
    interests: ['temples', 'culture'],
  });
  assert.equal(threeDays.length, 3);
  assert.equal(threeDays[0].titleKey, 'onboarding.itinerary.slots.arrival.title');
  assert.equal(threeDays[2].titleKey, 'onboarding.itinerary.slots.departure.title');

  const tenDays = buildSampleItinerary({
    arrivalDate: '2027-07-15',
    departureDate: '2027-07-24',
    interests: ['akhadas', 'nature'],
  });
  assert.equal(tenDays.length, 7);

  assert.deepEqual(
    buildSampleItinerary({
      arrivalDate: '2027-07-20',
      departureDate: '2027-07-15',
      interests: ['ghats'],
    }),
    [],
  );
});

test('English volunteer copy does not promise certificates, stipends, or financial benefits', () => {
  const en = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'src/locales/en/translation.json'), 'utf-8'),
  ) as Record<string, unknown>;
  const note = String(
    ((en.volunteerRegister as Record<string, unknown>)?.noteNoBenefits) ?? '',
  ).toLowerCase();
  assert.ok(note.includes('does not promise certificates, stipends'));

  const volunteerPageStr = JSON.stringify(en.volunteerPage).toLowerCase();
  assert.ok(!volunteerPageStr.includes('stipend'));
  assert.ok(!volunteerPageStr.includes('certificate'));
  assert.ok(!volunteerPageStr.includes('paid'));
});
