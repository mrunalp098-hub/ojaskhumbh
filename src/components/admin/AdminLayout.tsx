import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ExternalLink,
  FileText,
  Handshake,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { signOutUser } from '../../lib/auth';
import { SESSION_TIMEOUT_MS } from '../../utils/adminUtils';
import { useAdminSession } from './AdminGuard';
import { StatusBadge } from './StatusBadge';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/volunteers', label: 'Volunteers', icon: UserCheck },
  { to: '/admin/visitors', label: 'Visitors', icon: Users, adminOnly: true },
  { to: '/admin/sponsors', label: 'Sponsors', icon: Handshake, adminOnly: true },
  { to: '/admin/content', label: 'Content', icon: FileText, adminOnly: true },
  { to: '/admin/support', label: 'Support', icon: LifeBuoy, adminOnly: true },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, adminOnly: true },
  { to: '/admin/team', label: 'Team', icon: Shield, adminOnly: true },
  { to: '/admin/audit', label: 'Audit Log', icon: History, adminOnly: true },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const session = useAdminSession();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || session.isAdmin);

  const handleLogout = useCallback(async () => {
    await signOutUser();
    navigate('/admin/login', { replace: true });
  }, [navigate]);

  // 60-minute inactivity session timeout
  useEffect(() => {
    const resetTimer = () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = window.setTimeout(() => {
        void signOutUser().finally(() => {
          navigate('/admin/login', {
            replace: true,
            state: { timedOut: true },
          });
        });
      }, SESSION_TIMEOUT_MS);
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    for (const evt of events) {
      window.addEventListener(evt, resetTimer, { passive: true });
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') resetTimer();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    resetTimer();

    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      for (const evt of events) window.removeEventListener(evt, resetTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [navigate]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-brand-deep text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link to="/admin" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-saffron font-serif text-lg font-bold text-white shadow-sm">
            O
          </div>
          <div>
            <p className="font-serif text-base font-semibold leading-none tracking-wide text-white">
              OJAS 360
            </p>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-white/60">
              Staff Console
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-saffron text-white shadow-sm'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <Link
          to="/"
          className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
        >
          <span>View Public Site</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <p className="mt-3 px-1 text-[11px] text-white/45">
          Auto sign-out after 60 min idle
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory text-ink">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-out sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
        >
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-hairline bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-hairline p-2 text-ink hover:bg-ivory-warm lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-subtle">
                Nashik–Trimbakeshwar 2027 Operations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 text-right sm:flex">
              <span className="max-w-[220px] truncate text-xs font-medium text-ink-muted">
                {session.email}
              </span>
              <StatusBadge value={session.role} />
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-ivory-warm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
