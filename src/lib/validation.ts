import { LANGUAGE_CODES, type LanguageCode } from '../i18n/languages';
import type { ReferencePrefix } from '../types/database';

/**
 * Validation constants kept verbatim in sync with firebase-blueprint.json and firestore.rules.
 */
export const VALIDATION_LIMITS = {
  MAX_ID_LENGTH: 128,
  MAX_NAME_LENGTH: 200,
  MAX_DESIGNATION_LENGTH: 150,
  MAX_EMAIL_LENGTH: 254,
  MAX_PHONE_LENGTH: 20,
  MAX_MESSAGE_LENGTH: 2000,
  MAX_COUNTRY_LENGTH: 100,
  MAX_LIST_ITEMS: 20,
  MAX_LANGUAGES_LIST: 22,
  MIN_VISITORS: 1,
  MAX_VISITORS: 50,
  MIN_PARTICIPANTS: 1,
  MAX_PARTICIPANTS: 5000,
  MIN_RATING: 1,
  MAX_RATING: 5,
  SPONSOR_LOGO_MAX_BYTES: 2 * 1024 * 1024,
  PRIVATE_UPLOAD_MAX_BYTES: 5 * 1024 * 1024,
} as const;

export const VALIDATION_PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  SLUG: /^[a-z0-9-]+$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE: /^\+?[0-9\s\-()]{7,20}$/,
  ISO_DATE: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  HTTPS_URL: /^https:\/\/[^\s]+$/,
  REF_VOL: /^VOL-2027-[A-Z0-9]{6}$/,
  REF_GRP: /^GRP-2027-[A-Z0-9]{6}$/,
  REF_PRT: /^PRT-2027-[A-Z0-9]{6}$/,
  REF_REG: /^REG-2027-[A-Z0-9]{6}$/,
  REF_ASK: /^ASK-2027-[A-Z0-9]{6}$/,
} as const;

export const ALLOWED_SPONSOR_LOGO_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/svg+xml',
  'image/webp',
]);

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates an unguessable random alphanumeric reference ID (e.g., VOL-2027-K9P4M2)
 * using the Web Crypto CSPRNG (never sequential).
 */
export function generateReferenceId(prefix: ReferencePrefix): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  }
  return `${prefix}-2027-${suffix}`;
}

/**
 * Computes the deterministic SHA-256 hex key used for PII-free application tracking.
 */
export async function computeTrackingHash(referenceId: string, email: string): Promise<string> {
  const normalized = `${referenceId.trim().toUpperCase()}:${email.trim().toLowerCase()}`;
  const encoded = new TextEncoder().encode(normalized);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function buildTranslationDocId(
  language: LanguageCode,
  namespace: string,
  key: string,
): string {
  return `${language}__${namespace.trim()}__${key.trim()}`;
}

export function isSupportedLanguageCode(value: string): value is LanguageCode {
  return (LANGUAGE_CODES as readonly string[]).includes(value);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= VALIDATION_LIMITS.MAX_EMAIL_LENGTH && VALIDATION_PATTERNS.EMAIL.test(trimmed);
}

export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  return trimmed.length >= 7 && trimmed.length <= VALIDATION_LIMITS.MAX_PHONE_LENGTH && VALIDATION_PATTERNS.PHONE.test(trimmed);
}

export function isValidDateRange(arrivalDate: string, departureDate: string): boolean {
  if (!VALIDATION_PATTERNS.ISO_DATE.test(arrivalDate) || !VALIDATION_PATTERNS.ISO_DATE.test(departureDate)) {
    return false;
  }
  return departureDate >= arrivalDate;
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.length >= 9 && trimmed.length <= 1000 && VALIDATION_PATTERNS.HTTPS_URL.test(trimmed);
}

export function validateStringLength(value: string, min: number, max: number): boolean {
  const len = value.trim().length;
  return len >= min && len <= max;
}

export function validateVolunteerApplicationInput(input: {
  fullName: string;
  email: string;
  phone: string;
  consent: boolean;
  skills?: string[];
  languages?: string[];
  interests?: string[];
}): { valid: true } | { valid: false; reason: string } {
  if (!validateStringLength(input.fullName, 1, VALIDATION_LIMITS.MAX_NAME_LENGTH)) {
    return { valid: false, reason: 'Invalid full name length.' };
  }
  if (!isValidEmail(input.email)) {
    return { valid: false, reason: 'Invalid email address.' };
  }
  if (!isValidPhone(input.phone)) {
    return { valid: false, reason: 'Invalid phone number.' };
  }
  if (input.consent !== true) {
    return { valid: false, reason: 'Consent must be accepted.' };
  }
  if (input.skills && input.skills.length > VALIDATION_LIMITS.MAX_LIST_ITEMS) {
    return { valid: false, reason: 'Too many skills listed.' };
  }
  if (input.languages && input.languages.length > VALIDATION_LIMITS.MAX_LANGUAGES_LIST) {
    return { valid: false, reason: 'Too many languages listed.' };
  }
  if (input.interests && input.interests.length > VALIDATION_LIMITS.MAX_LIST_ITEMS) {
    return { valid: false, reason: 'Too many interests listed.' };
  }
  return { valid: true };
}

export function validateVisitorRegistrationInput(input: {
  arrivalLocation: string;
  arrivalDate: string;
  departureDate: string;
  numberOfVisitors: number;
  notes?: string;
}): { valid: true } | { valid: false; reason: string } {
  if (!validateStringLength(input.arrivalLocation, 1, VALIDATION_LIMITS.MAX_NAME_LENGTH)) {
    return { valid: false, reason: 'Invalid arrival location.' };
  }
  if (!isValidDateRange(input.arrivalDate, input.departureDate)) {
    return { valid: false, reason: 'Departure date must be on or after arrival date.' };
  }
  if (
    !Number.isInteger(input.numberOfVisitors) ||
    input.numberOfVisitors < VALIDATION_LIMITS.MIN_VISITORS ||
    input.numberOfVisitors > VALIDATION_LIMITS.MAX_VISITORS
  ) {
    return { valid: false, reason: 'Number of visitors must be between 1 and 50.' };
  }
  if (input.notes && input.notes.length > VALIDATION_LIMITS.MAX_MESSAGE_LENGTH) {
    return { valid: false, reason: 'Notes exceed maximum length.' };
  }
  return { valid: true };
}

export function validateSponsorLogoFile(file: { type: string; size: number }): boolean {
  return (
    ALLOWED_SPONSOR_LOGO_TYPES.has(file.type.toLowerCase()) &&
    file.size > 0 &&
    file.size <= VALIDATION_LIMITS.SPONSOR_LOGO_MAX_BYTES
  );
}
