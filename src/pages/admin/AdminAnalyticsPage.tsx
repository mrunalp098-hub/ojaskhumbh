import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import {
  listAssistanceRequests,
  listPartnershipInquiries,
  listVisitorProfiles,
  listVisitorRegistrations,
  listVolunteerApplications,
  type WithDocId,
} from '../../lib/adminRepository';
import type {
  AssistanceRequest,
  PartnershipInquiry,
  VisitorProfile,
  VisitorRegistration,
  VolunteerApplication,
} from '../../types/database';
import { aggregateByDay, aggregateCounts, isWithinDateRange } from '../../utils/adminUtils';

const CHART_COLORS = ['#3b1f6b', '#c95f1d', '#b8924a', '#53328a', '#2f6f5e', '#6e6678'];

function ChartCard({
  title,
  subtitle,
  hasData,
  children,
}: {
  title: string;
  subtitle?: string;
  hasData: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-hairline bg-white p-5">
      <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-ink-subtle">{subtitle}</p>}
      <div className="mt-4 h-[260px] w-full">
        {hasData ? (
          children
        ) : (
          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-hairline bg-ivory/40 px-4 text-center text-xs text-ink-subtle">
            No records in the selected date range yet.
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const [visitors, setVisitors] = useState<WithDocId<VisitorRegistration>[]>([]);
  const [profiles, setProfiles] = useState<WithDocId<VisitorProfile>[]>([]);
  const [volunteers, setVolunteers] = useState<WithDocId<VolunteerApplication>[]>([]);
  const [inquiries, setInquiries] = useState<WithDocId<PartnershipInquiry>[]>([]);
  const [support, setSupport] = useState<WithDocId<AssistanceRequest>[]>([]);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [v, p, vol, inq, sup] = await Promise.all([
        listVisitorRegistrations(),
        listVisitorProfiles(),
        listVolunteerApplications(),
        listPartnershipInquiries(),
        listAssistanceRequests(),
      ]);
      setVisitors(v);
      setProfiles(p);
      setVolunteers(vol);
      setInquiries(inq);
      setSupport(sup);
    } catch {
      setError('Unable to load analytics data from Firestore.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredVisitors = useMemo(
    () => visitors.filter((r) => isWithinDateRange(r.createdAt, fromDate, toDate)),
    [visitors, fromDate, toDate],
  );
  const filteredProfiles = useMemo(
    () => profiles.filter((p) => isWithinDateRange(p.createdAt, fromDate, toDate)),
    [profiles, fromDate, toDate],
  );
  const filteredVolunteers = useMemo(
    () => volunteers.filter((v) => isWithinDateRange(v.createdAt, fromDate, toDate)),
    [volunteers, fromDate, toDate],
  );
  const filteredInquiries = useMemo(
    () => inquiries.filter((i) => isWithinDateRange(i.createdAt, fromDate, toDate)),
    [inquiries, fromDate, toDate],
  );
  const filteredSupport = useMemo(
    () => support.filter((s) => isWithinDateRange(s.createdAt, fromDate, toDate)),
    [support, fromDate, toDate],
  );

  const regSeries = useMemo(() => aggregateByDay(filteredVisitors.map((v) => v.createdAt)), [filteredVisitors]);
  const volCategorySeries = useMemo(() => aggregateCounts(filteredVolunteers.map((v) => v.category)), [filteredVolunteers]);
  const volStatusSeries = useMemo(() => aggregateCounts(filteredVolunteers.map((v) => v.status.replace('_', ' '))), [filteredVolunteers]);
  const countrySeries = useMemo(() => aggregateCounts(filteredProfiles.map((p) => p.country)).slice(0, 10), [filteredProfiles]);
  const interestSeries = useMemo(
    () => aggregateCounts(filteredProfiles.flatMap((p) => p.interests ?? [])).slice(0, 10),
    [filteredProfiles],
  );
  const inquiryCategorySeries = useMemo(() => aggregateCounts(filteredInquiries.map((i) => i.partnershipCategory)), [filteredInquiries]);
  const supportTypeSeries = useMemo(() => aggregateCounts(filteredSupport.map((s) => s.type.replace('_', ' '))), [filteredSupport]);
  const supportTimeSeries = useMemo(() => aggregateByDay(filteredSupport.map((s) => s.createdAt)), [filteredSupport]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        description="Generated strictly from live OJAS 360 database records. Zero third-party tracking."
        actions={
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-hairline bg-white p-4">
        <div>
          <label htmlFor="an-from" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            From Date
          </label>
          <input
            id="an-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory/40 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label htmlFor="an-to" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            To Date
          </label>
          <input
            id="an-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-hairline bg-ivory/40 px-3 py-1.5 text-xs"
          />
        </div>
        {(fromDate || toDate) && (
          <button
            type="button"
            onClick={() => {
              setFromDate('');
              setToDate('');
            }}
            className="rounded-lg border border-hairline px-3 py-1.5 text-xs text-ink-muted hover:bg-ivory-warm"
          >
            Reset range
          </button>
        )}
      </div>

      {loading ? (
        <AdminLoadingState label="Computing analytics from live records..." />
      ) : error ? (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="Registrations Over Time" subtitle={`${filteredVisitors.length} total`} hasData={regSeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={regSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#564f61' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#3b1f6b" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Volunteer Applications by Category" subtitle={`${filteredVolunteers.length} total`} hasData={volCategorySeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volCategorySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#564f61' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#c95f1d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Volunteer Applications by Status" hasData={volStatusSeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={volStatusSeries} dataKey="count" nameKey="label" outerRadius={85} label>
                  {volStatusSeries.map((entry, idx) => (
                    <Cell key={entry.label} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Top Visitor Countries" subtitle={`${filteredProfiles.length} profiles`} hasData={countrySeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={countrySeries} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <YAxis type="category" dataKey="label" width={95} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b1f6b" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Visitor Interests" hasData={interestSeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={interestSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#564f61' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#b8924a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Partnership Inquiries by Category" subtitle={`${filteredInquiries.length} total`} hasData={inquiryCategorySeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inquiryCategorySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#564f61' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#53328a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Support Requests by Type" subtitle={`${filteredSupport.length} total`} hasData={supportTypeSeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supportTypeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#564f61' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2f6f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Support Requests Over Time" hasData={supportTimeSeries.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={supportTimeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#564f61' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#564f61' }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#c95f1d" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}
    </div>
  );
}
