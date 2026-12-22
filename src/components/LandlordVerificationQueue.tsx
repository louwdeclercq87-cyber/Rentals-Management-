import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, CheckCircle2, XCircle, Clock, FileCheck2, CheckCheck } from 'lucide-react';
import { apiFetch } from '../api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { LandlordOnboardingFormItem } from '../views/landlord/LandlordOnboardingGate.tsx';

interface LandlordVerificationEntry {
  landlord: {
    id: number;
    name: string;
    email: string;
    phone: string;
    entity_name: string;
    fica_status: string;
  };
  assignedAgent?: {
    id: number;
    name: string;
    branch: string;
  } | null;
  canVerify?: boolean;
  forms: LandlordOnboardingFormItem[];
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

export function LandlordVerificationQueue({ compact = false }: { compact?: boolean }) {
  const { showToast } = useAuth();
  const [items, setItems] = useState<LandlordVerificationEntry[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadQueue = useCallback(async () => {
    try {
      const res = await apiFetch<{ landlords: LandlordVerificationEntry[] }>('/api/landlord-onboarding/all');
      setItems(res.landlords || []);
    } catch {
      // ignore if role lacks access
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function handleReview(formId: number, status: 'Verified' | 'Rejected') {
    let rejection_reason = '';
    if (status === 'Rejected') {
      const input = prompt('Reason for rejecting this form (shown to the landlord):', 'Document is unclear — please upload a certified copy.');
      if (input === null) return;
      rejection_reason = input;
    }
    try {
      await apiFetch(`/api/landlord-onboarding/${formId}/review`, {
        method: 'PUT',
        body: JSON.stringify({ status, rejection_reason }),
      });
      showToast(status === 'Verified' ? 'Landlord form verified!' : 'Form rejected & landlord notified.');
      await loadQueue();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed', 'error');
    }
  }

  async function handleVerifyAll(landlordId: number, landlordName: string) {
    try {
      const res = await apiFetch<{ verifiedNow: number; summary: { dashboardUnlocked: boolean } }>(
        `/api/landlord-onboarding/landlord/${landlordId}/verify-all-submitted`,
        { method: 'POST' }
      );
      showToast(
        res.summary.dashboardUnlocked
          ? `Verified ${res.verifiedNow} form(s) — ${landlordName}'s Landlord Dashboard is now UNLOCKED!`
          : `Verified ${res.verifiedNow} submitted form(s) for ${landlordName}.`
      );
      await loadQueue();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed', 'error');
    }
  }

  if (loading || items.length === 0) return null;

  const awaitingReviewCount = items.reduce(
    (sum, entry) => sum + entry.forms.filter((f) => f.status === 'Submitted').length,
    0
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            Landlord Onboarding Form Verifications
            {awaitingReviewCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                {awaitingReviewCount} awaiting review
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Submitted landlord forms are sent directly to the assigned agent who brought in the landlord. That agent must verify and accept all 5 forms to unlock the landlord’s dashboard.
          </p>
        </div>
      </div>

      <div className={`space-y-2.5 ${compact ? 'max-h-80 overflow-y-auto pr-1' : ''}`}>
        {items.map(({ landlord, assignedAgent, canVerify, forms, summary }) => {
          const submittedWaiting = forms.filter((f) => f.status === 'Submitted').length;
          const isExpanded = expandedId === landlord.id || submittedWaiting > 0;

          return (
            <div key={landlord.id} className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <div
                onClick={() => setExpandedId((prev) => (prev === landlord.id ? null : landlord.id))}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 flex items-center gap-2 flex-wrap">
                    <span>{landlord.name}</span>
                    {landlord.entity_name && <span className="text-slate-500 font-medium">({landlord.entity_name})</span>}
                    {summary.dashboardUnlocked ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                        Dashboard Unlocked ✓
                      </span>
                    ) : submittedWaiting > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                        {submittedWaiting} Ready to Verify
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                        Locked ({summary.verifiedCount}/{summary.total} Verified)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Submitted: {summary.submittedCount}/{summary.total} • Verified &amp; Accepted: {summary.verifiedCount}/{summary.total}
                    {assignedAgent ? ` • Assigned Agent: ${assignedAgent.name} (${assignedAgent.branch})` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canVerify && submittedWaiting > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleVerifyAll(landlord.id, landlord.name);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Verify &amp; Accept All ({submittedWaiting})
                    </button>
                  )}
                  {!canVerify && submittedWaiting > 0 && assignedAgent && (
                    <span className="px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-800 text-[11px] font-bold">
                      Awaiting {assignedAgent.name}
                    </span>
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="divide-y divide-slate-200/70 border-t border-slate-200 bg-white">
                  {forms.map((f) => (
                    <div key={f.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 flex items-center gap-1.5">
                          <FileCheck2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{f.form_title}</span>
                        </p>
                        {f.file_name ? (
                          <p className="text-[11px] text-slate-500 font-mono pl-5">
                            {f.file_name} {f.reference_note ? `— ${f.reference_note}` : ''}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic pl-5">Not yet submitted by landlord</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {f.status === 'Verified' ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Verified &amp; Accepted
                          </span>
                        ) : f.status === 'Submitted' && canVerify ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReview(f.id, 'Verified')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Verify &amp; Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(f.id, 'Rejected')}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                          </>
                        ) : f.status === 'Submitted' ? (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                            Sent to {assignedAgent?.name || 'Agent'}
                          </span>
                        ) : f.status === 'Rejected' ? (
                          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-bold">
                            Rejected
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Pending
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
