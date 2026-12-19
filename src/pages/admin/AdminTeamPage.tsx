import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Info, Loader2, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminNoticeBanner,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { StatusBadge } from '../../components/admin/StatusBadge';
import {
  adminCreateStaffInvite,
  adminRemoveUserRole,
  adminRevokeStaffInvite,
  adminSetUserRole,
  listProfiles,
  listStaffInvites,
  listUserRoles,
  type WithDocId,
} from '../../lib/adminRepository';
import { AppRole, type Profile, type StaffInvite, type UserRole } from '../../types/database';
import { canChangeOrRemoveAdmin, formatShortDate } from '../../utils/adminUtils';

export function AdminTeamPage() {
  const [roles, setRoles] = useState<WithDocId<UserRole>[]>([]);
  const [profiles, setProfiles] = useState<WithDocId<Profile>[]>([]);
  const [invites, setInvites] = useState<WithDocId<StaffInvite>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<AppRole.ADMIN | AppRole.MODERATOR>(AppRole.MODERATOR);

  const [assignUid, setAssignUid] = useState('');
  const [assignRole, setAssignRole] = useState<AppRole>(AppRole.MODERATOR);

  const [removeTarget, setRemoveTarget] = useState<WithDocId<UserRole> | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, p, inv] = await Promise.all([
        listUserRoles(),
        listProfiles(),
        listStaffInvites(),
      ]);
      setRoles(r);
      setProfiles(p);
      setInvites(inv);
    } catch {
      setError('Unable to load team members and roles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!inviteEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setSaving(true);
    try {
      await adminCreateStaffInvite(inviteEmail.trim(), inviteRole);
      setFeedback(`Recorded staff invite for ${inviteEmail.trim()} (${inviteRole}).`);
      setInviteEmail('');
      await loadData();
    } catch {
      setError('Failed to create staff invite.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId: string, nextRole: AppRole) => {
    setError(null);
    setFeedback(null);
    const guard = canChangeOrRemoveAdmin(roles, userId, nextRole);
    if (!guard.allowed) {
      setError(guard.reason ?? 'Cannot demote the last admin.');
      return;
    }
    setSaving(true);
    try {
      await adminSetUserRole(roles, userId, nextRole);
      setFeedback(`Updated role for ${userId} to ${nextRole}.`);
      setAssignUid('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setError(null);
    setFeedback(null);
    const guard = canChangeOrRemoveAdmin(roles, removeTarget.userId, null);
    if (!guard.allowed) {
      setError(guard.reason ?? 'Cannot remove the last admin.');
      setRemoveTarget(null);
      return;
    }
    setSaving(true);
    try {
      await adminRemoveUserRole(roles, removeTarget.userId);
      setFeedback(`Removed role assignment for ${removeTarget.userId}.`);
      setRemoveTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove role.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    setSaving(true);
    try {
      await adminRevokeStaffInvite(inviteId);
      setFeedback('Invite revoked.');
      await loadData();
    } catch {
      setError('Failed to revoke invite.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Team & Access Roles"
        description="Manage administrator and moderator role assignments backed by Firestore security rules."
        actions={
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      <AdminNoticeBanner tone="brand" icon={<Info className="h-4 w-4" />}>
        On this hosted Firebase setup, creating Auth accounts and sending email invitations cannot be run from the browser SDK. Invites are recorded here for audit tracking; after the staff member&apos;s Firebase Auth account is created, assign their User ID below.
      </AdminNoticeBanner>

      {feedback && (
        <AdminNoticeBanner tone="brand" icon={<Check className="h-4 w-4" />}>
          {feedback}
        </AdminNoticeBanner>
      )}
      {error && (
        <AdminNoticeBanner tone="red" icon={<AlertTriangle className="h-4 w-4" />}>
          {error}
        </AdminNoticeBanner>
      )}

      {loading ? (
        <AdminLoadingState label="Loading team members..." />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Record Staff Invite */}
            <form onSubmit={(e) => void handleInvite(e)} className="space-y-3 rounded-xl border border-hairline bg-white p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">Invite Staff Member</h2>
              <p className="text-xs text-ink-muted">Record an invitation by email and intended role.</p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@example.org"
                  className="flex-1 rounded-lg border border-hairline px-3 py-2 text-sm"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as AppRole.ADMIN | AppRole.MODERATOR)}
                  className="rounded-lg border border-hairline px-3 py-2 text-sm"
                >
                  <option value={AppRole.MODERATOR}>Moderator</option>
                  <option value={AppRole.ADMIN}>Admin</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                  Invite
                </button>
              </div>
            </form>

            {/* Assign Role by UID */}
            <div className="space-y-3 rounded-xl border border-hairline bg-white p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">Assign Role by User ID</h2>
              <p className="text-xs text-ink-muted">Grant or update access for an existing Firebase Auth UID.</p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={assignUid}
                  onChange={(e) => setAssignUid(e.target.value)}
                  placeholder="Firebase Auth UID"
                  className="flex-1 rounded-lg border border-hairline px-3 py-2 font-mono text-xs"
                />
                <select
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as AppRole)}
                  className="rounded-lg border border-hairline px-3 py-2 text-sm"
                >
                  <option value={AppRole.MODERATOR}>Moderator</option>
                  <option value={AppRole.ADMIN}>Admin</option>
                  <option value={AppRole.USER}>User</option>
                </select>
                <button
                  type="button"
                  disabled={saving || !assignUid.trim()}
                  onClick={() => void handleRoleChange(assignUid.trim(), assignRole)}
                  className="rounded-lg bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-40"
                >
                  Assign
                </button>
              </div>
            </div>
          </div>

          {/* Active Roles Table */}
          <div className="overflow-hidden rounded-xl border border-hairline bg-white">
            <div className="border-b border-hairline px-5 py-3.5">
              <h2 className="text-sm font-semibold text-ink">Assigned Roles ({roles.length})</h2>
            </div>
            {roles.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-ink-subtle">No explicit role documents found in user_roles.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-hairline text-left text-xs">
                  <thead className="bg-ivory-warm/70 text-[11px] uppercase tracking-wider text-ink-subtle">
                    <tr>
                      <th className="px-5 py-3">User</th>
                      <th className="px-5 py-3">User ID</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3">Updated</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline/70">
                    {roles.map((r) => {
                      const prof = profileMap.get(r.userId);
                      return (
                        <tr key={r.userId}>
                          <td className="px-5 py-3 font-medium text-ink">{prof?.fullName ?? 'Staff Account'}</td>
                          <td className="px-5 py-3 font-mono text-[11px] text-ink-muted">{r.userId}</td>
                          <td className="px-5 py-3">
                            <select
                              aria-label={`Role for ${r.userId}`}
                              value={r.role}
                              onChange={(e) => void handleRoleChange(r.userId, e.target.value as AppRole)}
                              className="rounded border border-hairline bg-ivory/40 px-2 py-1 text-xs"
                            >
                              <option value={AppRole.ADMIN}>admin</option>
                              <option value={AppRole.MODERATOR}>moderator</option>
                              <option value={AppRole.USER}>user</option>
                            </select>
                          </td>
                          <td className="px-5 py-3 text-ink-subtle">{formatShortDate(r.updatedAt)}</td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setRemoveTarget(r)}
                              aria-label={`Remove role for ${r.userId}`}
                              className="rounded p-1.5 text-ink-subtle hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pending / Historical Invites */}
          <div className="overflow-hidden rounded-xl border border-hairline bg-white">
            <div className="border-b border-hairline px-5 py-3.5">
              <h2 className="text-sm font-semibold text-ink">Staff Invites ({invites.length})</h2>
            </div>
            {invites.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-ink-subtle">No invites recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-hairline text-left text-xs">
                  <thead className="bg-ivory-warm/70 text-[11px] uppercase tracking-wider text-ink-subtle">
                    <tr>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Intended Role</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Created</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline/70">
                    {invites.map((inv) => (
                      <tr key={inv._docId}>
                        <td className="px-5 py-3 font-medium text-ink">{inv.email}</td>
                        <td className="px-5 py-3"><StatusBadge value={inv.role} /></td>
                        <td className="px-5 py-3"><StatusBadge value={inv.status} /></td>
                        <td className="px-5 py-3 text-ink-subtle">{formatShortDate(inv.createdAt)}</td>
                        <td className="px-5 py-3 text-right">
                          {inv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeInvite(inv._docId)}
                              className="rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && error && roles.length === 0 && (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        variant="danger"
        loading={saving}
        title="Remove Role Assignment?"
        description={`This will revoke staff access for user ID "${removeTarget?.userId}". Removing the last remaining admin is blocked.`}
        confirmLabel="Remove Role"
        onConfirm={() => void handleConfirmRemove()}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
