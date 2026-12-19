import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  VALIDATION_PATTERNS,
  buildTranslationDocId,
  computeTrackingHash,
  generateReferenceId,
  isValidDateRange,
  isValidEmail,
  isValidHttpsUrl,
  isValidPhone,
  validateSponsorLogoFile,
  validateVisitorRegistrationInput,
  validateVolunteerApplicationInput,
} from '../lib/validation';
import { SEED_DESTINATIONS, SEED_SPONSOR_CATEGORIES } from '../lib/seedData';
import { COLLECTIONS } from '../types/database';

test('generateReferenceId creates unguessable IDs matching required prefixes', () => {
  const seen = new Set<string>();
  const prefixes = [
    ['VOL', VALIDATION_PATTERNS.REF_VOL],
    ['GRP', VALIDATION_PATTERNS.REF_GRP],
    ['PRT', VALIDATION_PATTERNS.REF_PRT],
    ['REG', VALIDATION_PATTERNS.REF_REG],
    ['ASK', VALIDATION_PATTERNS.REF_ASK],
  ] as const;

  for (const [prefix, regex] of prefixes) {
    for (let i = 0; i < 20; i++) {
      const ref = generateReferenceId(prefix);
      assert.match(ref, regex, `Invalid ${prefix} ref: ${ref}`);
      assert.ok(!seen.has(ref), `Duplicate reference ID generated: ${ref}`);
      seen.add(ref);
    }
  }
});

test('computeTrackingHash is deterministic, case-insensitive, and returns 64-char hex', async () => {
  const h1 = await computeTrackingHash('vol-2027-ab12cd', 'User@Example.COM');
  const h2 = await computeTrackingHash(' VOL-2027-AB12CD ', 'user@example.com');
  const h3 = await computeTrackingHash('VOL-2027-AB12CE', 'user@example.com');
  assert.match(h1, /^[a-f0-9]{64}$/);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('validation helpers block malformed emails, phones, dates, XSS URLs, and bad payloads', () => {
  assert.equal(isValidEmail('visitor@example.org'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidPhone('+91 98765 43210'), true);
  assert.equal(isValidPhone('123'), false);
  assert.equal(isValidDateRange('2027-07-10', '2027-07-15'), true);
  assert.equal(isValidDateRange('2027-07-10', '2027-07-01'), false);
  assert.equal(isValidHttpsUrl('https://ojas360.example/logo.png'), true);
  assert.equal(isValidHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpsUrl('data:text/html,<script>alert(1)</script>'), false);

  assert.equal(
    validateVolunteerApplicationInput({
      fullName: 'Test Visitor',
      email: 'visitor@example.org',
      phone: '+91 98765 43210',
      consent: false,
    }).valid,
    false,
  );
  assert.equal(
    validateVolunteerApplicationInput({
      fullName: 'Test Visitor',
      email: 'visitor@example.org',
      phone: '+91 98765 43210',
      consent: true,
    }).valid,
    true,
  );

  assert.equal(
    validateVisitorRegistrationInput({
      arrivalLocation: 'Nashik Road',
      arrivalDate: '2027-07-10',
      departureDate: '2027-07-12',
      numberOfVisitors: 51,
    }).valid,
    false,
  );
  assert.equal(
    validateVisitorRegistrationInput({
      arrivalLocation: 'Nashik Road',
      arrivalDate: '2027-07-12',
      departureDate: '2027-07-10',
      numberOfVisitors: 2,
    }).valid,
    false,
  );

  assert.equal(validateSponsorLogoFile({ type: 'image/png', size: 1024 }), true);
  assert.equal(validateSponsorLogoFile({ type: 'application/pdf', size: 1024 }), false);
  assert.equal(validateSponsorLogoFile({ type: 'image/png', size: 3 * 1024 * 1024 }), false);
  assert.equal(buildTranslationDocId('en', 'hero', 'title'), 'en__hero__title');
});

test('seed data contains exactly 6 sponsor categories and 5 English-only destinations with null coordinates', () => {
  assert.equal(SEED_SPONSOR_CATEGORIES.length, 6);
  assert.deepEqual(
    SEED_SPONSOR_CATEGORIES.map((c) => c.name.en),
    [
      'Title Partners',
      'Associate Partners',
      'Technology Partners',
      'Hospitality Partners',
      'Community & CSR Partners',
      'Knowledge & Institutional Partners',
    ],
  );

  assert.equal(SEED_DESTINATIONS.length, 5);
  assert.deepEqual(
    SEED_DESTINATIONS.map((d) => d.name.en),
    ['Ramkund', 'Trimbakeshwar Jyotirlinga', 'Panchavati', 'Kushavarta Kund', 'Godavari Ghats'],
  );
  for (const destination of SEED_DESTINATIONS) {
    assert.equal(destination.latitude, null);
    assert.equal(destination.longitude, null);
    assert.deepEqual(Object.keys(destination.description), ['en']);
  }
});

test('firestore.rules covers every collection in COLLECTIONS and enforces verified admin email', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('allow read, write: if false;'));
  assert.ok(rulesText.includes("request.auth.token.email_verified == true"));
  assert.ok(rulesText.includes("mrunalpawar073@gmail.com"));

  for (const collectionName of Object.values(COLLECTIONS)) {
    assert.ok(
      rulesText.includes(`match /${collectionName}/`),
      `firestore.rules is missing match block for collection "${collectionName}"`,
    );
  }
});

test('no private service-role key or hardcoded secret exists in frontend source files', () => {
  const libDir = path.resolve(process.cwd(), 'src/lib');
  for (const file of fs.readdirSync(libDir)) {
    const content = fs.readFileSync(path.join(libDir, file), 'utf-8');
    assert.ok(!content.includes('service_role'), `Found service_role reference in ${file}`);
    assert.ok(!content.includes('PRIVATE KEY'), `Found private key material in ${file}`);
  }
});
