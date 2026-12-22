import { useEffect, useState, useCallback } from 'react';
import {
  Building2, Lock, ShieldCheck, CheckCircle2, Clock, Upload, AlertTriangle,
  LogOut, RefreshCw, Phone, Mail, FileCheck2, ArrowRight,
} from 'lucide-react';
import { apiFetch } from '../../api.ts';
import { useAuth } from '../../context/AuthContext.tsx';

export interface TenantOnboardingFormItem {
  id: number;
  tenant_id: number;
  form_key: string;
  form_title: string;
  description: string;
  file_name: string;
  reference_note: string;
  status: 'Pending' | 'Submitted' | 'Verified' | 'Rejected';
  verified_by_name: string;
  rejection_reason: string;
  submitted_at: string;
  verified_at: string;
}

interface TenantOnboardingPayload {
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
  assignedAgent: {
    id: number;
    name: string;
    email: string;
    phone: string;
    branch: string;
  } | null;
}

export function TenantOnboardingGate({ onUnlocked }: { onUnlocked: () => void }) {
  const { user, logout, showToast } = useAuth();
  const [data, setData] = useState<TenantOnboardingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [fileNames, setFileNames] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});

  const loadStatus = useCallback(async (isRefresh = false) => {
    if (isRefresh) setChecking(true);
    else setLoading(true);
    try {
      const res = await apiFetch<TenantOnboardingPayload>('/api/tenant-onboarding/me');
      setData(res);
      if (res.summary.dashboardUnlocked) {
        onUnlocked();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load tenant onboarding status', 'error');
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, [onUnlocked, showToast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  async function submitForm(form: TenantOnboardingFormItem) {
    const fileName = (fileNames[form.id] || '').trim() || `${form.form_key}_${(user?.name || 'tenant').replace(/\s+/g, '_')}.pdf`;
    setSubmittingId(form.id);
    try {
      const res = await apiFetch<TenantOnboardingPayload & { routedToAgent?: { name: string } | null }>('/api/tenant-onboarding/me/submit', {
        method: 'POST',
        body: JSON.stringify({
          form_id: form.id,
          file_name: fileName,
          reference_note: notes[form.id] || '',
        }),
      });
      setData((prev) => (prev ? { ...prev, forms: res.forms, summary: res.summary } : res));
      const agentLabel = res.routedToAgent?.name || data?.assignedAgent?.name || 'your managing agent';
      showToast(`Sent "${form.form_title}" to ${agentLabel} for verification & acceptance`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed', 'error');
    } finally {
      setSubmittingId(null);
    }
  }

  async function submitAllRemaining() {
    if (!data) return;
    const toSubmit = data.forms.filter((f) => f.status === 'Pending' || f.status === 'Rejected');
    if (toSubmit.length === 0) return;
    for (const f of toSubmit) {
      await submitForm(f);
    }
    const agentLabel = data.assignedAgent?.name || 'your managing agent';
    showToast(`All ${toSubmit.length} forms sent to ${agentLabel} for verification & acceptance.`);
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
        Loading Tenant Onboarding & FICA Checklist...
      </div>
    );
  }

  const { forms, summary, assignedAgent } = data;
  const pctSubmitted = Math.round((summary.submittedCount / Math.max(1, summary.total)) * 100);
  const pctVerified = Math.round((summary.verifiedCount / Math.max(1, summary.total)) * 100);
  const hasUnsubmitted = summary.pendingCount > 0 || summary.rejectedCount > 0;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Lock Banner */}
      <header className="bg-slate-950 text-white border-b border-slate-800 px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight">PropPulse SA</h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Tenant Verification Gate
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Signed in as <strong className="text-white">{user?.name}</strong> ({user?.email})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadStatus(true)}
              disabled={checking}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              Check Verification Status
            </button>
            <button
              onClick={logout}
              className="px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-xs font-bold text-rose-200 flex items-center gap-1.5 border border-rose-500/30"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Gate Explanation Card */}
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Complete & Verify Your Tenant Forms to Unlock Your Portal
                </h2>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  Before accessing your Tenant Dashboard (rent statements, lease documents, inspections & maintenance), all{' '}
                  <strong>{summary.total} mandatory FICA, affordability & lease forms</strong> must be submitted and{' '}
                  <strong>verified & accepted by your managing agent{assignedAgent ? ` (${assignedAgent.name})` : ''}</strong>.
                </p>
              </div>
            </div>

            {hasUnsubmitted && (
              <button
                onClick={submitAllRemaining}
                disabled={submittingId !== null}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shrink-0 disabled:opacity-50"
              >
                <Upload className="w-4 h-4" /> Submit All Remaining Forms
              </button>
            )}
          </div>

          {/* Progress Bars */}
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-slate-700">Step 1: Forms Submitted</span>
                <span className="text-indigo-700">
                  {summary.submittedCount} / {summary.total} ({pctSubmitted}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full bg-indigo-500 transition-all" style={{ width: `${pctSubmitted}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-slate-700">Step 2: Agent Verification & Acceptance</span>
                <span className="text-emerald-700">
                  {summary.verifiedCount} / {summary.total} ({pctVerified}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pctVerified}%` }} />
              </div>
            </div>
          </div>

          {/* Status Banner */}
          {summary.allSubmitted && !summary.allVerified && (
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-xs text-indigo-900">
                  <p className="font-extrabold">
                    All {summary.total} forms submitted — awaiting verification & acceptance by{' '}
                    {assignedAgent ? assignedAgent.name : 'your managing agent'}
                  </p>
                  <p className="mt-0.5 text-indigo-800">
                    Your forms have been routed directly to your managing agent&apos;s inbox and verification queue.
                    Once they verify & accept all {summary.total} forms, click <strong>Check Verification Status</strong> to unlock your dashboard.
                  </p>
                </div>
              </div>
              <button
                onClick={() => loadStatus(true)}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
              >
                Check Now <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {summary.rejectedCount > 0 && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">
                  {summary.rejectedCount} form{summary.rejectedCount === 1 ? '' : 's'} returned for correction
                </p>
                <p className="mt-0.5">Please review the rejection note below and re-submit the corrected document.</p>
              </div>
            </div>
          )}
        </div>

        {/* Forms Checklist */}
        <div className="space-y-3">
          {forms.map((form, idx) => {
            const isVerified = form.status === 'Verified';
            const isSubmitted = form.status === 'Submitted';
            const isRejected = form.status === 'Rejected';
            const canSubmit = form.status === 'Pending' || form.status === 'Rejected';

            return (
              <div
                key={form.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs transition-all ${
                  isVerified
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : isRejected
                    ? 'border-rose-300 bg-rose-50/20'
                    : isSubmitted
                    ? 'border-indigo-200 bg-indigo-50/20'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 ${
                        isVerified
                          ? 'bg-emerald-600 text-white'
                          : isRejected
                          ? 'bg-rose-600 text-white'
                          : isSubmitted
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isVerified ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900">{form.form_title}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            isVerified
                              ? 'bg-emerald-100 text-emerald-800'
                              : isRejected
                              ? 'bg-rose-100 text-rose-800'
                              : isSubmitted
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isVerified
                            ? 'Verified & Accepted ✓'
                            : isRejected
                            ? 'Returned — Re-upload Required'
                            : isSubmitted
                            ? `Sent to ${assignedAgent?.name || 'Agent'} — Pending Review`
                            : 'Required — Not Yet Submitted'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{form.description}</p>

                      {form.file_name && (
                        <p className="text-xs text-slate-700 mt-2 flex items-center gap-1.5 font-medium">
                          <FileCheck2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Submitted file: </span>
                          <code className="px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-mono">{form.file_name}</code>
                          {form.reference_note && <span className="text-slate-500">• {form.reference_note}</span>}
                        </p>
                      )}

                      {isVerified && form.verified_by_name && (
                        <p className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Verified & accepted by {form.verified_by_name}
                        </p>
                      )}

                      {isRejected && form.rejection_reason && (
                        <p className="text-xs text-rose-700 font-semibold mt-2 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg">
                          Agent note: {form.rejection_reason}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {canSubmit && (
                  <div className="mt-4 pt-4 border-t border-slate-100 grid sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Attach PDF / Document File
                      </label>
                      <input
                        type="file"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setFileNames((prev) => ({ ...prev, [form.id]: f.name }));
                        }}
                        className="block w-full text-xs text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-100 file:text-indigo-800 hover:file:bg-indigo-200 cursor-pointer"
                      />
                      <input
                        value={fileNames[form.id] || ''}
                        onChange={(e) => setFileNames((prev) => ({ ...prev, [form.id]: e.target.value }))}
                        placeholder={`${form.form_key}_${(user?.name || 'tenant').replace(/\s+/g, '_')}.pdf`}
                        className="mt-1.5 w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Reference / Note (optional)
                      </label>
                      <input
                        value={notes[form.id] || ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [form.id]: e.target.value }))}
                        placeholder="e.g. Employer HR ref / certified copy"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        disabled={submittingId === form.id}
                        onClick={() => submitForm(form)}
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {submittingId === form.id ? 'Sending...' : isRejected ? 'Re-Submit Form' : 'Send to Agent'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Assigned Agent Contact Footer */}
        {assignedAgent && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              <p className="font-bold text-slate-900">Your Managing Agent (Receives & Verifies Your Forms)</p>
              <p>
                <strong>{assignedAgent.name}</strong> • {assignedAgent.branch} — will verify & accept your submitted forms to unlock your dashboard.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-medium">
              <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-400" /> {assignedAgent.email}</span>
              <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" /> {assignedAgent.phone}</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
