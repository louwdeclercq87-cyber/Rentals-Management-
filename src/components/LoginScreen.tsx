import React, { useState, useEffect } from 'react';
import {
  Building2, ShieldCheck, KeyRound, Home, ArrowRight, ArrowLeft, Lock,
  Search, AlertCircle, LogIn, Landmark, MapPin, Users, CheckCircle2, Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole, PersonaSummary } from '../types.ts';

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

const PORTALS: PortalMeta[] = [
  {
    id: 'agency',
    label: 'Agency Principal',
    portalName: 'Agency Principal Portal',
    shortDesc: 'Executive oversight, trust ledger, agent commission splits & agency forms.',
    longDesc: 'Strict Principal-only access. View agency-wide KPIs, agent performance summaries, PPRA compliance & agency-level settings.',
    accentGradient: 'from-violet-600 to-purple-700',
    cardBorder: 'hover:border-violet-400/70',
    iconBg: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
    pillCls: 'bg-violet-100 text-violet-800 border-violet-200',
    btnCls: 'bg-violet-600 hover:bg-violet-700',
  },
  {
    id: 'agent',
    label: 'Managing Agent',
    portalName: 'Managing Agent Portal',
    shortDesc: 'Dedicated rental agent workspace for assigned homes, leads, viewings & forms.',
    longDesc: 'Individual agent login locked to your agency and your own assigned residential portfolio, viewing calendar, and verification queue.',
    accentGradient: 'from-emerald-600 to-teal-700',
    cardBorder: 'hover:border-emerald-400/70',
    iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    pillCls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    btnCls: 'bg-emerald-600 hover:bg-emerald-700',
  },
  {
    id: 'landlord',
    label: 'Landlord',
    portalName: 'Landlord Owner Portal',
    shortDesc: 'Owner dashboard for properties, rental statements, payouts & maintenance approvals.',
    longDesc: 'Owner-only portal. New landlords complete their 5 mandatory FICA & mandate forms for managing agent verification before unlocking.',
    accentGradient: 'from-amber-500 to-orange-600',
    cardBorder: 'hover:border-amber-400/70',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    pillCls: 'bg-amber-100 text-amber-800 border-amber-200',
    btnCls: 'bg-amber-600 hover:bg-amber-700',
  },
  {
    id: 'tenant',
    label: 'Tenant',
    portalName: 'Tenant Portal',
    shortDesc: 'Resident hub for rent statements, EFT proofs, lease docs & maintenance.',
    longDesc: 'Tenant-only portal. New tenants submit their 5 mandatory FICA, affordability & lease forms for managing agent verification before unlocking.',
    accentGradient: 'from-indigo-600 to-blue-700',
    cardBorder: 'hover:border-indigo-400/70',
    iconBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
    pillCls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    btnCls: 'bg-indigo-600 hover:bg-indigo-700',
  },
];

function PortalIcon({ role, className = 'w-5 h-5' }: { role: UserRole; className?: string }) {
  if (role === 'agency') return <Landmark className={className} />;
  if (role === 'agent') return <ShieldCheck className={className} />;
  if (role === 'landlord') return <Home className={className} />;
  return <KeyRound className={className} />;
}

export function LoginScreen() {
  const { personas, agencies, login, showToast } = useAuth();

  // Step 1: Select Agency (PropPulse SA id=1 or Seeff Hermanus id=2)
  const [selectedAgencyId, setSelectedAgencyId] = useState<number>(1);
  // Step 2: Select one of the 4 portals -> opens its own dedicated full-page sign-in screen
  const [activePortal, setActivePortal] = useState<UserRole | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPerson, setSelectedPerson] = useState<PersonaSummary | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('demo123');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const activeAgency = agencies.find((a) => a.id === selectedAgencyId) || {
    id: selectedAgencyId,
    agency_name: selectedAgencyId === 2 ? 'Seeff Properties Hermanus (Pty) Ltd' : 'PropPulse Property Management (Pty) Ltd',
    trading_as: selectedAgencyId === 2 ? 'Seeff Hermanus' : 'PropPulse SA',
    headquarters: selectedAgencyId === 2 ? 'Hermanus, Overberg, Western Cape' : 'Cape Town & Johannesburg',
    principal_email: selectedAgencyId === 2 ? 'principal@seeffhermanus.co.za' : 'pieter@proppulse.co.za',
    agent_count: selectedAgencyId === 2 ? 5 : 3,
    property_count: selectedAgencyId === 2 ? 0 : 9,
  };

  const agencyPersonas = personas.filter((p) => (p.agency_id ?? 1) === selectedAgencyId);
  const portalPersonas = activePortal ? agencyPersonas.filter((p) => p.role === activePortal) : [];
  const visiblePersonas = portalPersonas.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      (p.entity_name || '').toLowerCase().includes(q) ||
      (p.active_unit_label || '').toLowerCase().includes(q)
    );
  });

  // When entering a dedicated portal screen, pre-select the first account for that agency & role
  useEffect(() => {
    if (!activePortal) return;
    const list = personas.filter((p) => (p.agency_id ?? 1) === selectedAgencyId && p.role === activePortal);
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
  }, [activePortal, selectedAgencyId, personas]);

  function openPortalScreen(role: UserRole) {
    setActivePortal(role);
  }

  function backToLauncher() {
    setActivePortal(null);
    setErrorMsg('');
    setSearchQuery('');
  }

  function handleSelectPerson(person: PersonaSummary) {
    setSelectedPerson(person);
    setEmail(person.email);
    setPassword('demo123');
    setErrorMsg('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activePortal) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(email, password, activePortal, selectedAgencyId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDirectPersonSignIn(person: PersonaSummary) {
    if (!activePortal) return;
    setSelectedPerson(person);
    setEmail(person.email);
    setPassword('demo123');
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(person.email, 'demo123', activePortal, selectedAgencyId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  // ============================================================================
  // SCREEN A: AGENCY & PORTAL LAUNCHER (Select Agency -> Choose 1 of 4 Portals)
  // ============================================================================
  if (!activePortal) {
    const agencyList = agencies.length > 0 ? agencies : [
      { id: 1, agency_name: 'PropPulse Property Management (Pty) Ltd', trading_as: 'PropPulse SA', headquarters: 'Cape Town & Johannesburg', principal_email: 'pieter@proppulse.co.za', agent_count: 3, property_count: 9 },
      { id: 2, agency_name: 'Seeff Properties Hermanus (Pty) Ltd', trading_as: 'Seeff Hermanus', headquarters: 'Hermanus, Overberg, Western Cape', principal_email: 'principal@seeffhermanus.co.za', agent_count: 5, property_count: 0 },
    ];

    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col">
        {/* Top Brand Bar */}
        <header className="border-b border-slate-800/80 px-6 py-4">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight">PropPulse SA</h1>
                <p className="text-[11px] text-slate-400">Multi-Agency Residential Rental &amp; Trust Platform</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Strict Agency &amp; Role Portal Isolation</span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 space-y-10">
          {/* Hero Title */}
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Select Your Agency &amp; Sign-In Portal
            </h2>
            <p className="mt-2.5 text-sm text-slate-400">
              Each agency is completely isolated and each of the 4 portals has its own dedicated sign-in screen.
              Accounts can only sign in to their own agency and portal role.
            </p>
          </div>

          {/* STEP 1: Choose Agency (2 Separate Agencies) */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center justify-center text-[11px]">
                1
              </span>
              <span>Choose Your Real Estate Agency</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {agencyList.map((ag) => {
                const isSelected = ag.id === selectedAgencyId;
                const isCleanSlate = ag.property_count === 0;
                const agUsers = personas.filter((p) => (p.agency_id ?? 1) === ag.id);
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setSelectedAgencyId(ag.id)}
                    className={`text-left p-5 rounded-2xl border-2 transition-all flex flex-col justify-between gap-4 ${
                      isSelected
                        ? 'bg-slate-900 border-emerald-400 shadow-lg shadow-emerald-500/10'
                        : 'bg-slate-900/50 border-slate-800 hover:border-slate-700 hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center font-extrabold text-sm border ${
                            ag.id === 2
                              ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {ag.trading_as.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-extrabold text-white">{ag.trading_as}</h3>
                            {isCleanSlate ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-500/20 text-sky-300 border border-sky-500/40 inline-flex items-center gap-1">
                                <Sparkles className="w-3 h-3" /> Clean Slate • 0 Data
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                Demo Portfolio
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-500" /> {ag.headquarters}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-emerald-500 text-slate-950' : 'border border-slate-700'
                        }`}
                      >
                        {isSelected && <CheckCircle2 className="w-4 h-4" />}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-800/80 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        {ag.agent_count} Rental Agent{ag.agent_count === 1 ? '' : 's'}
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Home className="w-3.5 h-3.5 text-amber-400" />
                        {ag.property_count} Properties
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-400">{agUsers.length} total accounts</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 2: Choose 1 of the 4 Dedicated Sign-In Portals */}
          <section className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center justify-center text-[11px]">
                  2
                </span>
                <span>
                  Choose Sign-In Portal for <strong className="text-white">{activeAgency.trading_as}</strong>
                </span>
              </div>
              <span className="text-xs text-slate-400">
                Each portal opens on its own dedicated sign-in screen
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {PORTALS.map((portal) => {
                const count = agencyPersonas.filter((p) => p.role === portal.id).length;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => openPortalScreen(portal.id)}
                    className={`group text-left p-5 rounded-2xl bg-slate-900/90 border border-slate-800 ${portal.cardBorder} hover:bg-slate-900 transition-all flex flex-col justify-between gap-5 shadow-xs`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${portal.iconBg}`}>
                          <PortalIcon role={portal.id} className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-800 text-slate-300 border border-slate-700">
                          {count} {count === 1 ? 'account' : 'accounts'}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-white">{portal.label}</h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{portal.shortDesc}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-400 group-hover:text-emerald-300">
                      <span>Open {portal.label} Sign In</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        <footer className="border-t border-slate-900 px-6 py-4 text-center text-xs text-slate-500">
          Demo password for all individual accounts: <code className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 font-mono">demo123</code> • Cross-agency &amp; cross-role logins are blocked by backend enforcement.
        </footer>
      </div>
    );
  }

  // ============================================================================
  // SCREEN B: DEDICATED SINGLE-PORTAL SIGN-IN SCREEN (Locked to Agency + Role)
  // ============================================================================
  const portalMeta = PORTALS.find((p) => p.id === activePortal) || PORTALS[0];

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col lg:flex-row">
      {/* Left: Dedicated Portal Directory (ONLY selected agency + selected role) */}
      <div className="lg:w-7/12 p-6 sm:p-10 lg:p-14 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          {/* Back button + Agency & Portal Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={backToLauncher}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Agency &amp; Portals
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-white border border-slate-700 inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                {activeAgency.trading_as}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${portalMeta.iconBg}`}>
                <PortalIcon role={portalMeta.id} className="w-3.5 h-3.5" />
                {portalMeta.portalName}
              </span>
            </div>
          </div>

          {/* Dedicated Portal Header */}
          <div className="mt-8">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r ${portalMeta.accentGradient} text-white shadow-xs`}>
              <Lock className="w-3.5 h-3.5" />
              {activeAgency.trading_as} — {portalMeta.label} Sign In
            </div>
            <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {portalMeta.portalName}
            </h2>
            <p className="mt-2 text-sm text-slate-400 max-w-xl leading-relaxed">
              {portalMeta.longDesc}
            </p>
          </div>

          {/* Search bar when > 3 accounts */}
          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {activeAgency.trading_as} {portalMeta.label} Accounts ({portalPersonas.length})
            </p>
            {portalPersonas.length > 3 && (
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

          {/* Account Cards (Strictly filtered to selectedAgencyId + activePortal) */}
          {visiblePersonas.length === 0 ? (
            <div className="mt-4 p-8 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 text-center space-y-2">
              <p className="text-sm font-bold text-white">
                No {portalMeta.label.toLowerCase()} accounts in {activeAgency.trading_as} yet
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {activeAgency.trading_as} is a clean-slate workspace with zero preloaded data. Sign in as{' '}
                <strong>{activeAgency.trading_as} Principal</strong> or one of its rental agents to onboard properties, landlords, and tenants.
              </p>
              <button
                type="button"
                onClick={backToLauncher}
                className="mt-3 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Switch Portal
              </button>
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
                            : `${p.entity_name || activeAgency.trading_as} • ${p.property_count} props`}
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
          Locked to <strong className="text-slate-300">{activeAgency.trading_as}</strong> • Only {activeAgency.trading_as}{' '}
          {portalMeta.label.toLowerCase()} accounts can authenticate on this screen.
        </p>
      </div>

      {/* Right: Agency + Portal Locked Individual Sign-In Form */}
      <div className="lg:w-5/12 p-8 lg:p-14 flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="w-full max-w-md">
          <div className="flex flex-wrap items-center gap-2">
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${portalMeta.pillCls}`}>
              <Lock className="w-3.5 h-3.5" /> {portalMeta.portalName}
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
              {activeAgency.trading_as}
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-extrabold text-slate-900">
            {selectedPerson ? `Sign in as ${selectedPerson.name}` : `${activeAgency.trading_as} ${portalMeta.label} Sign In`}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Only <strong>{activeAgency.trading_as}</strong> <strong>{portalMeta.label}</strong> accounts are permitted here.
            Demo password: <code className="px-1.5 py-0.5 bg-slate-200 rounded text-xs font-mono">demo123</code>.
          </p>

          {errorMsg && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Account Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMsg('');
                }}
                placeholder={`Enter ${activeAgency.trading_as} ${portalMeta.label.toLowerCase()} email...`}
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
              {submitting ? 'Verifying Agency & Portal Access...' : `Sign In to ${activeAgency.trading_as} (${portalMeta.label})`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-600 space-y-1">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Agency &amp; Role Security Lock Active
            </p>
            <p>
              Users from another agency (e.g. {selectedAgencyId === 2 ? 'PropPulse SA' : 'Seeff Hermanus'}) or another role
              cannot sign in on this screen.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
