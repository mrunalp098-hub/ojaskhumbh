import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import {
  clearLoginFailures,
  getUserRole,
  isLoginThrottled,
  recordLoginFailure,
  signInWithEmail,
} from '../../lib/auth';
import { useFirebaseAuth } from '../../lib/FirebaseProvider';
import { BrandMark } from '../../components/BrandMark';
import { AppRole } from '../../types/database';
import { isStaffRole, isVerifiedBootstrapAdmin } from '../../utils/adminUtils';

interface LoginLocationState {
  from?: string;
  timedOut?: boolean;
}

export function AdminLoginPage() {
  const { user, authReady } = useFirebaseAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LoginLocationState | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!authReady || !user) return;

    if (isVerifiedBootstrapAdmin(user.email, user.emailVerified)) {
      navigate(state?.from && state.from.startsWith('/admin/') ? state.from : '/admin', {
        replace: true,
      });
      return;
    }

    void getUserRole(user.uid)
      .then((role) => {
        if (!active) return;
        if (isStaffRole(role)) {
          const fallback = role === AppRole.MODERATOR ? '/admin/volunteers' : '/admin';
          navigate(state?.from && state.from.startsWith('/admin/') ? state.from : fallback, {
            replace: true,
          });
        }
      })
      .catch(() => {
        // Stay on login screen if role lookup fails
      });

    return () => {
      active = false;
    };
  }, [authReady, user, navigate, state?.from]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Invalid email or password');
      return;
    }

    const throttle = isLoginThrottled(email);
    if (throttle.throttled) {
      setError(
        `Too many failed attempts. Please wait ${Math.ceil(throttle.retryAfterSec / 60)} minute(s) before trying again.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const signedIn = await signInWithEmail(email.trim(), password);
      clearLoginFailures(email);
      const isBootstrap = isVerifiedBootstrapAdmin(signedIn.email, signedIn.emailVerified);
      const role = isBootstrap ? AppRole.ADMIN : await getUserRole(signedIn.uid).catch(() => AppRole.USER);

      if (role === AppRole.MODERATOR) {
        navigate('/admin/volunteers', { replace: true });
      } else {
        navigate(state?.from && state.from.startsWith('/admin/') ? state.from : '/admin/operations', {
          replace: true,
        });
      }
    } catch {
      recordLoginFailure(email);
      // Generic message to prevent account enumeration
      setError('Invalid email or password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-ivory px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-5xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to OjasKumbh 360
        </Link>
      </div>

      <div className="mx-auto my-8 w-full max-w-md">
        <div className="overflow-hidden rounded-lg border border-hairline bg-white">
          <div className="bg-brand-deep px-8 py-7 text-white">
            <div className="flex items-center gap-3">
              <BrandMark size="lg" tone="onDark" />
              <div>
                <p className="font-serif text-xl font-semibold leading-none tracking-wide">
                  OjasKumbh 360
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-white/70">
                  Staff Admin Portal
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-white/75">
              Restricted to authorized administrators and volunteer moderators for Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027.
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 px-8 py-7" noValidate>
            {state?.timedOut && !error && (
              <div
                role="status"
                className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
              >
                You were signed out after 30 minutes of inactivity. Please sign in again.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Email Address
              </label>
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@ojas360.org"
                className="w-full rounded-lg border border-hairline bg-ivory/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/60 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-hairline bg-ivory/40 py-2.5 pl-3.5 pr-10 text-sm text-ink placeholder:text-ink-subtle/60 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-subtle hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing in...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Sign In
                </>
              )}
            </button>

            <p className="border-t border-hairline pt-4 text-center text-[11px] leading-relaxed text-ink-subtle">
              Staff accounts are provisioned by an administrator only. There is no public signup for this portal.
            </p>
          </form>
        </div>
      </div>

      <p className="text-center text-[11px] text-ink-subtle">
        OjasKumbh 360 Operations Console &bull; Authorized Staff Only
      </p>
    </div>
  );
}
