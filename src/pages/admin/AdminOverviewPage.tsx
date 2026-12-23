import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Handshake,
  LifeBuoy,
  MapPin,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAdminSession } from '../../components/admin/AdminGuard';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { StatusBadge } from '../../components/admin/StatusBadge';
import {
  listAssistanceRequests,
  listDestinations,
  listPartnershipInquiries,
  listVisitorRegistrations,
  listVolunteerApplications,
  listVolunteerGroups,
  type WithDocId,
} from '../../lib/adminRepository';
import {
  ApplicationStatus,
  AssistanceStatus,
  AssistanceType,
  PartnershipStatus,
  type AssistanceRequest,
  type PartnershipInquiry,
  type VolunteerApplication,
} from '../../types/database';
import { formatShortDate } from '../../utils/adminUtils';

interface OverviewData {
  visitorsCount: number;
  volunteersCount: number;
  pendingVolunteersCount: number;
  groupsCount: number;
  newInquiriesCount: number;
  openSupportCount: number;
  publishedDestinationsCount: number;
  newestPendingVolunteers: WithDocId<VolunteerApplication>[];
  newestInquiries: WithDocId<PartnershipInquiry>[];
  openAssistance: WithDocId<AssistanceRequest>[];
}

export function AdminOverviewPage() {
  const session = useAdminSession();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [volunteers, groups] = await Promise.all([
        listVolunteerApplications(),
        listVolunteerGroups(),
      ]);

      const pendingVols = volunteers.filter((v) => v.status === ApplicationStatus.PENDING);

      if (!session.isAdmin) {
        setData({
          visitorsCount: 0,
          volunteersCount: volunteers.length,
          pendingVolunteersCount: pendingVols.length,
          groupsCount: groups.length,
          newInquiriesCount: 0,
          openSupportCount: 0,
          publishedDestinationsCount: 0,
          newestPendingVolunteers: pendingVols.slice(0, 6),
          newestInquiries: [],
          openAssistance: [],
        });
        return;
      }

      const [visitors, inquiries, assistance, destinations] = await Promise.all([
        listVisitorRegistrations(),
        listPartnershipInquiries(),
        listAssistanceRequests(),
        listDestinations(),
      ]);

      const newInquiries = inquiries.filter((i) => i.status === PartnershipStatus.NEW);
      const openSupport = assistance.filter(
        (a) => a.status === AssistanceStatus.OPEN || a.status === AssistanceStatus.IN_PROGRESS,
      );

      setData({
        visitorsCount: visitors.length,
        volunteersCount: volunteers.length,
        pendingVolunteersCount: pendingVols.length,
        groupsCount: groups.length,
        newInquiriesCount: newInquiries.length,
        openSupportCount: openSupport.length,
        publishedDestinationsCount: destinations.filter((d) => d.isPublished).length,
        newestPendingVolunteers: pendingVols.slice(0, 5),
        newestInquiries: newInquiries.slice(0, 5),
        openAssistance: [...openSupport]
          .sort((a, b) => {
            const aUrgent = a.type === AssistanceType.MISSING_PERSON ? 0 : 1;
            const bUrgent = b.type === AssistanceType.MISSING_PERSON ? 0 : 1;
            return aUrgent - bUrgent;
          })
          .slice(0, 5),
      });
    } catch {
      setError('Unable to load live dashboard counts from Firestore.');
    } finally {
      setLoading(false);
    }
  }, [session.isAdmin]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const metrics = data
    ? session.isAdmin
      ? [
          {
            label: 'Visitor Registrations',
            value: data.visitorsCount,
            to: '/admin/visitors',
            icon: Users,
          },
          {
            label: 'Volunteer Applications',
            value: data.volunteersCount,
            sub: `${data.pendingVolunteersCount} pending`,
            to: '/admin/volunteers',
            icon: UserCheck,
          },
          {
            label: 'New Partnership Inquiries',
            value: data.newInquiriesCount,
            to: '/admin/sponsors',
            icon: Handshake,
          },
          {
            label: 'Open Support Requests',
            value: data.openSupportCount,
            to: '/admin/support',
            icon: LifeBuoy,
          },
          {
            label: 'Published Destinations',
            value: data.publishedDestinationsCount,
            to: '/admin/content',
            icon: MapPin,
          },
        ]
      : [
          {
            label: 'Volunteer Applications',
            value: data.volunteersCount,
            to: '/admin/volunteers',
            icon: UserCheck,
          },
          {
            label: 'Pending Review',
            value: data.pendingVolunteersCount,
            to: '/admin/volunteers',
            icon: UserCheck,
          },
          {
            label: 'Volunteer Groups',
            value: data.groupsCount,
            to: '/admin/volunteers',
            icon: Users,
          },
        ]
    : [];

  const totalNeedsAttention = data
    ? data.newestPendingVolunteers.length +
      data.newestInquiries.length +
      data.openAssistance.length
    : 0;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Overview"
        description={
          session.isAdmin
            ? 'Live database totals and items requiring staff review for OjasKumbh 360.'
            : 'Volunteer application queue assigned to your moderator role.'
        }
        actions={
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-ivory-warm disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      {loading ? (
        <AdminLoadingState label="Loading live counts..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadOverview()} />
      ) : data ? (
        <>
          <section aria-label="Database totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {metrics.map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.label}
                  to={m.to}
                  className="group rounded-lg border border-hairline bg-white p-5 transition-colors hover:border-brand/40 hover:bg-ivory/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/[0.06] text-brand">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-ink-subtle/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-4 font-serif text-3xl font-semibold tabular-nums text-ink">
                    {m.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-ink-muted">{m.label}</p>
                  {m.sub && <p className="mt-0.5 text-[11px] text-saffron">{m.sub}</p>}
                </Link>
              );
            })}
          </section>

          <section aria-label="Needs attention" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-ink">Needs Attention</h2>
              <span className="text-xs text-ink-subtle">
                {totalNeedsAttention} active item{totalNeedsAttention === 1 ? '' : 's'} shown
              </span>
            </div>

            {totalNeedsAttention === 0 ? (
              <AdminEmptyState
                title="All caught up"
                description="There are no pending volunteer applications, new partnership inquiries, or open assistance requests right now."
              />
            ) : (
              <div className={`grid gap-6 ${session.isAdmin ? 'lg:grid-cols-3' : 'lg:grid-cols-1'}`}>
                {/* Pending Volunteer Applications */}
                <div className="flex flex-col rounded-lg border border-hairline bg-white">
                  <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-ink">Pending Volunteers</h3>
                    <Link
                      to="/admin/volunteers"
                      className="text-xs font-medium text-brand hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="divide-y divide-hairline/70">
                    {data.newestPendingVolunteers.length === 0 ? (
                      <p className="px-5 py-8 text-center text-xs text-ink-subtle">
                        No pending volunteer applications.
                      </p>
                    ) : (
                      data.newestPendingVolunteers.map((vol) => (
                        <Link
                          key={vol._docId}
                          to="/admin/volunteers"
                          className="block px-5 py-3.5 transition-colors hover:bg-ivory/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-medium text-ink">{vol.fullName}</p>
                            <StatusBadge value={vol.category} />
                          </div>
                          <div className="mt-1 flex items-center justify-between text-xs text-ink-subtle">
                            <span className="font-mono text-[11px]">{vol.referenceId}</span>
                            <span>{formatShortDate(vol.createdAt)}</span>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>

                {session.isAdmin && (
                  <>
                    {/* New Partnership Inquiries */}
                    <div className="flex flex-col rounded-lg border border-hairline bg-white">
                      <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
                        <h3 className="text-sm font-semibold text-ink">New Inquiries</h3>
                        <Link
                          to="/admin/sponsors"
                          className="text-xs font-medium text-brand hover:underline"
                        >
                          View all
                        </Link>
                      </div>
                      <div className="divide-y divide-hairline/70">
                        {data.newestInquiries.length === 0 ? (
                          <p className="px-5 py-8 text-center text-xs text-ink-subtle">
                            No new partnership inquiries.
                          </p>
                        ) : (
                          data.newestInquiries.map((inq) => (
                            <Link
                              key={inq._docId}
                              to="/admin/sponsors"
                              className="block px-5 py-3.5 transition-colors hover:bg-ivory/60"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-sm font-medium text-ink">
                                  {inq.organizationName}
                                </p>
                                <StatusBadge value={inq.status} />
                              </div>
                              <div className="mt-1 flex items-center justify-between text-xs text-ink-subtle">
                                <span className="truncate">{inq.partnershipCategory}</span>
                                <span>{formatShortDate(inq.createdAt)}</span>
                              </div>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Open Assistance Requests */}
                    <div className="flex flex-col rounded-lg border border-hairline bg-white">
                      <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
                        <h3 className="text-sm font-semibold text-ink">Open Support Requests</h3>
                        <Link
                          to="/admin/support"
                          className="text-xs font-medium text-brand hover:underline"
                        >
                          View all
                        </Link>
                      </div>
                      <div className="divide-y divide-hairline/70">
                        {data.openAssistance.length === 0 ? (
                          <p className="px-5 py-8 text-center text-xs text-ink-subtle">
                            No open assistance requests.
                          </p>
                        ) : (
                          data.openAssistance.map((req) => (
                            <Link
                              key={req._docId}
                              to="/admin/support"
                              className={`block px-5 py-3.5 transition-colors hover:bg-ivory/60 ${
                                req.type === AssistanceType.MISSING_PERSON ? 'bg-red-50/50' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-sm font-medium text-ink">{req.name}</p>
                                <StatusBadge value={req.type} />
                              </div>
                              <div className="mt-1 flex items-center justify-between text-xs text-ink-subtle">
                                <span className="font-mono text-[11px]">{req.referenceId}</span>
                                <span>{formatShortDate(req.createdAt)}</span>
                              </div>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
