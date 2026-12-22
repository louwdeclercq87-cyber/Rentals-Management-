import { useEffect, useState, useCallback } from 'react';
import {
  Building2, Lock, ShieldCheck, CheckCircle2, Clock, Upload, AlertTriangle,
  LogOut, RefreshCw, Phone, Mail, FileCheck2, ArrowRight,
} from 'lucide-react';
import { apiFetch } from '../../api.ts';
import { useAuth } from '../../context/AuthContext.tsx';

export interface LandlordOnboardingFormItem {
  id: number;
  landlord_id: number;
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

interface OnboardingPayload {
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
  assignedAgent: {
    name: string;
    email: string;
    phone: string;
    branch: string;
  } | null;
}

export function LandlordOnboardingGate({ onUnlocked }: { onUnlocked: () => void }) {
  const { user, logout, showToast } = useAuth();
  const [data, setData] = useState<OnboardingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [fileNames, setFileNames] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});

  const loadStatus = useCallback(async (isRefresh = false) => {
    if (isRefresh) setChecking(true);
    else setLoading(true);
    try {
      const res = await apiFetch<OnboardingPayload>('/api/landlord-onboarding/me');
      setData(res);
      if (res.summary.dashboardUnlocked) {
        onUnlocked();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load onboarding forms', 'error');
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, [onUnlocked, showToast]);

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  async function handleSubmitForm(form: LandlordOnboardingFormItem) {
    setSubmittingId(form.id);
    try {
      const res = await apiFetch<{ forms: LandlordOnboardingFormItem[]; summary: OnboardingPayload['summary'] }>(
        '/api/landlord-onboarding/me/submit',
        {
          method: 'POST',
          body: JSON.stringify({
            form_id: form.id,
            file_name: fileNames[form.id] || `${form.form_key}.pdf`,
            reference_note: notes[form.id] || '',
          }),
        }
      );
      setData((prev) => (prev ? { ...prev, forms: res.forms, summary: res.summary } : prev));
      showToast(
        `Submitted "${form.form_title}" — sent to ${data?.assignedAgent?.name || 'your assigned agent'} for verification & acceptance.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed', 'error');
    } finally {
      setSubmittingId(null);
    }
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
        Checking landlord verification status...
      </div>
    );
  }

  const { forms, summary, assignedAgent } = data;
  const submittedPct = summary.total > 0 ? Math.round((summary.submittedCount / summary.total) * 100) : 0;
  const verifiedPct = summary.total > 0 ? Math.round((summary.verifiedCount / summary.total) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight">PropPulse SA — Landlord Verification Gate</p>
              <p className="text-[11px] text-amber-300 font-semibold">
                {user?.name} ({user?.entity_name || user?.email})
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-950 hover:text-rose-200 border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Hero Gate Banner */}
        <section className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 text-white rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-extrabold">
            <Lock className="w-3.5 h-3.5" /> Landlord Dashboard Locked Until Forms Are Verified
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Complete &amp; Verify Your Required Landlord Forms
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Before you can access your Landlord Owner Dashboard, South African PPRA &amp; FICA regulations require all <strong>{summary.total} mandatory forms</strong> below to be submitted and verified &amp; accepted by your assigned agent{assignedAgent ? <> (<strong>{assignedAgent.name}</strong>, {assignedAgent.branch})</> : ''}.
          </p>

          {/* 3-Step Visual Progress */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className={`p-3.5 rounded-2xl border ${summary.allSubmitted ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100' : 'bg-white/10 border-white/20 text-white'}`}>
              <p className="font-extrabold flex items-center gap-1.5">
                {summary.allSubmitted ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Upload className="w-4 h-4 text-amber-300" />}
                1. Submit All Forms ({summary.submittedCount}/{summary.total})
              </p>
              <p className="text-[11px] opacity-80 mt-1">
                {summary.allSubmitted ? 'All required forms submitted!' : 'Upload each required form below.'}
              </p>
            </div>
            <div className={`p-3.5 rounded-2xl border ${summary.allVerified ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100' : summary.allSubmitted ? 'bg-amber-500/20 border-amber-400/40 text-amber-100' : 'bg-white/5 border-white/10 text-slate-300'}`}>
              <p className="font-extrabold flex items-center gap-1.5">
                {summary.allVerified ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Clock className="w-4 h-4 text-amber-300" />}
                2. Agency Verification ({summary.verifiedCount}/{summary.total})
              </p>
              <p className="text-[11px] opacity-80 mt-1">
                {summary.allVerified ? 'All forms verified!' : 'Agent / Principal reviews & verifies each form.'}
              </p>
            </div>
            <div className={`p-3.5 rounded-2xl border ${summary.dashboardUnlocked ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-white/5 border-white/10 text-slate-400'}`}>
              <p className="font-extrabold flex items-center gap-1.5">
                {summary.dashboardUnlocked ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                3. Landlord Dashboard
              </p>
              <p className="text-[11px] opacity-80 mt-1">
                {summary.dashboardUnlocked ? 'Unlocked — ready to enter!' : 'Unlocks automatically once 100% verified.'}
              </p>
            </div>
          </div>
        </section>

        {/* Status Bar: Submitted vs Verified */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-amber-600" />
                Verification Progress: {summary.verifiedCount} of {summary.total} Verified
              </p>
              <p className="text-xs text-slate-500">
                Submitted: <strong>{summary.submittedCount}/{summary.total}</strong> ({submittedPct}%) • Verified: <strong>{summary.verifiedCount}/{summary.total}</strong> ({verifiedPct}%)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={checking}
                onClick={() => loadStatus(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                Check Verification Status
              </button>
              {summary.dashboardUnlocked && (
                <button
                  type="button"
                  onClick={onUnlocked}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs"
                >
                  Enter Landlord Dashboard <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
            <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${verifiedPct}%` }} />
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${Math.max(0, submittedPct - verifiedPct)}%` }}
            />
          </div>
          {summary.allSubmitted && !summary.allVerified && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>All {summary.total} forms sent to {assignedAgent?.name || 'your assigned agent'}!</strong> Your agent must verify and accept each submitted form before your Landlord Dashboard unlocks. Once accepted, click <strong>Check Verification Status</strong> (or sign back in) to enter.
                </span>
              </div>
              {assignedAgent && (
                <div className="flex items-center gap-3 text-[11px] font-semibold text-amber-900 shrink-0">
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {assignedAgent.phone}</span>
                  <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {assignedAgent.email}</span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Required Forms Checklist */}
        <section className="space-y-3">
          {forms.map((form, idx) => {
            const isVerified = form.status === 'Verified';
            const isSubmitted = form.status === 'Submitted';
            const isRejected = form.status === 'Rejected';
            const isBusy = submittingId === form.id;

            return (
              <div
                key={form.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs space-y-3 transition-all ${
                  isVerified
                    ? 'border-emerald-300 bg-emerald-50/30'
                    : isRejected
                    ? 'border-rose-300 bg-rose-50/30'
                    : isSubmitted
                    ? 'border-amber-300 bg-amber-50/20'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                        isVerified
                          ? 'bg-emerald-600 text-white'
                          : isSubmitted
                          ? 'bg-amber-500 text-white'
                          : isRejected
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isVerified ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900">{form.form_title}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            isVerified
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : isSubmitted
                              ? 'bg-amber-100 text-amber-900 border-amber-200'
                              : isRejected
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {isVerified
                            ? 'Verified ✓'
                            : isSubmitted
                            ? 'Submitted — Awaiting Verification'
                            : isRejected
                            ? 'Rejected — Re-upload Required'
                            : 'Required'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{form.description}</p>
                      {form.file_name && (
                        <p className="text-[11px] text-slate-500 font-mono">
                          File: <strong>{form.file_name}</strong>
                          {form.verified_by_name && isVerified ? ` • Verified by ${form.verified_by_name}` : ''}
                        </p>
                      )}
                      {isRejected && form.rejection_reason && (
                        <p className="text-xs text-rose-700 font-semibold flex items-center gap-1.5 pt-0.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Rejection Note ({form.verified_by_name}): {form.rejection_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  {!isVerified && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <label className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer text-center">
                        {fileNames[form.id] ? fileNames[form.id].slice(0, 22) : form.file_name ? 'Replace File' : 'Choose File'}
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setFileNames((prev) => ({ ...prev, [form.id]: f.name }));
                            }
                          }}
                        />
                      </label>
                      <input
                        value={notes[form.id] ?? form.reference_note ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [form.id]: e.target.value }))}
                        placeholder="Ref / note (optional)"
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:w-40"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSubmitForm(form)}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {isBusy ? 'Submitting...' : isSubmitted ? 'Re-submit' : 'Submit Form'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
