import { CheckCircle2, Mail, Send, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MOCK_EMAIL_LOGS } from '../data/mockAdminData';
import { getMySessionsRequest, revokeSessionRequest } from '../services/authApi';
import type { AdminEmailLog, AdminRouteSection, AuthSessionItem } from '../types/admin';

interface SecondaryAdminPageProps {
  section: Extract<AdminRouteSection, 'email' | 'account' | 'settings' | 'security' | 'help'>;
}

export function SecondaryAdminPages({ section }: SecondaryAdminPageProps) {
  const { user, updateProfile } = useAuth();
  const [emails, setEmails] = useState<AdminEmailLog[]>(MOCK_EMAIL_LOGS);
  const [emailFilter, setEmailFilter] = useState<'All' | AdminEmailLog['type']>('All');
  const [newRecipient, setNewRecipient] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Account & Settings state
  const [adminName, setAdminName] = useState(user?.full_name ?? 'Administrator');
  const [adminPhone, setAdminPhone] = useState(user?.phone ?? '');
  const [storeName, setStoreName] = useState('KOVA Minimal Store');
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('75');
  const [taxRate, setTaxRate] = useState('8.25');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [sessions, setSessions] = useState<AuthSessionItem[]>([]);

  useEffect(() => {
    setAdminName(user?.full_name ?? '');
    setAdminPhone(user?.phone ?? '');
  }, [user]);

  useEffect(() => {
    if (section !== 'security') return;
    let active = true;
    void (async () => {
      try {
        const list = await getMySessionsRequest();
        if (active) setSessions(list);
      } catch {
        // Keep empty list if session endpoint unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, [section]);

  const showSavedBanner = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  if (section === 'email') {
    const visibleEmails =
      emailFilter === 'All' ? emails : emails.filter((item) => item.type === emailFilter);

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">Email</h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Transactional order dispatches and customer studio campaigns
          </p>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-[#4DBB85]/40 bg-[#4DBB85]/12 px-4 py-2.5 text-[13px] text-[#2D8A5E]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-[#E0E0E0] bg-white p-5 lg:col-span-5">
            <h2 className="text-[15px] font-semibold text-[#171717]">Quick Dispatch</h2>
            <form
              className="mt-4 space-y-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newRecipient.trim() || !newSubject.trim()) return;
                const entry: AdminEmailLog = {
                  id: `mail-${Date.now()}`,
                  recipient: newRecipient.trim(),
                  subject: newSubject.trim(),
                  type: 'Campaign',
                  status: 'Sent',
                  sentAt: 'Just now',
                };
                setEmails((prev) => [entry, ...prev]);
                setNewRecipient('');
                setNewSubject('');
                showSavedBanner('Email queued in dispatch log.');
              }}
            >
              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Recipient</label>
                <input
                  type="text"
                  value={newRecipient}
                  onChange={(e) => setNewRecipient(e.target.value)}
                  placeholder="customer@example.com or All VIP Customers"
                  className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Subject</label>
                <input
                  type="text"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Restock Alert: 220gsm Bone Tee"
                  className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2799E8] px-4 text-[13px] font-medium text-white hover:bg-[#1E87D1]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Log Dispatch</span>
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-[#E0E0E0] bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E0E0] px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[#171717]">Recent Messages</h2>
              <select
                value={emailFilter}
                onChange={(e) => setEmailFilter(e.target.value as 'All' | AdminEmailLog['type'])}
                className="h-8 rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px]"
              >
                <option value="All">All Types</option>
                <option value="Order Confirmation">Order Confirmation</option>
                <option value="Shipping Update">Shipping Update</option>
                <option value="Campaign">Campaign</option>
                <option value="Support Reply">Support Reply</option>
              </select>
            </div>
            <ul className="divide-y divide-[#E0E0E0]/80">
              {visibleEmails.map((mail) => (
                <li key={mail.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 text-[#2799E8]" />
                    <div>
                      <p className="text-[13px] font-medium text-[#171717]">{mail.subject}</p>
                      <p className="text-[12px] text-[#888888]">
                        {mail.recipient} · {mail.type}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-[#4DBB85]/12 px-2 py-0.5 text-[11px] font-medium text-[#2D8A5E]">
                      {mail.status}
                    </span>
                    <p className="mt-1 text-[11px] text-[#888888]">{mail.sentAt}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'account' || section === 'settings') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            {section === 'account' ? 'Account Profile' : 'Store Settings'}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            {section === 'account'
              ? 'Manage your administrator profile and contact preferences'
              : 'Configure storefront name, free shipping threshold, and regional tax rules'}
          </p>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-[#4DBB85]/40 bg-[#4DBB85]/12 px-4 py-2.5 text-[13px] text-[#2D8A5E]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorBanner && (
          <div className="rounded-lg border border-[#E66B6B]/40 bg-white px-4 py-2.5 text-[13px] text-[#C24141]">
            {errorBanner}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErrorBanner(null);
            if (section === 'account') {
              try {
                await updateProfile(adminName.trim(), adminPhone.trim() || undefined);
                showSavedBanner('Administrator profile updated.');
              } catch (err) {
                setErrorBanner(err instanceof Error ? err.message : 'Unable to save profile.');
              }
            } else {
              showSavedBanner('Preferences saved.');
            }
          }}
          className="max-w-2xl space-y-4 rounded-xl border border-[#E0E0E0] bg-white p-6"
        >
          {section === 'account' ? (
            <>
              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Full Name</label>
                <input
                  type="text"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Work Email</label>
                <input
                  type="email"
                  value={user?.email ?? ''}
                  disabled
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] bg-[#F0F1F5] px-3 text-[13px] text-[#888888]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Phone Number</label>
                <input
                  type="tel"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>
              <div>
                <span className="block text-[12px] font-medium text-[#171717]">Assigned Role</span>
                <span className="mt-1 inline-block rounded-md bg-[#E8F4FC] px-2.5 py-1 text-[12px] font-semibold text-[#2799E8]">
                  {user?.role ?? 'STAFF'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Store Name</label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-medium text-[#171717]">
                    Free Shipping Threshold ($)
                  </label>
                  <input
                    type="number"
                    value={freeShippingThreshold}
                    onChange={(e) => setFreeShippingThreshold(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#171717]">
                    Default Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}
          <div className="pt-2">
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#2799E8] px-4 text-[13px] font-medium text-white hover:bg-[#1E87D1]"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (section === 'security') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">Security</h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Two-factor authentication and active administrator sessions
          </p>
        </div>

        <div className="max-w-2xl space-y-5">
          <div className="flex items-center justify-between rounded-xl border border-[#E0E0E0] bg-white p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-[#4DBB85]" />
              <div>
                <p className="text-[14px] font-semibold text-[#171717]">
                  Two-Factor Authentication
                </p>
                <p className="mt-0.5 text-[12px] text-[#888888]">
                  Require verification code for admin dashboard access
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTwoFactorEnabled((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                twoFactorEnabled
                  ? 'bg-[#4DBB85]/14 text-[#2D8A5E]'
                  : 'bg-[#F0F1F5] text-[#888888]'
              }`}
            >
              {twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="rounded-xl border border-[#E0E0E0] bg-white">
            <div className="border-b border-[#E0E0E0] px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[#171717]">Active Sessions</h2>
            </div>
            <ul className="divide-y divide-[#E0E0E0]/80">
              {sessions.map((sess) => (
                <li key={sess.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#171717]">{sess.user_agent}</p>
                    <p className="text-[12px] text-[#888888]">
                      IP {sess.ip_address} · Last active {new Date(sess.last_used_at).toLocaleString()}
                    </p>
                  </div>
                  {sess.is_current ? (
                    <span className="shrink-0 rounded-full bg-[#E8F4FC] px-2.5 py-0.5 text-[11px] font-medium text-[#2799E8]">
                      This Session
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await revokeSessionRequest(sess.id);
                        setSessions((prev) => prev.filter((s) => s.id !== sess.id));
                      }}
                      className="shrink-0 rounded-lg border border-[#E0E0E0] px-2.5 py-1 text-[12px] font-medium text-[#E66B6B] hover:bg-[#E66B6B]/10"
                    >
                      Revoke
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
          Admin Help & Backend Integration
        </h1>
        <p className="mt-0.5 text-[13px] text-[#888888]">
          Quick guide for FastAPI endpoint integration and daily store workflows
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#171717]">FastAPI Endpoints</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#888888]">
            Set <code className="rounded bg-[#F0F1F5] px-1.5 py-0.5 text-[#171717]">VITE_API_BASE_URL</code> in{' '}
            <code className="rounded bg-[#F0F1F5] px-1.5 py-0.5 text-[#171717]">.env.local</code> to connect live endpoints:
          </p>
          <ul className="mt-3 space-y-1.5 font-mono text-[12px] text-[#171717]">
            <li>GET /api/admin/dashboard/overview</li>
            <li>GET /api/admin/dashboard/revenue</li>
            <li>GET /api/admin/dashboard/orders</li>
            <li>GET /api/admin/products</li>
            <li>GET /api/admin/orders</li>
            <li>GET /api/admin/customers</li>
            <li>GET /api/admin/reports/sales</li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#171717]">Storefront Routes</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#888888]">
            All admin routes work with both pathname and hash routing:
          </p>
          <ul className="mt-3 space-y-1.5 font-mono text-[12px] text-[#2799E8]">
            <li>/admin (Dashboard Overview)</li>
            <li>/admin/products (Product Management)</li>
            <li>/admin/orders (Order Management)</li>
            <li>/admin/customers (Customer Directory)</li>
            <li>/admin/reports (Reports & CSV Export)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
