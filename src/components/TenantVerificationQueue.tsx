import { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck, CheckCircle2, XCircle, Clock, FileCheck2, ChevronDown, ChevronUp, Lock, Unlock, UserCheck,
} from 'lucide-react';
import { apiFetch } from '../api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { TenantOnboardingFormItem } from '../views/tenant/TenantOnboardingGate.tsx';

interface TenantVerificationEntry {
  tenant: {
    id: number;
    name: string;
    email: string;
    phone: string;
    fica_status: string;
    avatar_initials: string;
    unit_label: string;
  };
  assignedAgent: {
    id: number;
    name: string;
    email: string;
    branch: string;
  } | null;
  canVerify: boolean;
  forms: TenantOnboardingFormItem[];
  summary: {
    total: number;
    submittedCount: number;
    verifiedCount: number;
    rejectedCount: number;
    pendingCount: number;
    allSubmitted: boolean;
    allVerified: boolean;
    dashboardUnlocked: boolean;
  };
}

export function TenantVerificationQueue() {
  const { user, showToast, refreshBadges } = useAuth();
  const [entries, setEntries] = useState<TenantVerificationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    try {
      const res = await apiFetch<{ tenants: TenantVerificationEntry[] }>('/api/tenant-onboarding/all');
      setEntries(res.tenants);
      const firstWaiting = res.tenants.find((e) => !e.summary.dashboardUnlocked && e.summary.submittedCount > e.summary.verifiedCount);
      if (firstWaiting) setExpandedId((prev) => prev ?? firstWaiting.tenant.id);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function reviewForm(formId: number, decision: 'Verified' | 'Rejected') {
    let rejection_reason = '';
    if (decision === 'Rejected') {
      const reason = prompt('Reason for returning this tenant form (e.g. blurry ID, missing bank stamp):');
      if (reason === null) return;
      rejection_reason = reason;
    }
    setBusyId(`form-${formId}`);
    try {
      await apiFetch(`/api/tenant-onboarding/${formId}/review`, {
        method: 'PUT',
        body: JSON.stringify({ decision, rejection_reason }),
      });
      showToast(decision === 'Verified' ? 'Tenant form verified & accepted!' : 'Form returned to tenant for re-upload');
      await loadQueue();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function verifyAllSubmitted(tenantId: number, tenantName: string) {
    setBusyId(`all-${tenantId}`);
    try {
      const res = await apiFetch<{ verifiedNow: number; summary: { dashboardUnlocked: boolean } }>(
        `/api/tenant-onboarding/tenant/${tenantId}/verify-all-submitted`,
        { method: 'POST' }
      );
      showToast(
        res.summary.dashboardUnlocked
          ? `Verified & accepted all forms for ${tenantName} — Tenant Dashboard unlocked!`
          : `Verified & accepted ${res.verifiedNow} submitted form(s) for ${tenantName}`
      );
      await loadQueue();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk verification failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  if (loading || entries.length === 0) return null;

  const awaitingCount = entries.filter(
    (e) => e.summary.submittedCount > e.summary.verifiedCount
  ).length;
  const isPrincipal = user?.role === 'agency';

  return (
    <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs overflow-hidden">
      <div className="px-5 py-4 bg-indigo-50/70 border-b border-indigo-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Tenant Onboarding & FICA Verification Queue
            </h3>
            <p className="text-xs text-slate-600">
              {isPrincipal
                ? 'Read-only agency oversight — tenant forms are routed to and verified exclusively by their assigned managing agent.'
                : 'Tenants assigned to your portfolio send their 5 mandatory forms directly to you to verify & accept before unlocking their portal.'}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-100 text-indigo-800 border border-indigo-200">
          {awaitingCount > 0 ? `${awaitingCount} tenant${awaitingCount === 1 ? '' : 's'} awaiting your review` : `${entries.length} tenants tracked`}
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {entries.map((entry) => {
          const isExpanded = expandedId === entry.tenant.id;
          const submittedWaiting = entry.forms.filter((f) => f.status === 'Submitted').length;

          return (
            <div key={entry.tenant.id} className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  onClick={() => setExpandedId(isExpanded ? null : entry.tenant.id)}
                  className="flex items-center gap-3 cursor-pointer min-w-0"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-900 text-indigo-300 flex items-center justify-center text-xs font-extrabold shrink-0">
                    {entry.tenant.avatar_initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{entry.tenant.name}</p>
                      {entry.summary.dashboardUnlocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                          <Unlock className="w-3 h-3" /> Dashboard Unlocked ({entry.summary.verifiedCount}/{entry.summary.total})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800">
                          <Lock className="w-3 h-3" /> Locked • {entry.summary.verifiedCount}/{entry.summary.total} Verified
                        </span>
                      )}
                      {submittedWaiting > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 text-indigo-800">
                          {submittedWaiting} awaiting acceptance
                        </span>
                      )}
                      {entry.assignedAgent && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          <UserCheck className="w-3 h-3 text-emerald-600" /> Agent: {entry.assignedAgent.name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {entry.tenant.unit_label} • {entry.tenant.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {submittedWaiting > 0 && entry.canVerify && (
                    <button
                      onClick={() => verifyAllSubmitted(entry.tenant.id, entry.tenant.name)}
                      disabled={busyId === `all-${entry.tenant.id}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verify & Accept All ({submittedWaiting})
                    </button>
                  )}
                  {submittedWaiting > 0 && !entry.canVerify && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      Awaiting {entry.assignedAgent?.name || 'Assigned Agent'}
                    </span>
                  )}
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : entry.tenant.id)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1"
                  >
                    {isExpanded ? 'Hide Forms' : 'Inspect Forms'}
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                  {entry.forms.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{f.form_title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              f.status === 'Verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : f.status === 'Submitted'
                                ? 'bg-indigo-100 text-indigo-800'
                                : f.status === 'Rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {f.status}
                          </span>
                        </div>
                        {f.file_name ? (
                          <p className="text-slate-600 mt-0.5 flex items-center gap-1.5">
                            <FileCheck2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <code className="font-mono text-[11px]">{f.file_name}</code>
                            {f.reference_note && <span className="text-slate-500">• {f.reference_note}</span>}
                          </p>
                        ) : (
                          <p className="text-slate-400 mt-0.5 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Not submitted by tenant yet
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {f.status === 'Submitted' && entry.canVerify && (
                          <>
                            <button
                              disabled={busyId === `form-${f.id}`}
                              onClick={() => reviewForm(f.id, 'Verified')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verify & Accept
                            </button>
                            <button
                              disabled={busyId === `form-${f.id}`}
                              onClick={() => reviewForm(f.id, 'Rejected')}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          </>
                        )}
                        {f.status === 'Submitted' && !entry.canVerify && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            Sent to {entry.assignedAgent?.name || 'Assigned Agent'}
                          </span>
                        )}
                        {f.status === 'Verified' && (
                          <span className="text-emerald-700 font-semibold text-[11px]">
                            Accepted by {f.verified_by_name || 'Agent'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
