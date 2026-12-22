import React, { useState, useEffect } from 'react';
import {
  Building2, ShieldCheck, KeyRound, Home, ArrowRight, ArrowLeft, Lock,
  Search, AlertCircle, LogIn, Landmark, MapPin, Users, LogOut, Sparkles, HelpCircle,
} from 'lucide-react';
import { apiFetch } from '../api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole, PersonaSummary, AgencySummary } from '../types.ts';

type LoginFlowScreen =
  | 'welcome'           // Screen 0: Welcome -> Part of an Agency vs Looking to Rent Out or Rent
  | 'agency-gate'       // Screen 1A: Agency Staff -> sign into YOUR agency first
  | 'agency-hub'        // Screen 2A: Inside signed-in agency -> Agency Principal or Managing Agent
  | 'staff-signin'      // Screen 3A: Dedicated Principal OR Agent sign-in screen (locked to agency + role)
  | 'client-choice'     // Screen 1B: Rent Out (Landlord) OR Rent (Tenant) — separates them immediately
  | 'client-agency-gate'// Screen 2B: Landlord-only OR Tenant-only -> enter which agency you are with
  | 'client-signin';    // Screen 3B: Dedicated Landlord-only OR Tenant-only sign-in screen (locked to agency + role)

interface PortalMeta {
  id: UserRole;
  label: string;
  portalName: string;
  shortDesc: string;
  longDesc: string;
  accentGradient: string;
  cardBorder: string;
  iconBg: string;
  pillCls: string;
  btnCls: string;
}

const PORTAL_META: Record<UserRole, PortalMeta> = {
  agency: {
    id: 'agency',
    label: 'Agency Principal',
    portalName: 'Agency Principal Portal',
    shortDesc: 'Executive oversight, trust ledger, agent commission splits & agency forms.',
    longDesc: 'Strict Principal-only access. Manage your agency team, commission splits, trust audits, and PPRA settings.',
    accentGradient: 'from-violet-600 to-purple-700',
    cardBorder: 'hover:border-violet-400/70',
    iconBg: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
    pillCls: 'bg-violet-100 text-violet-800 border-violet-200',
    btnCls: 'bg-violet-600 hover:bg-violet-700',
  },
  agent: {
    id: 'agent',
    label: 'Managing Agent',
    portalName: 'Managing Agent Portal',
    shortDesc: 'Dedicated rental agent workspace for assigned homes, leads, viewings & forms.',
    longDesc: 'Individual agent login locked to your agency and your own assigned residential properties, viewing calendar, and verification queue.',
    accentGradient: 'from-emerald-600 to-teal-700',
    cardBorder: 'hover:border-emerald-400/70',
    iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    pillCls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    btnCls: 'bg-emerald-600 hover:bg-emerald-700',
  },
  landlord: {
    id: 'landlord',
    label: 'Landlord',
    portalName: 'Landlord Owner Portal',
    shortDesc: 'Renting out property — track statements, payouts, approvals & owner compliance.',
    longDesc: 'Owner-only portal locked to your managing agency. Complete 5 mandatory FICA & mandate forms verified by your agent before unlocking.',
    accentGradient: 'from-amber-500 to-orange-600',
    cardBorder: 'hover:border-amber-400/70',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    pillCls: 'bg-amber-100 text-amber-800 border-amber-200',
    btnCls: 'bg-amber-600 hover:bg-amber-700',
  },
  tenant: {
    id: 'tenant',
    label: 'Tenant',
    portalName: 'Tenant Portal',
    shortDesc: 'Renting a home — manage rent statements, EFT proofs, lease docs & maintenance.',
    longDesc: 'Tenant-only portal locked to your managing agency. Submit 5 mandatory FICA, affordability & lease forms verified by your agent before unlocking.',
    accentGradient: 'from-indigo-600 to-blue-700',
    cardBorder: 'hover:border-indigo-400/70',
    iconBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
    pillCls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    btnCls: 'bg-indigo-600 hover:bg-indigo-700',
  },
};

function PortalIcon({ role, className = 'w-5 h-5' }: { role: UserRole; className?: string }) {
  if (role === 'agency') return <Landmark className={className} />;
  if (role === 'agent') return <ShieldCheck className={className} />;
  if (role === 'landlord') return <Home className={className} />;
  return <KeyRound className={className} />;
}

export function LoginScreen() {
  const { personas, login, showToast } = useAuth();

  const [screen, setScreen] = useState<LoginFlowScreen>('welcome');
  const [signedInAgency, setSignedInAgency] = useState<AgencySummary | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('agency');

  // Agency Gate Form State (used for both Staff Agency Gate and Landlord/Tenant Agency Gate)
  const [agencyIdentifier, setAgencyIdentifier] = useState('');
  const [agencyPassword, setAgencyPassword] = useState('demo123');
  const [agencySubmitting, setAgencySubmitting] = useState(false);
  const [agencyError, setAgencyError] = useState('');
  const [showDemoHint, setShowDemoHint] = useState(false);

  // Individual Sign-In Form State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPerson, setSelectedPerson] = useState<PersonaSummary | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('demo123');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Scoped personas: ALWAYS strictly filtered by BOTH signedInAgency.id AND activeRole!
  const activePersonas = (() => {
    if ((screen === 'staff-signin' || screen === 'client-signin') && signedInAgency) {
      return personas.filter((p) => (p.agency_id ?? 1) === signedInAgency.id && p.role === activeRole);
    }
    return [];
  })();

  const visiblePersonas = activePersonas.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      (p.entity_name || '').toLowerCase().includes(q) ||
      (p.active_unit_label || '').toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if ((screen !== 'staff-signin' && screen !== 'client-signin') || !signedInAgency) return;
    if (screen === 'client-signin') {
      // Never pre-fill or expose other landlords' or tenants' accounts
      setSelectedPerson(null);
      setEmail('');
      setPassword('');
      setSearchQuery('');
      setErrorMsg('');
      setShowDemoHint(false);
      return;
    }
    const list = personas.filter((p) => (p.agency_id ?? 1) === signedInAgency.id && p.role === activeRole);
    if (list.length > 0) {
      setSelectedPerson(list[0]);
      setEmail(list[0].email);
      setPassword('demo123');
    } else {
      setSelectedPerson(null);
      setEmail('');
      setPassword('demo123');
    }
    setSearchQuery('');
    setErrorMsg('');
  }, [screen, activeRole, signedInAgency, personas]);

  async function handleAgencySignIn(e: React.FormEvent, nextScreen: 'agency-hub' | 'client-signin') {
    e.preventDefault();
    setAgencySubmitting(true);
    setAgencyError('');
    try {
      const res = await apiFetch<{ agency: AgencySummary }>('/api/auth/agency-signin', {
        method: 'POST',
        body: JSON.stringify({ identifier: agencyIdentifier, password: agencyPassword }),
      });
      setSignedInAgency(res.agency);
      setScreen(nextScreen);
      showToast(`Connected to ${res.agency.trading_as}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Agency sign-in failed';
      setAgencyError(msg);
      showToast(msg, 'error');
    } finally {
      setAgencySubmitting(false);
    }
  }

  function handleSelectPerson(person: PersonaSummary) {
    setSelectedPerson(person);
    setEmail(person.email);
    setPassword('demo123');
    setErrorMsg('');
  }

  async function handleUserSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!signedInAgency) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(email, password, activeRole, signedInAgency.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDirectPersonSignIn(person: PersonaSummary) {
    if (!signedInAgency) return;
    setSelectedPerson(person);
    setEmail(person.email);
    setPassword('demo123');
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(person.email, 'demo123', activeRole, signedInAgency.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function resetToWelcome() {
    setSignedInAgency(null);
    setAgencyIdentifier('');
    setAgencyError('');
    setErrorMsg('');
    setShowDemoHint(false);
    setScreen('welcome');
  }

  // ============================================================================
  // SCREEN 0: WELCOME START SCREEN (Agency vs Looking to Rent Out or Rent)
  // ============================================================================
  if (screen === 'welcome') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-tight">Rental Management Cloud</h1>
                <p className="text-[11px] text-slate-400">South African Residential Property &amp; Trust Platform</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
              <Lock className="w-3.5 h-3.5 text-emerald-400" /> PPRA &amp; FICA Ready
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-4xl w-full space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Sparkles className="w-3.5 h-3.5" /> Welcome
              </div>
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                Welcome to Your Residential Rental Platform
              </h2>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                Tell us whether you&apos;re part of an agency or looking to rent out or rent a home.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Path 1: Real Estate Agency */}
              <button
                type="button"
                onClick={() => {
                  setSignedInAgency(null);
                  setAgencyIdentifier('');
                  setAgencyError('');
                  setShowDemoHint(false);
                  setScreen('agency-gate');
                }}
                className="group text-left p-7 sm:p-8 rounded-3xl bg-slate-900 border-2 border-slate-800 hover:border-emerald-400/80 hover:bg-slate-900/90 transition-all flex flex-col justify-between gap-7 shadow-xl"
              >
                <div className="space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center">
                    <Landmark className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                      Agency Principals &amp; Rental Agents
                    </p>
                    <h3 className="mt-1 text-2xl font-extrabold text-white">
                      I&apos;m Part of an Agency
                    </h3>
                    <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                      Sign in to your private agency workspace to manage your residential portfolio, rental agents, viewings, leases, and trust accounting.
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-sm font-extrabold text-emerald-400 group-hover:text-emerald-300">
                  <span>Go to Agency Sign In</span>
                  <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Path 2: Landlord (Rent Out) or Tenant (Rent) */}
              <button
                type="button"
                onClick={() => {
                  setSignedInAgency(null);
                  setAgencyIdentifier('');
                  setAgencyError('');
                  setErrorMsg('');
                  setShowDemoHint(false);
                  setScreen('client-choice');
                }}
                className="group text-left p-7 sm:p-8 rounded-3xl bg-slate-900 border-2 border-slate-800 hover:border-indigo-400/80 hover:bg-slate-900/90 transition-all flex flex-col justify-between gap-7 shadow-xl"
              >
                <div className="space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center">
                    <Home className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-300">
                      Landlords &amp; Tenants
                    </p>
                    <h3 className="mt-1 text-2xl font-extrabold text-white">
                      I&apos;m Looking to Rent Out or Rent
                    </h3>
                    <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                      Choose whether you&apos;re a property owner (Landlord) or a Tenant — each has its own completely separate agency verification &amp; sign-in screen.
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-sm font-extrabold text-indigo-300 group-hover:text-indigo-200">
                  <span>Go to Landlord &amp; Tenant Sign In</span>
                  <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-900 px-6 py-4 text-center text-xs text-slate-500">
          Secure agency-isolated &amp; role-isolated portals • South African Residential Property Management
        </footer>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 1A: AGENCY STAFF — AGENCY WORKSPACE SIGN-IN GATE
  // ============================================================================
  if (screen === 'agency-gate') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={resetToWelcome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Welcome
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold">
              <Landmark className="w-3.5 h-3.5" /> Agency Staff Sign In
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-7 sm:p-8 shadow-2xl space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Lock className="w-3.5 h-3.5" /> Step 1 • Sign In to Your Agency
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
                Agency Workspace Sign In
              </h2>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Enter your agency code or email to open your private agency workspace, then choose{' '}
                <strong className="text-slate-200">Agency Principal</strong> or{' '}
                <strong className="text-slate-200">Managing Agent</strong>.
              </p>
            </div>

            {agencyError && (
              <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-700/60 text-rose-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{agencyError}</span>
              </div>
            )}

            <form onSubmit={(e) => handleAgencySignIn(e, 'agency-hub')} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Agency Code or Agency Email
                </label>
                <input
                  type="text"
                  required
                  value={agencyIdentifier}
                  onChange={(e) => {
                    setAgencyIdentifier(e.target.value);
                    setAgencyError('');
                  }}
                  placeholder="Enter your agency code or email"
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Agency Access Password
                </label>
                <input
                  type="password"
                  required
                  value={agencyPassword}
                  onChange={(e) => {
                    setAgencyPassword(e.target.value);
                    setAgencyError('');
                  }}
                  placeholder="demo123"
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={agencySubmitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50"
              >
                {agencySubmitting ? 'Verifying Agency...' : 'Continue to Agency Workspace'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowDemoHint((v) => !v)}
                className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5 font-semibold"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {showDemoHint ? 'Hide demo agency codes' : 'Need a demo agency code?'}
              </button>
              {showDemoHint && (
                <div className="mt-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-1 font-mono">
                  <p>• Agency 1 code: <span className="text-emerald-300">proppulse</span> (pw: demo123)</p>
                  <p>• Agency 2 code: <span className="text-sky-300">seeff-hermanus</span> (pw: demo123)</p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 2A: AUTHENTICATED AGENCY HUB (ONLY your agency -> Principal OR Agent)
  // ============================================================================
  if (screen === 'agency-hub' && signedInAgency) {
    const staffCount = (role: 'agency' | 'agent') =>
      personas.filter((p) => (p.agency_id ?? 1) === signedInAgency.id && p.role === role).length;
    const isCleanSlate = signedInAgency.property_count === 0;

    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm border ${
                  signedInAgency.id === 2
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {signedInAgency.trading_as.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-extrabold tracking-tight">{signedInAgency.trading_as}</h1>
                  {isCleanSlate && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-500/20 text-sky-300 border border-sky-500/40 inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Clean Slate • 0 Data
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {signedInAgency.headquarters}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetToWelcome}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out of Agency
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-3xl w-full space-y-8">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Lock className="w-3.5 h-3.5" /> {signedInAgency.trading_as} Private Staff Workspace
              </div>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight">
                Welcome to {signedInAgency.trading_as}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Choose your staff portal below. Only registered <strong>{signedInAgency.trading_as}</strong> principals and rental agents can sign in.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              {(['agency', 'agent'] as const).map((role) => {
                const meta = PORTAL_META[role];
                const count = staffCount(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setActiveRole(role);
                      setScreen('staff-signin');
                    }}
                    className={`group text-left p-6 rounded-2xl bg-slate-900 border border-slate-800 ${meta.cardBorder} hover:bg-slate-900/80 transition-all flex flex-col justify-between gap-6 shadow-lg`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${meta.iconBg}`}>
                          <PortalIcon role={role} className="w-6 h-6" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-slate-300 border border-slate-700">
                          {count} {count === 1 ? 'account' : 'accounts'}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-xl font-extrabold text-white">{meta.label}</h3>
                        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{meta.shortDesc}</p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs font-extrabold text-emerald-400 group-hover:text-emerald-300">
                      <span>Sign In as {meta.label}</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-400" /> {signedInAgency.agent_count} Rental Agents
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-amber-400" /> {signedInAgency.property_count} Managed Properties
              </span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 1B: CLIENT CHOICE — RENT OUT (LANDLORD) vs RENT (TENANT)
  // (Immediately separates Landlords and Tenants so they never see each other's sign-in!)
  // ============================================================================
  if (screen === 'client-choice') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={resetToWelcome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Welcome
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs font-bold">
              <Home className="w-3.5 h-3.5" /> Landlord &amp; Tenant Access
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-3xl w-full space-y-8">
            <div className="text-center">
              <h2 className="text-3xl font-extrabold tracking-tight">
                Are You Renting Out a Property or Renting a Home?
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Landlords and Tenants have completely separate sign-in screens — next, you&apos;ll confirm which managing agency you&apos;re with.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              {/* Landlord Only */}
              <button
                type="button"
                onClick={() => {
                  setActiveRole('landlord');
                  setSignedInAgency(null);
                  setAgencyIdentifier('');
                  setAgencyError('');
                  setShowDemoHint(false);
                  setScreen('client-agency-gate');
                }}
                className="group text-left p-6 rounded-2xl bg-slate-900 border-2 border-slate-800 hover:border-amber-400/70 transition-all flex flex-col justify-between gap-6 shadow-lg"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl border bg-amber-500/20 text-amber-300 border-amber-500/30 flex items-center justify-center">
                    <Home className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">Property Owner</p>
                    <h3 className="mt-1 text-xl font-extrabold text-white">I&apos;m a Landlord (Renting Out)</h3>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {PORTAL_META.landlord.shortDesc}
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs font-extrabold text-amber-400 group-hover:text-amber-300">
                  <span>Continue to Landlord Sign In</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Tenant Only */}
              <button
                type="button"
                onClick={() => {
                  setActiveRole('tenant');
                  setSignedInAgency(null);
                  setAgencyIdentifier('');
                  setAgencyError('');
                  setShowDemoHint(false);
                  setScreen('client-agency-gate');
                }}
                className="group text-left p-6 rounded-2xl bg-slate-900 border-2 border-slate-800 hover:border-indigo-400/70 transition-all flex flex-col justify-between gap-6 shadow-lg"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl border bg-indigo-500/20 text-indigo-300 border-indigo-500/30 flex items-center justify-center">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-300">Resident</p>
                    <h3 className="mt-1 text-xl font-extrabold text-white">I&apos;m a Tenant (Renting)</h3>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {PORTAL_META.tenant.shortDesc}
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs font-extrabold text-indigo-300 group-hover:text-indigo-200">
                  <span>Continue to Tenant Sign In</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 2B: LANDLORD-ONLY OR TENANT-ONLY — VERIFY WHICH AGENCY YOU ARE WITH
  // (Never shows PropPulse & Seeff together; never shows Landlord & Tenant together!)
  // ============================================================================
  if (screen === 'client-agency-gate') {
    const meta = PORTAL_META[activeRole];
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setAgencyError('');
                setScreen('client-choice');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold ${meta.iconBg}`}>
              <PortalIcon role={activeRole} className="w-3.5 h-3.5" /> {meta.portalName}
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-7 sm:p-8 shadow-2xl space-y-6">
            <div>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${meta.iconBg}`}>
                <Building2 className="w-3.5 h-3.5" /> Step 1 • Confirm Your Managing Agency
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
                Which Agency Are You With?
              </h2>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Enter your managing agency&apos;s code or name to open the private{' '}
                <strong className="text-slate-200">{meta.label}</strong> sign-in screen for your agency.
              </p>
            </div>

            {agencyError && (
              <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-700/60 text-rose-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{agencyError}</span>
              </div>
            )}

            <form onSubmit={(e) => handleAgencySignIn(e, 'client-signin')} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Your Managing Agency Code or Name
                </label>
                <input
                  type="text"
                  required
                  value={agencyIdentifier}
                  onChange={(e) => {
                    setAgencyIdentifier(e.target.value);
                    setAgencyError('');
                  }}
                  placeholder="Enter your agency code (e.g. proppulse or seeff-hermanus)"
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Agency Portal Access Code
                </label>
                <input
                  type="password"
                  required
                  value={agencyPassword}
                  onChange={(e) => {
                    setAgencyPassword(e.target.value);
                    setAgencyError('');
                  }}
                  placeholder="demo123"
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={agencySubmitting}
                className={`w-full py-3 rounded-xl text-white font-extrabold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 ${meta.btnCls}`}
              >
                {agencySubmitting ? 'Verifying Agency...' : `Continue to ${meta.label} Sign In`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowDemoHint((v) => !v)}
                className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5 font-semibold"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {showDemoHint ? 'Hide demo agency codes' : 'Need a demo agency code?'}
              </button>
              {showDemoHint && (
                <div className="mt-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-1 font-mono">
                  <p>• Agency 1 code: <span className="text-emerald-300">proppulse</span> (pw: demo123)</p>
                  <p>• Agency 2 code: <span className="text-sky-300">seeff-hermanus</span> (pw: demo123)</p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 3B: PRIVATE LANDLORD-ONLY OR TENANT-ONLY SIGN-IN SCREEN
  // (Zero other landlords or tenants are ever displayed — private email + password only!)
  // ============================================================================
  if (screen === 'client-signin') {
    const portalMeta = PORTAL_META[activeRole];
    const isLandlord = activeRole === 'landlord';

    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setShowDemoHint(false);
                setScreen('client-agency-gate');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Change Agency
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {signedInAgency && (
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-white border border-slate-700 inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                  {signedInAgency.trading_as}
                </span>
              )}
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${portalMeta.iconBg}`}>
                <PortalIcon role={portalMeta.id} className="w-3.5 h-3.5" />
                {portalMeta.portalName}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-7 sm:p-8 shadow-2xl space-y-6">
            <div>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-gradient-to-r ${portalMeta.accentGradient} text-white`}>
                <Lock className="w-3.5 h-3.5" /> {signedInAgency?.trading_as} • {portalMeta.label} Sign In
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
                {portalMeta.portalName}
              </h2>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Sign in with your personal <strong className="text-slate-200">{signedInAgency?.trading_as}</strong>{' '}
                <strong className="text-slate-200">{portalMeta.label.toLowerCase()}</strong> email and password.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-700/60 text-rose-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleUserSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Your {portalMeta.label} Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder={`Enter your ${portalMeta.label.toLowerCase()} email...`}
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3 rounded-xl text-white font-extrabold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 ${portalMeta.btnCls}`}
              >
                {submitting ? 'Signing In...' : `Sign In to ${portalMeta.portalName}`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Private POPIA-protected sign-in. Only registered <strong className="text-slate-200">{signedInAgency?.trading_as}</strong>{' '}
                {portalMeta.label.toLowerCase()} accounts can authenticate here.
              </span>
            </div>

            {signedInAgency?.id === 1 && (
              <div className="pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDemoHint((v) => !v)}
                  className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5 font-semibold"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {showDemoHint ? 'Hide demo test login' : 'Need a demo test login?'}
                </button>
                {showDemoHint && (
                  <div className="mt-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-1 font-mono">
                    {isLandlord ? (
                      <>
                        <p>• Verified: <span className="text-emerald-300">sophia@vanzylverified.co.za</span> / demo123</p>
                        <p>• Onboarding gate: <span className="text-amber-300">hendrik@bothatrust.co.za</span> / demo123</p>
                      </>
                    ) : (
                      <>
                        <p>• Verified: <span className="text-emerald-300">liam.oconnor@atlanticdev.co.za</span> / demo123</p>
                        <p>• Onboarding gate: <span className="text-amber-300">thandiwe@mokoenamed.co.za</span> / demo123</p>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 3A: DEDICATED AGENCY STAFF SIGN-IN SCREEN (Principal OR Agent)
  // ============================================================================
  const portalMeta = PORTAL_META[activeRole];
  const isStaff = true;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col lg:flex-row">
      {/* Left: Strictly Scoped Accounts (ONLY signedInAgency + ONLY activeRole) */}
      <div className="lg:w-7/12 p-6 sm:p-10 lg:p-14 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setScreen(isStaff ? 'agency-hub' : 'client-agency-gate')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {isStaff && signedInAgency ? `Back to ${signedInAgency.trading_as}` : 'Change Agency'}
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {signedInAgency && (
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-white border border-slate-700 inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                  {signedInAgency.trading_as}
                </span>
              )}
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${portalMeta.iconBg}`}>
                <PortalIcon role={portalMeta.id} className="w-3.5 h-3.5" />
                {portalMeta.portalName}
              </span>
            </div>
          </div>

          <div className="mt-8">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r ${portalMeta.accentGradient} text-white shadow-xs`}>
              <Lock className="w-3.5 h-3.5" />
              {signedInAgency ? `${signedInAgency.trading_as} • ${portalMeta.label} Only` : portalMeta.portalName}
            </div>
            <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {portalMeta.portalName}
            </h2>
            <p className="mt-2 text-sm text-slate-400 max-w-xl leading-relaxed">
              {portalMeta.longDesc}
            </p>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {signedInAgency ? `${signedInAgency.trading_as} ` : ''}
              {portalMeta.label} Accounts ({activePersonas.length})
            </p>
            {activePersonas.length > 3 && (
              <div className="relative sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${portalMeta.label.toLowerCase()}s...`}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          {visiblePersonas.length === 0 ? (
            <div className="mt-4 p-8 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 text-center space-y-2">
              <p className="text-sm font-bold text-white">
                No {portalMeta.label.toLowerCase()} accounts registered with {signedInAgency?.trading_as} yet
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {signedInAgency?.trading_as} currently has zero {portalMeta.label.toLowerCase()} accounts loaded. Once an agent adds your profile, you can sign in here.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {visiblePersonas.map((p) => {
                const isSelected = selectedPerson?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelectPerson(p)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-slate-800/95 border-emerald-400 ring-1 ring-emerald-400/50'
                        : 'bg-slate-900/90 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-extrabold text-emerald-300 shrink-0">
                        {p.avatar_initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-bold text-white truncate">{p.name}</p>
                          {(p.role === 'agency' || p.role === 'agent') && p.property_count === 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-sky-500/20 text-sky-300 border border-sky-500/40 whitespace-nowrap">
                              Clean Slate • 0 Data
                            </span>
                          )}
                          {(p.role === 'landlord' || p.role === 'tenant') && (
                            Boolean(p.onboarding_verified) ? (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap">
                                All Forms Verified ✓
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40 whitespace-nowrap">
                                Forms Pending
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-[11px] text-emerald-300/90 font-mono truncate">{p.email}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {p.role === 'tenant'
                            ? p.active_unit_label || 'Active Residential Lease'
                            : `${p.entity_name || (signedInAgency?.trading_as ?? '')} • ${p.property_count} props`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800">
                      <span className="text-[10px] font-mono text-slate-500">pw: demo123</span>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDirectPersonSignIn(p);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <LogIn className="w-3 h-3" /> Sign In <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="mt-6 text-xs text-slate-500">
          Strictly locked to <strong className="text-slate-300">{signedInAgency?.trading_as}</strong> •{' '}
          {portalMeta.label} accounts only.
        </p>
      </div>

      {/* Right: Individual Sign-In Form (Locked to signedInAgency.id + activeRole) */}
      <div className="lg:w-5/12 p-8 lg:p-14 flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="w-full max-w-md">
          <div className="flex flex-wrap items-center gap-2">
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${portalMeta.pillCls}`}>
              <Lock className="w-3.5 h-3.5" /> {portalMeta.portalName}
            </div>
            {signedInAgency && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
                {signedInAgency.trading_as}
              </span>
            )}
          </div>

          <h3 className="mt-4 text-2xl font-extrabold text-slate-900">
            {selectedPerson ? `Sign in as ${selectedPerson.name}` : `${signedInAgency?.trading_as || ''} ${portalMeta.label} Sign In`}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Only <strong>{signedInAgency?.trading_as}</strong> <strong>{portalMeta.label}</strong> accounts can sign in here.
            Demo password: <code className="px-1.5 py-0.5 bg-slate-200 rounded text-xs font-mono">demo123</code>.
          </p>

          {errorMsg && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleUserSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {portalMeta.label} Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMsg('');
                }}
                placeholder={`Enter your ${portalMeta.label.toLowerCase()} email...`}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="demo123"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 rounded-xl text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 ${portalMeta.btnCls}`}
            >
              {submitting ? 'Verifying Agency & Portal Access...' : `Sign In as ${portalMeta.label}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-600 space-y-1">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Agency &amp; Role Isolation Active
            </p>
            <p>
              Only <strong>{signedInAgency?.trading_as}</strong> <strong>{portalMeta.label}</strong> accounts are allowed on this screen.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
