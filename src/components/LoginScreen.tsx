import React, { useState } from 'react';
import { Building2, ShieldCheck, KeyRound, Home, ArrowRight, Lock, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole } from '../types.ts';

const ROLE_TABS: Array<{ id: UserRole; label: string; desc: string; color: string }> = [
  { id: 'agency', label: 'Agency Principal', desc: 'Agency-wide oversight with read-only agent performance summaries', color: 'violet' },
  { id: 'agent', label: 'Managing Agent', desc: 'Private agent workspace (3 assigned properties, no agency access)', color: 'emerald' },
  { id: 'landlord', label: 'Landlord', desc: 'Owner-only view for their properties, statements & approvals', color: 'amber' },
  { id: 'tenant', label: 'Tenant', desc: 'Tenant-only view for their lease, rent, maintenance & inspections', color: 'indigo' },
];

export function LoginScreen() {
  const { personas, login, showToast } = useAuth();
  const [activeRoleTab, setActiveRoleTab] = useState<UserRole>('agency');
  const [email, setEmail] = useState('pieter@proppulse.co.za');
  const [password, setPassword] = useState('demo123');
  const [submitting, setSubmitting] = useState(false);

  const visiblePersonas = personas.filter((p) => p.role === activeRoleTab);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickDummyLogin(targetEmail: string) {
    setEmail(targetEmail);
    setPassword('demo123');
    setSubmitting(true);
    try {
      await login(targetEmail, 'demo123');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSelectRoleTab(role: UserRole) {
    setActiveRoleTab(role);
    const first = personas.find((p) => p.role === role);
    if (first) {
      setEmail(first.email);
      setPassword('demo123');
    }
  }

  const activeTabMeta = ROLE_TABS.find((t) => t.id === activeRoleTab)!;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left: Role-Isolated Dummy Account Picker */}
      <div className="lg:w-7/12 p-8 lg:p-14 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/60 border-r border-slate-800">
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

          <h2 className="mt-8 text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Role-Locked Portals for <span className="text-violet-400">Agencies</span>, <span className="text-emerald-400">Agents</span>, <span className="text-amber-400">Landlords</span> &amp; <span className="text-indigo-400">Tenants</span>.
          </h2>
          <p className="mt-3 text-sm text-slate-300 max-w-xl leading-relaxed">
            Sign in with any dummy account below (password: <code className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono text-xs">demo123</code>). Each portal is completely independent: Agencies view live agent performance summaries inside the Agency Portal, while Agents, Landlords, and Tenants only access their own screens.
          </p>

          {/* Role Filter Tabs */}
          <div className="mt-7 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ROLE_TABS.map((rt) => {
              const active = activeRoleTab === rt.id;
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
                  <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <p className="text-xs font-extrabold">{rt.label}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{activeTabMeta.desc}</span>
          </div>

          {/* Dummy Accounts List for Selected Role */}
          <div className="mt-4 grid sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
            {visiblePersonas.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDummyLogin(p.email)}
                className="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 transition-all flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{p.name}</p>
                  <p className="text-[11px] text-emerald-300/90 font-mono truncate mt-0.5">{p.email}</p>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {p.role === 'tenant'
                      ? p.active_unit_label || 'Active Residential Lease'
                      : `${p.entity_name || 'PropPulse SA'} • ${p.property_count} props`}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>
            ))}
          </div>
        </div>

        <p className="mt-8 text-xs text-slate-500">
          To switch between roles, sign out from the sidebar or top bar and sign in with another dummy account.
        </p>
      </div>

      {/* Right: Standard Email & Password Dummy Sign In Form */}
      <div className="lg:w-5/12 p-8 lg:p-14 flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="w-full max-w-md">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200">
            <Lock className="w-3.5 h-3.5" /> Secure Role-Based Sign In
          </div>
          <h3 className="mt-4 text-2xl font-extrabold text-slate-900">Sign in to PropPulse SA</h3>
          <p className="mt-1 text-sm text-slate-500">
            Enter a dummy account email &amp; password (<code className="px-1.5 py-0.5 bg-slate-200 rounded text-xs font-mono">demo123</code>), or click any account card on the left.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. pieter@proppulse.co.za"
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
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-sm transition-all disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In to Portal'}
            </button>
          </form>

          {/* Quick Reference Credentials Box */}
          <div className="mt-6 p-4 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
            <p className="font-extrabold text-slate-700 uppercase tracking-wider text-[11px]">
              Quick Dummy Credentials (Password: demo123)
            </p>
            <div className="space-y-1 text-slate-600 font-mono text-[11px]">
              <p><strong className="font-sans text-violet-700">Agency:</strong> pieter@proppulse.co.za</p>
              <p><strong className="font-sans text-emerald-700">Agents:</strong> annelize@ / thabo@ / marelize@proppulse.co.za</p>
              <p><strong className="font-sans text-amber-700">Landlord:</strong> hendrik@bothatrust.co.za</p>
              <p><strong className="font-sans text-indigo-700">Tenant:</strong> liam.oconnor@atlanticdev.co.za</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
