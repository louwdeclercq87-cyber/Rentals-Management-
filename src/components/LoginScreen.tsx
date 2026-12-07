import React, { useState } from 'react';
import { Building2, ShieldCheck, KeyRound, Home, ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function LoginScreen() {
  const { personas, login, switchPersona, showToast } = useAuth();
  const [email, setEmail] = useState('annelize@proppulse.co.za');
  const [password, setPassword] = useState('demo123');
  const [submitting, setSubmitting] = useState(false);

  const agencies = personas.filter((p) => p.role === 'agency');
  const agents = personas.filter((p) => p.role === 'agent');
  const landlords = personas.filter((p) => p.role === 'landlord');
  const tenants = personas.filter((p) => p.role === 'tenant').slice(0, 4);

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left Brand & Quick Portal Showcase */}
      <div className="lg:w-7/12 p-8 lg:p-14 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/60 border-r border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">PropPulse SA</h1>
              <p className="text-xs text-emerald-300/90 font-medium">Complete Rental Portfolio & Trust Management</p>
            </div>
          </div>

          <h2 className="mt-10 text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
            One unified platform for <span className="text-emerald-400">Agents</span>, <span className="text-amber-400">Landlords</span> & <span className="text-indigo-400">Tenants</span>.
          </h2>
          <p className="mt-4 text-sm text-slate-300 max-w-xl leading-relaxed">
            Built for South African residential rental agencies — combining rent roll billing, municipal utility recoveries, Rental Housing Act trust deposits, CPA lease renewals, contractor quote approvals, viewing calendars, social marketing, and room-by-room inspections in one live SQLite-backed system.
          </p>

          <div className="mt-8 space-y-5">
            {agencies.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-violet-400 mb-2.5 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4" /> Agency Principal Portal (Multi-Agent Oversight, Splits & Trust Audit)
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {agencies.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => switchPersona(p.id)}
                      className="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-violet-950/70 border border-slate-800 hover:border-violet-500/50 transition-all flex items-center justify-between group"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{p.name}</p>
                        <p className="text-xs text-slate-400">{p.entity_name}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-violet-400 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-2.5 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Managing Agent Portal (Day-to-Day Leasing & Operations)
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {agents.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => switchPersona(p.id)}
                    className="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-emerald-950/70 border border-slate-800 hover:border-emerald-500/50 transition-all flex items-center justify-between group"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{p.name}</p>
                      <p className="text-xs text-slate-400">{p.entity_name}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2.5 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4" /> Landlord Portal (Owner Statements & Approvals)
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {landlords.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => switchPersona(p.id)}
                    className="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-amber-950/50 border border-slate-800 hover:border-amber-500/50 transition-all flex items-center justify-between group"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{p.name}</p>
                      <p className="text-xs text-slate-400">{p.entity_name} ({p.property_count} props)</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-amber-400 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-400 mb-2.5 flex items-center gap-1.5">
                <Home className="w-4 h-4" /> Tenant Portal (Rent, Trust Deposit, Maintenance & Inspections)
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {tenants.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => switchPersona(p.id)}
                    className="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-indigo-950/60 border border-slate-800 hover:border-indigo-500/50 transition-all flex items-center justify-between group"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-sm font-bold text-white truncate">{p.name}</p>
                      <p className="text-xs text-slate-400 truncate">{p.active_unit_label || p.email}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-indigo-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-8 text-xs text-slate-500">
          Tip: You can also switch between Agent, Landlord, and Tenant views live from the top bar at any time.
        </p>
      </div>

      {/* Right Standard Sign In Form */}
      <div className="lg:w-5/12 p-8 lg:p-14 flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="w-full max-w-md">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200">
            <Lock className="w-3.5 h-3.5" /> Portal Sign In
          </div>
          <h3 className="mt-4 text-2xl font-extrabold text-slate-900">Sign in to PropPulse SA</h3>
          <p className="mt-1 text-sm text-slate-500">
            Enter any demo account email (password: <code className="px-1.5 py-0.5 bg-slate-200 rounded text-xs font-mono">demo123</code>) or click a persona card on the left.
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
        </div>
      </div>
    </div>
  );
}
