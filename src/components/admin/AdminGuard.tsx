import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { getUserRole, isMfaEnrolled, signOutUser } from '../../lib/auth';
import { useFirebaseAuth } from '../../lib/FirebaseProvider';
import { AppRole } from '../../types/database';
import { isStaffRole, isVerifiedBootstrapAdmin } from '../../utils/adminUtils';

export interface AdminSessionValue {
  userId: string;
  email: string;
  role: AppRole.ADMIN | AppRole.MODERATOR;
  isAdmin: boolean;
  isModerator: boolean;
  mfaEnrolled: boolean;
  emailVerified: boolean;
}

const AdminSessionContext = createContext<AdminSessionValue | null>(null);

export function useAdminSession(): AdminSessionValue {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) {
    throw new Error('useAdminSession must be used inside AdminGuard.');
  }
  return ctx;
}

/**
 * UX route guard for /admin routes.
 * Authoritative access control is ALWAYS enforced by Firestore security rules.
 * Never reads roles from localStorage, URL params, or client-side flags.
 */
export function AdminGuard({
  children,
  adminOnly = false,
}: {
  children: ReactNode;
  adminOnly?: boolean;
}) {
  const { user, authReady } = useFirebaseAuth();
  const location = useLocation();
  const [resolvedRole, setResolvedRole] = useState<AppRole | null>(null);
  const [checkingRole, setCheckingRole] = useState(true);

  useEffect(() => {
    let active = true;
    if (!authReady) return;
    if (!user) {
      setResolvedRole(null);
      setCheckingRole(false);
      return;
    }

    setCheckingRole(true);
    if (isVerifiedBootstrapAdmin(user.email, user.emailVerified)) {
      setResolvedRole(AppRole.ADMIN);
      setCheckingRole(false);
      return;
    }

    void getUserRole(user.uid)
      .then((role) => {
        if (!active) return;
        setResolvedRole(role);
        setCheckingRole(false);
      })
      .catch(() => {
        if (!active) return;
        setResolvedRole(AppRole.USER);
        setCheckingRole(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user]);

  if (!authReady || checkingRole) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-ink-muted">Verifying access...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const effectiveRole = resolvedRole ?? AppRole.USER;

  if (!isStaffRole(effectiveRole)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-hairline bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">Access Denied</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Your account ({user.email ?? 'signed-in user'}) does not have staff permissions for the OjasKumbh 360 Admin Dashboard.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-deep"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (adminOnly && effectiveRole !== AppRole.ADMIN) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-800">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">Administrator Access Required</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Moderator accounts can review and update volunteer applications only. Contact an administrator if you need additional access.
        </p>
      </div>
    );
  }

  const mfaEnrolled = isMfaEnrolled(user);
  const session: AdminSessionValue = {
    userId: user.uid,
    email: user.email ?? '',
    role: effectiveRole as AppRole.ADMIN | AppRole.MODERATOR,
    isAdmin: effectiveRole === AppRole.ADMIN,
    isModerator: effectiveRole === AppRole.MODERATOR,
    mfaEnrolled,
    emailVerified: Boolean(user.emailVerified),
  };

  return (
    <AdminSessionContext.Provider value={session}>
      {!mfaEnrolled && (
        <div
          role="status"
          className="border-b border-warning bg-ivory px-4 py-2 text-center text-xs font-medium text-warning print:hidden"
        >
          Multi-factor authentication (TOTP MFA) is not yet enrolled on this staff account. Enable Identity Platform MFA in Firebase Console before production launch.
        </div>
      )}
      {children}
    </AdminSessionContext.Provider>
  );
}
