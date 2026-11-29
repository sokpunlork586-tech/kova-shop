import { Check, Copy, KeyRound, MailPlus, Shield, UserCheck, UserX } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  createAdminInvitationRequest,
  getAdminInvitationsRequest,
  getAdminRolesRequest,
  getAdminUsersRequest,
  updateAdminUserRoleRequest,
  updateAdminUserStatusRequest,
} from '../services/adminApi';
import type {
  AdminInvitation,
  AdminRoleInfo,
  AdminRoleName,
  AdminUserOut,
  CreateInvitationResponse,
} from '../types/admin';

export function TeamManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUserOut[]>([]);
  const [roles, setRoles] = useState<AdminRoleInfo[]>([]);
  const [invitations, setInvitations] = useState<AdminInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Invite creation state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRoleName>('ADMIN');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<CreateInvitationResponse | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const [uRes, rRes, iRes] = await Promise.all([
        getAdminUsersRequest(),
        getAdminRolesRequest(),
        getAdminInvitationsRequest(),
      ]);
      setUsers(uRes);
      setRoles(rRes);
      setInvitations(iRes);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load administrator access governance.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGovernanceData();
  }, [loadGovernanceData]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unsupported
    }
  };

  const handleCreateInvitation = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || creatingInvite) return;
    setErrorMessage('');
    setCreatingInvite(true);
    try {
      const res = await createAdminInvitationRequest({
        email: inviteEmail.trim(),
        role_name: inviteRole,
        expires_in_hours: 48,
      });
      setCreatedInvite(res);
      setInviteEmail('');
      setInvitations((prev) => [res, ...prev]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to create invitation.');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleRoleChange = async (userId: string, roleName: AdminRoleName) => {
    setErrorMessage('');
    try {
      const updated = await updateAdminUserRoleRequest(userId, roleName);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  const handleStatusToggle = async (userId: string, nextActive: boolean) => {
    setErrorMessage('');
    try {
      const updated = await updateAdminUserStatusRequest(userId, nextActive);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
          Team &amp; Access Control
        </h1>
        <p className="mt-0.5 text-[13px] text-[#888888]">
          Invite authorized administrators, manage RBAC role assignments, and audit active invitations
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#E66B6B]/40 bg-white px-4 py-3 text-[13px] font-medium text-[#C24141]"
        >
          {errorMessage}
        </div>
      )}

      {/* Invitation Generator + RBAC Role Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <MailPlus className="h-4 w-4 text-[#2799E8]" />
            <h2 className="text-[15px] font-semibold text-[#171717]">Send Admin Invitation</h2>
          </div>
          <p className="mt-1 text-[12px] text-[#888888]">
            New accounts can only be registered using a single-use Super Admin invitation code.
          </p>

          <form onSubmit={handleCreateInvitation} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="invite-email" className="block text-[12px] font-medium text-[#171717]">
                Administrator Email
              </label>
              <input
                id="invite-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@minimalstore.com"
                required
                className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="invite-role" className="block text-[12px] font-medium text-[#171717]">
                Assigned Role
              </label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as AdminRoleName)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
              >
                <option value="ADMIN">ADMIN (Store Operations &amp; Reports)</option>
                <option value="STAFF">STAFF (Fulfillment &amp; Catalog Read)</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN (Full System Governance)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creatingInvite}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2799E8] px-4 text-[13px] font-medium text-white hover:bg-[#1E87D1] disabled:opacity-60"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{creatingInvite ? 'Generating...' : 'Generate Invitation'}</span>
            </button>
          </form>

          {createdInvite && (
            <div className="mt-4 space-y-2 rounded-xl border border-[#2799E8]/35 bg-[#E8F4FC]/50 p-3.5 text-[12px]">
              <p className="font-semibold text-[#171717]">
                Invitation Ready for {createdInvite.email} ({createdInvite.role_name})
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E0E0E0] bg-white px-3 py-1.5">
                <code className="truncate font-mono text-[12px] text-[#171717]">
                  {createdInvite.invitation_code}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy('code', createdInvite.invitation_code)}
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#2799E8]"
                >
                  {copiedField === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedField === 'code' ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'link',
                    `${window.location.origin}/admin/register?invite=${encodeURIComponent(createdInvite.invitation_code)}`
                  )
                }
                className="text-[11px] font-medium text-[#2799E8] hover:underline"
              >
                {copiedField === 'link' ? 'Registration URL copied!' : 'Copy /admin/register invite URL'}
              </button>
            </div>
          )}
        </div>

        {/* Role Matrix */}
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-5 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#2799E8]" />
            <h2 className="text-[15px] font-semibold text-[#171717]">RBAC Roles &amp; Permissions</h2>
          </div>
          <div className="mt-4 space-y-3">
            {roles.map((role) => (
              <div key={role.id} className="rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/45 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md bg-[#171717] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {role.name}
                  </span>
                  <span className="text-[11px] text-[#888888]">
                    {role.permissions.length} permissions
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] text-[#888888]">{role.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {role.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="rounded-md border border-[#E0E0E0] bg-white px-2 py-0.5 font-mono text-[10px] text-[#171717]"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
        <div className="border-b border-[#E0E0E0] px-5 py-4">
          <h2 className="text-[15px] font-semibold text-[#171717]">Administrator Accounts</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
              <tr>
                <th className="px-5 py-3">Administrator</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Sign In</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E0E0]/70">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#888888]">
                    Loading administrator directory...
                  </td>
                </tr>
              ) : (
                users.map((adm) => {
                  const isSelf = adm.id === currentUser?.id;
                  return (
                    <tr key={adm.id} className="hover:bg-[#F0F1F5]/35">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#171717]">
                          {adm.full_name}{' '}
                          {isSelf && (
                            <span className="ml-1 rounded bg-[#E8F4FC] px-1.5 py-0.5 text-[10px] font-semibold text-[#2799E8]">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-[12px] text-[#888888]">{adm.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Role for ${adm.email}`}
                          value={adm.role}
                          disabled={isSelf}
                          onChange={(e) =>
                            void handleRoleChange(adm.id, e.target.value as AdminRoleName)
                          }
                          className="h-8 rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] font-medium text-[#171717] disabled:opacity-60"
                        >
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                          <option value="ADMIN">ADMIN</option>
                          <option value="STAFF">STAFF</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            adm.is_active
                              ? 'bg-[#4DBB85]/14 text-[#2D8A5E]'
                              : 'bg-[#E66B6B]/14 text-[#C24141]'
                          }`}
                        >
                          {adm.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[12px] text-[#888888]">
                        {adm.last_login_at
                          ? new Date(adm.last_login_at).toLocaleString()
                          : 'Never'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => void handleStatusToggle(adm.id, !adm.is_active)}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium transition-colors disabled:opacity-40 ${
                            adm.is_active
                              ? 'border-[#E0E0E0] text-[#C24141] hover:bg-[#E66B6B]/10'
                              : 'border-[#E0E0E0] text-[#2D8A5E] hover:bg-[#4DBB85]/10'
                          }`}
                        >
                          {adm.is_active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              <span>Suspend</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invitation History */}
      <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
        <div className="border-b border-[#E0E0E0] px-5 py-4">
          <h2 className="text-[15px] font-semibold text-[#171717]">Recent Invitations</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-[13px]">
            <thead className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
              <tr>
                <th className="px-5 py-3">Invited Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3">Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E0E0]/70">
              {invitations.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-[#888888]">
                    No invitations issued yet.
                  </td>
                </tr>
              ) : (
                invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-3 font-medium text-[#171717]">{inv.email}</td>
                    <td className="px-4 py-3 text-[12px] text-[#171717]">{inv.role_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          inv.status === 'Used'
                            ? 'bg-[#4DBB85]/14 text-[#2D8A5E]'
                            : inv.status === 'Pending'
                              ? 'bg-[#E8F4FC] text-[#2799E8]'
                              : 'bg-[#E66B6B]/14 text-[#C24141]'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-[12px] text-[#888888]">
                      {new Date(inv.expires_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
