import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  multiFactor,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { normalizeLanguageCode, type LanguageCode } from '../i18n/languages';
import { AppRole, COLLECTIONS, type Profile, type UserRole } from '../types/database';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { validateStrongPassword } from './matchingEngine';

const LOGIN_THROTTLE_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

export function isLoginThrottled(email: string): { throttled: boolean; retryAfterSec: number } {
  const key = email.trim().toLowerCase();
  const entry = loginFailures.get(key);
  if (!entry) return { throttled: false, retryAfterSec: 0 };
  const remainingMs = entry.lockedUntil - Date.now();
  if (remainingMs > 0) {
    return { throttled: true, retryAfterSec: Math.ceil(remainingMs / 1000) };
  }
  if (entry.lockedUntil > 0 && remainingMs <= 0) {
    loginFailures.delete(key);
  }
  return { throttled: false, retryAfterSec: 0 };
}

export function recordLoginFailure(email: string): void {
  const key = email.trim().toLowerCase();
  const current = loginFailures.get(key) ?? { count: 0, lockedUntil: 0 };
  const nextCount = current.count + 1;
  loginFailures.set(key, {
    count: nextCount,
    lockedUntil: nextCount >= LOGIN_MAX_FAILURES ? Date.now() + LOGIN_THROTTLE_WINDOW_MS : 0,
  });
}

export function clearLoginFailures(email: string): void {
  loginFailures.delete(email.trim().toLowerCase());
}

export function isMfaEnrolled(user: User | null): boolean {
  if (!user) return false;
  try {
    return multiFactor(user).enrolledFactors.length > 0;
  } catch {
    return false;
  }
}

export async function sendVerificationEmailSafe(user: User): Promise<void> {
  if (!user.emailVerified) {
    await sendEmailVerification(user);
  }
}

/**
 * Auto-creates a user profile document on first sign-in / signup.
 * Roles are NEVER stored on profiles; they live exclusively in user_roles/{uid}.
 */
export async function ensureUserProfile(
  user: User,
  fullName?: string,
  preferredLanguage: LanguageCode = 'en',
): Promise<void> {
  const path = `${COLLECTIONS.PROFILES}/${user.uid}`;
  try {
    const profileRef = doc(db, COLLECTIONS.PROFILES, user.uid);
    const snapshot = await getDoc(profileRef);
    if (snapshot.exists()) return;

    const resolvedName = (fullName || user.displayName || user.email?.split('@')[0] || 'Visitor')
      .trim()
      .slice(0, 200);

    await setDoc(profileRef, {
      id: user.uid,
      fullName: resolvedName,
      preferredLanguage: normalizeLanguageCode(preferredLanguage),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string,
  preferredLanguage: LanguageCode = 'en',
): Promise<User> {
  const strength = validateStrongPassword(password);
  if (!strength.valid) {
    throw new Error(strength.issues[0] ?? 'Password does not meet security requirements.');
  }
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await ensureUserProfile(credential.user, fullName, preferredLanguage);
  await sendVerificationEmailSafe(credential.user).catch(() => {});
  return credential.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  clearLoginFailures(email);
  await ensureUserProfile(credential.user);
  return credential.user;
}

export async function signInWithGoogle(preferredLanguage: LanguageCode = 'en'): Promise<User> {
  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  await ensureUserProfile(credential.user, undefined, preferredLanguage);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function getOwnProfile(userId: string): Promise<Profile | null> {
  const path = `${COLLECTIONS.PROFILES}/${userId}`;
  try {
    const snapshot = await getDoc(doc(db, COLLECTIONS.PROFILES, userId));
    return snapshot.exists() ? (snapshot.data() as Profile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserRole(userId: string): Promise<AppRole> {
  const path = `${COLLECTIONS.USER_ROLES}/${userId}`;
  try {
    const snapshot = await getDoc(doc(db, COLLECTIONS.USER_ROLES, userId));
    if (!snapshot.exists()) return AppRole.USER;
    const data = snapshot.data() as UserRole;
    return data.role;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function hasRole(userId: string, role: AppRole): Promise<boolean> {
  const assigned = await getUserRole(userId);
  return assigned === role;
}
