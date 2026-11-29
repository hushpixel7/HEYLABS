import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  ShieldOff,
  Smartphone,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  NAYAPAY_NUMBER,
  PLAN_CATALOG,
  approveNayaPayRequestAsAdmin,
  banIpInFirestore,
  listAllPaymentRequestsForAdmin,
  listAllUsersForAdmin,
  listBannedIpsForAdmin,
  rejectNayaPayRequestAsAdmin,
  toIpKey,
  unbanIpInFirestore,
  type BannedIpDoc,
  type PaymentRequestDoc,
  type UserAccountDoc,
} from '../lib/firebase';

interface AdminConsoleModalProps {
  adminUser: User;
  currentAdminIp: string;
  onClose: () => void;
}

export const AdminConsoleModal: React.FC<AdminConsoleModalProps> = ({
  adminUser,
  currentAdminIp,
  onClose,
}) => {
  const [users, setUsers] = useState<UserAccountDoc[]>([]);
  const [bannedIps, setBannedIps] = useState<BannedIpDoc[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequestDoc[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [manualIp, setManualIp] = useState('');
  const [manualReason, setManualReason] = useState('Suspected phishing / abuse');
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setError(null);
    setLoading(true);
    try {
      const [userList, banList, requestList] = await Promise.all([
        listAllUsersForAdmin(),
        listBannedIpsForAdmin(),
        listAllPaymentRequestsForAdmin(),
      ]);
      setUsers(userList);
      setBannedIps(banList);
      setPaymentRequests(requestList);

      const idToken = await adminUser.getIdToken();
      await fetch('/api/admin/sync-bans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ ips: banList.map((b) => b.ipAddress) }),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load admin directory.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const bannedIpSet = useMemo(
    () => new Set(bannedIps.map((b) => b.ipAddress)),
    [bannedIps]
  );

  const pendingNayaPayCount = useMemo(
    () => paymentRequests.filter((r) => r.status === 'pending').length,
    [paymentRequests]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.lastIp.toLowerCase().includes(q) ||
        u.authProvider.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleApproveNayaPay = async (reqDoc: PaymentRequestDoc) => {
    setError(null);
    setBusyKey(reqDoc.requestId);
    try {
      await approveNayaPayRequestAsAdmin(reqDoc);
      const spec = PLAN_CATALOG[reqDoc.plan];
      setPaymentRequests((prev) =>
        prev.map((item) =>
          item.requestId === reqDoc.requestId
            ? { ...item, status: 'approved', reviewedBy: 'hushpixel7@gmail.com' }
            : item
        )
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === reqDoc.userId
            ? {
                ...u,
                plan: reqDoc.plan,
                creditsRemaining: spec.credits,
                creditsLimit: spec.credits,
              }
            : u
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to approve NayaPay transfer.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectNayaPay = async (requestId: string) => {
    setError(null);
    setBusyKey(requestId);
    try {
      await rejectNayaPayRequestAsAdmin(requestId);
      setPaymentRequests((prev) =>
        prev.map((item) =>
          item.requestId === requestId
            ? { ...item, status: 'rejected', reviewedBy: 'hushpixel7@gmail.com' }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reject NayaPay transfer.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleBanIp = async (
    ipAddress: string,
    reason: string,
    targetUid?: string
  ) => {
    const cleanIp = ipAddress.trim();
    if (!cleanIp || cleanIp === 'unknown') {
      setError('Cannot ban an unknown IP address.');
      return;
    }
    if (cleanIp === currentAdminIp) {
      setError('Blocked safety check: you cannot ban your own current admin IP address.');
      return;
    }
    setError(null);
    setBusyKey(cleanIp);
    try {
      const idToken = await adminUser.getIdToken();
      const res = await fetch('/api/admin/ban-ip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ ip: cleanIp }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to enforce IP ban on server.');
      }

      const created = await banIpInFirestore(cleanIp, reason, targetUid);
      setBannedIps((prev) => [
        created,
        ...prev.filter((b) => b.ipAddress !== cleanIp),
      ]);
      if (targetUid) {
        setUsers((prev) =>
          prev.map((u) => (u.uid === targetUid ? { ...u, isBanned: true } : u))
        );
      }
      setManualIp('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to ban IP address.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnbanIp = async (ipAddress: string, targetUid?: string) => {
    setError(null);
    setBusyKey(ipAddress);
    try {
      const idToken = await adminUser.getIdToken();
      const res = await fetch('/api/admin/unban-ip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ ip: ipAddress }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to remove IP ban.');
      }

      await unbanIpInFirestore(toIpKey(ipAddress), targetUid);
      setBannedIps((prev) => prev.filter((b) => b.ipAddress !== ipAddress));
      if (targetUid) {
        setUsers((prev) =>
          prev.map((u) => (u.uid === targetUid ? { ...u, isBanned: false } : u))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unban IP address.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-console-title"
        className="w-full max-w-5xl bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4 bg-zinc-950 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-4 h-4 text-zinc-300 shrink-0" />
            <div className="min-w-0">
              <h2
                id="admin-console-title"
                className="font-display text-base font-bold truncate"
              >
                HEY LABS Admin · Payments, Users & IP Security
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Signed in as {adminUser.email} · Your IP: {currentAdminIp} · NayaPay: {NAYAPAY_NUMBER}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-md transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin console"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto space-y-6">
          {/* Security Notice regarding passwords */}
          <div className="px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-600 leading-relaxed">
            <strong className="text-zinc-900 font-semibold">Credential & Anti-Phishing Telemetry:</strong>{' '}
            For user security, account passwords are cryptographically hashed by Firebase Authentication and cannot be viewed in plaintext. You can inspect every registered account’s email, sign-in method (Google Account vs Email & Password), word usage, plan, and client IP address, ban suspicious IPs immediately, and verify incoming NayaPay transfers.
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* NayaPay Verification Queue */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-zinc-700" />
                <h3 className="font-display text-sm font-semibold text-zinc-950">
                  NayaPay Verification Queue ({NAYAPAY_NUMBER}) · {pendingNayaPayCount} Pending
                </h3>
              </div>
              <span className="text-[11px] text-zinc-500">
                Verify TID inside your NayaPay app before approving
              </span>
            </div>

            {paymentRequests.length === 0 ? (
              <p className="text-xs text-zinc-500 px-3.5 py-3 border border-zinc-200 rounded-lg">
                No NayaPay transfer submissions yet.
              </p>
            ) : (
              <div className="border border-zinc-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                      <th className="py-2.5 px-3">User Email</th>
                      <th className="py-2.5 px-3">Plan & Amount</th>
                      <th className="py-2.5 px-3">Sender Number</th>
                      <th className="py-2.5 px-3">NayaPay TID</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {paymentRequests.map((reqItem) => {
                      const isBusy = busyKey === reqItem.requestId;
                      return (
                        <tr key={reqItem.requestId} className="hover:bg-zinc-50/70">
                          <td className="py-2.5 px-3 font-medium text-zinc-950">
                            {reqItem.userEmail}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-800 whitespace-nowrap capitalize">
                            {reqItem.plan} · ${reqItem.amountUsd} ({reqItem.creditsGranted.toLocaleString()} cr)
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-700 whitespace-nowrap">
                            {reqItem.senderNumber}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-900 whitespace-nowrap">
                            {reqItem.tid}
                          </td>
                          <td className="py-2.5 px-3 capitalize whitespace-nowrap">
                            <span
                              className={`font-medium ${
                                reqItem.status === 'approved'
                                  ? 'text-emerald-700'
                                  : reqItem.status === 'rejected'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                              }`}
                            >
                              {reqItem.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {reqItem.status === 'pending' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleApproveNayaPay(reqItem)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-md transition-colors"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Check className="w-3 h-3" />
                                  )}
                                  <span>Approve & Activate</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleRejectNayaPay(reqItem.requestId)}
                                  className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-40 rounded-md transition-colors"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-zinc-400">
                                Reviewed by admin
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Users Directory */}
          <div className="pt-4 border-t border-zinc-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <h3 className="font-display text-sm font-semibold text-zinc-950">
                Registered Accounts ({users.length})
              </h3>
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by email, name, IP, or provider..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
                />
              </div>
            </div>

            <div className="border border-zinc-200 rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                    <th className="py-2.5 px-3">Account</th>
                    <th className="py-2.5 px-3">Sign-In Method</th>
                    <th className="py-2.5 px-3">Plan & Credits</th>
                    <th className="py-2.5 px-3 text-right">Words Used</th>
                    <th className="py-2.5 px-3">Last IP Address</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-zinc-500">
                        <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                        Loading accounts...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-zinc-500">
                        No matching user accounts found.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const ipIsBanned = bannedIpSet.has(u.lastIp) || u.isBanned;
                      const isSelf = u.uid === adminUser.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-zinc-50/70">
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-zinc-950">{u.email}</div>
                            <div className="text-[11px] text-zinc-500">
                              {u.displayName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-zinc-700 whitespace-nowrap">
                            {u.authProvider === 'google.com'
                              ? 'Google Account'
                              : 'Email & Password (Hashed)'}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {u.plan === 'unlimited_free' ? (
                              <span className="text-emerald-700 font-medium">
                                Unlimited Free
                              </span>
                            ) : u.plan === 'none' ? (
                              <span className="text-zinc-500">Unpaid (0)</span>
                            ) : (
                              <span className="text-zinc-900">
                                {u.plan} · {u.creditsRemaining.toLocaleString()} cr
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-700">
                            {(u.wordsUsed ?? 0).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={
                                ipIsBanned ? 'text-red-700 font-semibold' : 'text-zinc-800'
                              }
                            >
                              {u.lastIp || 'unknown'}
                            </span>
                            {ipIsBanned && (
                              <span className="ml-1.5 text-[11px] text-red-600 font-sans font-medium">
                                · Banned
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {isSelf ? (
                              <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Admin
                              </span>
                            ) : ipIsBanned ? (
                              <button
                                type="button"
                                disabled={busyKey === u.lastIp}
                                onClick={() => void handleUnbanIp(u.lastIp, u.uid)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors"
                              >
                                <ShieldOff className="w-3 h-3" />
                                <span>Unban IP</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  busyKey === u.lastIp ||
                                  !u.lastIp ||
                                  u.lastIp === 'unknown'
                                }
                                onClick={() =>
                                  void handleBanIp(
                                    u.lastIp,
                                    `Banned account ${u.email} for phishing/abuse`,
                                    u.uid
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-40 rounded-md transition-colors"
                              >
                                <Ban className="w-3 h-3" />
                                <span>Ban IP</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Manual IP Ban Tool & Active Ban List */}
          <div className="pt-4 border-t border-zinc-200">
            <h3 className="font-display text-sm font-semibold text-zinc-950 mb-3">
              Banned IP Addresses ({bannedIps.length})
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleBanIp(manualIp, manualReason);
              }}
              className="flex flex-col sm:flex-row gap-2 mb-4"
            >
              <input
                type="text"
                value={manualIp}
                onChange={(e) => setManualIp(e.target.value)}
                placeholder="Enter IPv4 / IPv6 address to ban (e.g. 203.0.113.45)"
                className="sm:w-64 px-3 py-1.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
              />
              <input
                type="text"
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Reason (e.g. Phishing attempt)"
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
              />
              <button
                type="submit"
                disabled={!manualIp.trim() || busyKey === manualIp.trim()}
                className="px-4 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Ban IP Address
              </button>
            </form>

            {bannedIps.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No IP addresses are currently banned.
              </p>
            ) : (
              <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-100">
                {bannedIps.map((b) => (
                  <div
                    key={b.ipKey}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-red-700 tabular-nums">
                        {b.ipAddress}
                      </span>
                      <span aria-hidden="true" className="mx-2 text-zinc-300">
                        ·
                      </span>
                      <span className="text-zinc-600">{b.reason}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busyKey === b.ipAddress}
                      onClick={() => void handleUnbanIp(b.ipAddress)}
                      className="px-2.5 py-1 text-xs font-medium text-zinc-700 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      Unban
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Launch, Domain, GitHub & Google Search Checklist */}
          <div className="pt-4 border-t border-zinc-200">
            <div className="flex items-center gap-2 mb-2.5">
              <Globe className="w-4 h-4 text-zinc-700" />
              <h3 className="font-display text-sm font-semibold text-zinc-950">
                Publish Checklist (Domain, GitHub, Stripe & Google Search)
              </h3>
            </div>
            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-600 space-y-1.5 leading-relaxed">
              <p>
                <strong className="text-zinc-900">1. SEO Already Live:</strong>{' '}
                <code className="font-mono">/robots.txt</code>, <code className="font-mono">/sitemap.xml</code>, OpenGraph tags, and Schema.org metadata are active on your live server. Submit your final URL’s <code className="font-mono">/sitemap.xml</code> in Google Search Console so Google indexes HEY LABS.
              </p>
              <p>
                <strong className="text-zinc-900">2. GitHub & Free Subdomain vs heylabs.ai:</strong>{' '}
                Export this project to your GitHub repository from the top bar. Free hosting gives a <code className="font-mono">.run.app</code>, <code className="font-mono">.vercel.app</code>, or <code className="font-mono">.pages.dev</code> subdomain; registering <code className="font-mono">heylabs.ai</code> requires purchasing the <code className="font-mono">.ai</code> domain from a registrar (Namecheap, Porkbun, Cloudflare) and pointing DNS to your Cloud Run / host service.
              </p>
              <p>
                <strong className="text-zinc-900">3. Stripe & NayaPay ({NAYAPAY_NUMBER}):</strong>{' '}
                Add <code className="font-mono">STRIPE_SECRET_KEY</code> in Settings → Secrets to enable international Stripe Checkout. Stripe does not pay out directly into Pakistani NayaPay mobile wallets, so Pakistani transfers go straight to your NayaPay number <span className="font-mono font-semibold text-zinc-900">{NAYAPAY_NUMBER}</span> and appear in the verification queue above.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
