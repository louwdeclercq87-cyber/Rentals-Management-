import React, { useState, useEffect } from 'react';
import {
  Building2, ShieldCheck, KeyRound, Home, ArrowRight, Lock, UserCheck,
  Search, AlertCircle, LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole, PersonaSummary } from '../types.ts';

const ROLE_TABS: Array<{
  id: UserRole;
  label: string;
  portalName: string;
  desc: string;
  pillCls: string;
  btnCls: string;
}> = [
  {
    id: 'agency',
    label: 'Agency Principal',
    portalName: 'Agency Principal Portal',
    desc: 'Agency-wide executive oversight & agent performance summaries (Agency accounts only)',
    pillCls: 'bg-violet-100 text-violet-800 border-violet-200',
    btnCls: 'bg-violet-600 hover:bg-violet-700',
  },
  {
    id: 'agent',
    label: 'Managing Agent',
    portalName: 'Managing Agent Portal',
    desc: 'Individual agent workspace with their own 3 assigned properties (Agent accounts only)',
    pillCls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    btnCls: 'bg-emerald-600 hover:bg-emerald-700',
  },
  {
    id: 'landlord',
    label: 'Landlord',
    portalName: 'Landlord Owner Portal',
    desc: 'Owner-only view for their residential properties, payouts & approvals (Landlord accounts only)',
    pillCls: 'bg-amber-100 text-amber-800 border-amber-200',
    btnCls: 'bg-amber-600 hover:bg-amber-700',
  },
  {
    id: 'tenant',
    label: 'Tenant',
    portalName: 'Tenant Portal',
    desc: 'Tenant-only view for their lease, rent, maintenance & inspections (Tenant accounts only)',
    pillCls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    btnCls: 'bg-indigo-600 hover:bg-indigo-700',
  },
];

export function LoginScreen() {
  const { personas, login, showToast } = useAuth();
  const [activeRoleTab, setActiveRoleTab] = useState<UserRole>('agency');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPerson, setSelectedPerson] = useState<PersonaSummary | null>(null);
  const [email, setEmail] = useState('pieter@proppulse.co.za');
  const [password, setPassword] = useState('demo123');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const rolePersonas = personas.filter((p) => p.role === activeRoleTab);
  const visiblePersonas = rolePersonas.filter((p) => {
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
    if (rolePersonas.length > 0 && (!selectedPerson || selectedPerson.role !== activeRoleTab)) {
      setSelectedPerson(rolePersonas[0]);
      setEmail(rolePersonas[0].email);
      setPassword('demo123');
    }
  }, [activeRoleTab, personas, selectedPerson, rolePersonas]);

  function handleSelectRoleTab(role: UserRole) {
    setActiveRoleTab(role);
    setSearchQuery('');
    setErrorMsg('');
    const first = personas.find((p) => p.role === role) || null;
    setSelectedPerson(first);
    setEmail(first ? first.email : '');
    setPassword('demo123');
  }

  function handleSelectPerson(person: PersonaSummary) {
    setSelectedPerson(person);
    setEmail(person.email);
    setPassword('demo123');
    setErrorMsg('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(email, password, activeRoleTab);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDirectPersonSignIn(person: PersonaSummary) {
    setSelectedPerson(person);
    setEmail(person.email);
    setPassword('demo123');
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(person.email, 'demo123', activeRoleTab);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const activeTabMeta = ROLE_TABS.find((t) => t.id === activeRoleTab)!;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left: Individual Accounts Directory by Portal Role */}
      <div className="lg:w-7/12 p-6 lg:p-12 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/60 border-r border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">PropPulse SA</h1>
              <p className="text-xs text-emerald-300/90 font-medium">South African Residential Rental &amp; Trust Platform</p>
            </div>
          </div>

          <h2 className="mt-7 text-3xl font-extrabold tracking-tight text-white leading-tight">
            Individual Sign In for Every <span className="text-violet-400">Agency</span>, <span className="text-emerald-400">Agent</span>, <span className="text-amber-400">Landlord</span> &amp; <span className="text-indigo-400">Tenant</span>.
          </h2>
          <p className="mt-2.5 text-sm text-slate-300 max-w-xl leading-relaxed">
            Select a portal below to view every individual account in that role. Role enforcement is active on the server: for example, a <strong>Tenant</strong> or <strong>Landlord</strong> cannot sign in to the <strong>Agency Principal</strong> portal.
          </p>

          {/* Portal Role Tabs */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ROLE_TABS.map((rt) => {
              const active = activeRoleTab === rt.id;
              const count = personas.filter((p) => p.role === rt.id).length;
              const Icon =
                rt.id === 'agency'
                  ? Building2
                  : rt.id === 'agent'
                  ? ShieldCheck
                  : rt.id === 'landlord'
                  ? KeyRound
                  : Home;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => handleSelectRoleTab(rt.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    active
                      ? 'bg-white text-slate-950 border-white shadow-sm'
                      : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${active ? 'bg-slate-900 text-white' : 'bg-slate-800 text-slate-400'}`}>
                      {count}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold">{rt.label}</p>
                </button>
              );
            })}
          </div>

          {/* Role Description + Search */}
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="p-2.5 px-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 flex items-center gap-2 flex-1">
              <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{activeTabMeta.desc}</span>
            </div>
            {rolePersonas.length > 3 && (
              <div className="relative sm:w-52 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeTabMeta.label.toLowerCase()}s...`}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          {/* Individual Account Cards (Every Person Has Their Own Sign In) */}
          <div className="mt-4 grid sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {visiblePersonas.map((p) => {
              const isSelected = selectedPerson?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => handleSelectPerson(p)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-slate-800/95 border-emerald-400 ring-1 ring-emerald-400/50'
                      : 'bg-slate-900/90 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-extrabold text-emerald-300 shrink-0">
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
                          : `${p.entity_name || 'PropPulse SA'} • ${p.property_count} props`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                    <span className="text-[10px] font-mono text-slate-500">pw: demo123</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDirectPersonSignIn(p);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <LogIn className="w-3 h-3" /> Sign In <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="mt-6 text-xs text-slate-500">
          Every person listed above ({personas.length} accounts total) has their own individual sign-in locked to their portal role.
        </p>
      </div>

      {/* Right: Portal-Locked Individual Sign In Form */}
      <div className="lg:w-5/12 p-8 lg:p-14 flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="w-full max-w-md">
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${activeTabMeta.pillCls}`}>
            <Lock className="w-3.5 h-3.5" /> {activeTabMeta.portalName} Sign In
          </div>

          <h3 className="mt-4 text-2xl font-extrabold text-slate-900">
            {selectedPerson ? `Sign in as ${selectedPerson.name}` : `Sign in to ${activeTabMeta.portalName}`}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Only <strong>{activeTabMeta.label}</strong> accounts are permitted on this portal. Demo password: <code className="px-1.5 py-0.5 bg-slate-200 rounded text-xs font-mono">demo123</code>.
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
                Individual Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Enter account email..."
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
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 rounded-xl text-white font-semibold text-sm shadow-sm transition-all disabled:opacity-60 ${activeTabMeta.btnCls}`}
            >
              {submitting ? 'Verifying account & role...' : `Sign In to ${activeTabMeta.portalName}`}
            </button>
          </form>

          <div className="mt-6 p-4 rounded-2xl bg-white border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <p className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Strict Portal Role Lock
            </p>
            <p className="leading-relaxed">
              Attempting to sign in with a <strong>Tenant</strong>, <strong>Landlord</strong>, or <strong>Agent</strong> email on the <strong>Agency Principal</strong> portal (or any mismatched role portal) is automatically blocked by the server (<code className="font-mono text-[11px]">403 Forbidden</code>).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
