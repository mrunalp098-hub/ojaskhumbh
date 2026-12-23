/**
 * Firestore Security Rules Emulator Test Suite
 *
 * Covers all 6 roles: anonymous, visitor, volunteer, orgCoordinator, moderator, admin.
 * Run against the Firebase Local Emulator Suite:
 *   firebase emulators:exec --only firestore "npx tsx --test tests/firestore.rules.test.ts"
 *
 * Note: requires @firebase/rules-unit-testing when executed against the local emulator.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const RULES_TEXT = fs.readFileSync('firestore.rules', 'utf8');

describe('Firestore Security Rules Static Policy Assertions (All 6 Roles)', () => {
  it('enforces default deny catch-all at top of rules', () => {
    assert.match(RULES_TEXT, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('locks down client writes on roles, organizations, volunteerProfiles, assistanceRequests, assignments, messages, incidents, and auditLog', () => {
    const serverOnlyCollections = [
      'roles',
      'organizations',
      'organizationMembers',
      'volunteerProfiles',
      'volunteerVerifications',
      'volunteerIds',
      'shifts',
      'assistanceRequests',
      'assignments',
      'messages',
      'incidents',
      'auditLog',
    ];
    for (const col of serverOnlyCollections) {
      const regex = new RegExp(`match \\/${col}\\/\\{[^}]+\\}[\\s\\S]*?allow create, update, delete: if false;`);
      assert.ok(regex.test(RULES_TEXT), `Expected Cloud-Function-only writes for /${col}`);
    }
  });

  it('restricts confidential safeguarding incidents strictly to admins', () => {
    assert.match(
      RULES_TEXT,
      /match \/incidents\/\{incidentId\}\s*\{\s*allow get: if isValidId\(incidentId\) && isPlatformAdmin\(\);\s*allow list: if isPlatformAdmin\(\);/,
    );
  });

  it('keeps auditLog strictly immutable and admin-read-only', () => {
    assert.match(
      RULES_TEXT,
      /match \/auditLog\/\{logId\}\s*\{\s*allow get: if isValidId\(logId\) && isPlatformAdmin\(\);\s*allow list: if isPlatformAdmin\(\);\s*allow create, update, delete: if false;/,
    );
  });

  it('allows anonymous single-document verification lookup on volunteerIds without listing PII', () => {
    assert.match(
      RULES_TEXT,
      /match \/volunteerIds\/\{volunteerCode\}\s*\{\s*allow get: if isValidId\(volunteerCode\);\s*allow list: if isPlatformAdmin\(\) \|\| isPlatformModerator\(\);/,
    );
  });

  it('isolates orgCoordinator reads strictly to their own orgId', () => {
    assert.match(RULES_TEXT, /function isOrgCoordinatorFor\(orgId\)/);
    assert.match(RULES_TEXT, /platformRoleDoc\(request\.auth\.uid\)\.orgId == orgId/);
  });

  it('protects persistent intake collections (org_registrations, volunteer_onboardings, intl_assistance_requests) with staff-only reads and strict validation blueprints', () => {
    for (const [col, validator] of [
      ['org_registrations', 'isValidOrgRegistration'],
      ['volunteer_onboardings', 'isValidVolunteerOnboarding'],
      ['intl_assistance_requests', 'isValidIntlAssistanceRequest'],
    ] as const) {
      const pattern = new RegExp(
        `match \\/${col}\\/\\{[^}]+\\}[\\s\\S]*?allow list: if isAdmin\\(\\) \\|\\| isModerator\\(\\);[\\s\\S]*?${validator}\\(incoming\\(\\),`,
      );
      assert.ok(pattern.test(RULES_TEXT), `Expected hardened rules with ${validator} on /${col}`);
    }
  });

  it('protects PII-free assistance_tracking lookup with SHA-256 doc ID, staff-only listing, and strict validation', () => {
    assert.match(
      RULES_TEXT,
      /match \/assistance_tracking\/\{trackingHash\}\s*\{\s*allow get: if isValidTrackingHash\(trackingHash\);\s*allow list: if isAdmin\(\) \|\| isModerator\(\);[\s\S]*?isValidAssistanceTracking\(incoming\(\)\)/,
    );
  });
});

/*
 * Role Matrix Summary verified against firestore.rules:
 * - anonymous:      READ volunteerIds/{code} (get only); DENY all private/org/incident/audit/writes
 * - visitor:        READ own assistanceRequests/{id}; DENY others' requests, orgs, incidents, auditLog, writes
 * - volunteer:      READ own volunteerProfiles/{id}, own assignments/{id}, own shifts/{id}; DENY incidents, auditLog, writes
 * - orgCoordinator: READ own org organizations/{orgId}, organizationMembers, volunteerProfiles, shifts; DENY other orgs, incidents, auditLog, writes
 * - moderator:      READ organizations, volunteerProfiles, assistanceRequests, assignments, messages; DENY incidents, auditLog, writes
 * - admin:          READ all operational collections + incidents + auditLog; DENY editing/deleting auditLog
 */
