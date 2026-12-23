import React, { useEffect, useState } from 'react';
import {
  Building2, ShieldCheck, CheckCircle2, AlertCircle, Lock, ArrowRight,
  MapPin, Mail, Phone, FileBadge, Sparkles,
} from 'lucide-react';
import { apiFetch, formatZAR } from '../../api.ts';
import { useAuth } from '../../context/AuthContext.tsx';

interface AgentInviteDetails {
  id: number;
  token: string;
  agency_id: number;
  agency_name: string;
  trading_as: string;
  headquarters: string;
  invited_by_name: string;
  agent_name: string;
  agent_email: string;
  branch: string;
  agent_split_pct: number;
  monthly_target: number;
  status: 'Pending' | 'Accepted' | 'Revoked';
  created_at: string;
  accepted_at: string;
}

export function AgentInviteSignupView({
  token,
  onSignedUp,
  onExitToLogin,
}: {
  token: string;
  onSignedUp: (sessionToken: string) => Promise<void>;
  onExitToLogin: () => void;
}) {
  const { showToast } = useAuth();
  const [invite, setInvite] = useState<AgentInviteDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [ffcNumber, setFfcNumber] = useState('');
  const [ffcExpiry, setFfcExpiry] = useState('2027-12-31');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ invitation: AgentInviteDetails }>(`/api/agent-invites/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!cancelled) {
          setInvite(res.invitation);
          setName(res.invitation.agent_name || '');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Invitation link is invalid or expired.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError('');
    if (password.length < 4) {
      setSubmitError('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: { id: number; name: string }; token: string; agency: { trading_as: string } }>(
        `/api/agent-invites/${encodeURIComponent(token)}/signup`,
        {
          method: 'POST',
          body: JSON.stringify({
            name,
            phone,
            ffc_number: ffcNumber,
            ffc_expiry_date: ffcExpiry,
            password,
          }),
        }
      );
      showToast(`Welcome to ${res.agency.trading_as}, ${res.user.name}! Your agent account is live.`, 'success');
      await onSignedUp(res.token);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to complete agent sign-up';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
        Validating your agency invitation link...
      </div>
    );
  }

  if (loadError || !invite) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold">Invitation Link Unavailable</h2>
          <p className="text-sm text-slate-400">{loadError || 'This invitation link could not be found.'}</p>
          <button
            type="button"
            onClick={onExitToLogin}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            Go to Sign In <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (invite.status !== 'Pending') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto border ${
            invite.status === 'Accepted'
              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
              : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
          }`}>
            {invite.status === 'Accepted' ? <CheckCircle2 className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
          </div>
          <h2 className="text-xl font-extrabold">
            {invite.status === 'Accepted' ? 'Invitation Already Accepted' : 'Invitation Revoked'}
          </h2>
          <p className="text-sm text-slate-400">
            {invite.status === 'Accepted'
              ? `Your ${invite.trading_as} agent account (${invite.agent_email}) is already active. Please sign in through the Agency Portal.`
              : `This invitation to join ${invite.trading_as} was revoked by the Agency Principal.`}
          </p>
          <button
            type="button"
            onClick={onExitToLogin}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            Go to Sign In <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight">{invite.trading_as}</h1>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {invite.headquarters || invite.branch}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitToLogin}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300"
          >
            Already have an account? Sign In
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-7 sm:p-9 shadow-2xl space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <Sparkles className="w-3.5 h-3.5" /> Official Rental Agent Invitation
            </div>
            <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight">
              Join {invite.trading_as} as a Rental Agent
            </h2>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              <strong className="text-slate-200">{invite.invited_by_name}</strong> invited you to create your dedicated{' '}
              <strong className="text-slate-200">{invite.trading_as}</strong> managing agent account.
            </p>
          </div>

          {/* Pre-configured Agency Terms */}
          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Branch</p>
              <p className="font-bold text-white mt-0.5">{invite.branch || 'Main Branch'}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Commission Split</p>
              <p className="font-bold text-emerald-400 mt-0.5">{invite.agent_split_pct}%</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Monthly Target</p>
              <p className="font-bold text-white mt-0.5">{formatZAR(invite.monthly_target)}</p>
            </div>
          </div>

          {submitError && (
            <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-700/60 text-rose-200 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Invited Email (Locked)
                </label>
                <div className="w-full px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950/60 text-sm text-emerald-300 font-mono flex items-center gap-2 truncate">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{invite.agent_email}</span>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+27 82 ..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  PPRA FFC Number
                </label>
                <div className="relative">
                  <FileBadge className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={ffcNumber}
                    onChange={(e) => setFfcNumber(e.target.value)}
                    placeholder="FFC-2026-..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  FFC Expiry
                </label>
                <input
                  type="date"
                  value={ffcExpiry}
                  onChange={(e) => setFfcExpiry(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Create Password *
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 4 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              {submitting ? 'Creating Your Agent Account...' : `Complete Sign Up & Enter ${invite.trading_as}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            Your account will be strictly scoped to <strong>{invite.trading_as}</strong> with your own private portfolio &amp; forms vault.
          </p>
        </div>
      </main>
    </div>
  );
}
