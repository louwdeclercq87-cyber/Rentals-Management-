import { useEffect, useState } from 'react';
import {
  Building2, Wallet, AlertTriangle, Landmark, Percent, ArrowUpRight, CheckCircle2, Clock,
} from 'lucide-react';
import { apiFetch, formatZAR, formatPeriod } from '../../api.ts';
import { StatCard } from '../../components/ui.tsx';

interface AgentDashboardData {
  agentPortfolio?: {
    agentName: string;
    branch: string;
    entityName: string;
    properties: Array<{ id: number; name: string; suburb: string; city: string }>;
  };
  kpis: {
    totalProperties: number;
    totalUnits: number;
    occupiedUnits: number;
    vacantUnits: number;
    occupancyRate: number;
    monthlyRentBilled: number;
    monthlyRentCollected: number;
    collectionRate: number;
    totalArrears: number;
    overdueAccounts: number;
    trustDepositsPrincipal: number;
    trustDepositsInterest: number;
    commissionMtd: number;
  };
  monthlySeries: Array<{ period: string; billed: number; collected: number; disbursed: number }>;
  portfolioMix: Array<{ unit_type: string; count: number; occupied: number }>;
  urgentActions: Array<{
    id: string;
    severity: 'critical' | 'warning' | 'info';
    category: string;
    title: string;
    subtitle: string;
    targetView: string;
  }>;
}

export function AgentDashboard({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [data, setData] = useState<AgentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AgentDashboardData>('/api/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="p-8 text-sm text-slate-500">Loading agency portfolio telemetry...</div>;
  }

  const { agentPortfolio, kpis, monthlySeries, portfolioMix, urgentActions } = data;
  const maxChartVal = Math.max(...monthlySeries.map((m) => Math.max(m.billed, m.collected, m.disbursed)), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {agentPortfolio ? `${agentPortfolio.agentName}’s Command Center` : 'Agent Command Center'}
            </h2>
            {agentPortfolio && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                {agentPortfolio.branch} • {agentPortfolio.properties.length} Assigned Properties
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time occupancy, rent roll collections, trust balances, and urgent actions for your managed residential portfolio.
          </p>
          {agentPortfolio && agentPortfolio.properties.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {agentPortfolio.properties.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onNavigate('properties')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 text-[11px] font-bold text-slate-700 transition-colors"
                >
                  {p.name} <span className="font-normal text-slate-400">({p.suburb})</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('financials')}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs"
          >
            Run Monthly Rent Roll
          </button>
          <button
            onClick={() => onNavigate('applications')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
          >
            + Screen Applicant
          </button>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Portfolio Occupancy"
          value={`${kpis.occupancyRate}%`}
          subtext={`${kpis.occupiedUnits} of ${kpis.totalUnits} units (${kpis.totalProperties} props)`}
          icon={<Building2 className="w-5 h-5" />}
          tone="emerald"
          onClick={() => onNavigate('properties')}
        />
        <StatCard
          label="Dec Rent Collected"
          value={formatZAR(kpis.monthlyRentCollected)}
          subtext={`${kpis.collectionRate}% of ${formatZAR(kpis.monthlyRentBilled)} billed`}
          icon={<Wallet className="w-5 h-5" />}
          tone="indigo"
          onClick={() => onNavigate('financials')}
        />
        <StatCard
          label="Total Arrears"
          value={formatZAR(kpis.totalArrears)}
          subtext={`${kpis.overdueAccounts} overdue account${kpis.overdueAccounts === 1 ? '' : 's'}`}
          icon={<AlertTriangle className="w-5 h-5" />}
          tone={kpis.totalArrears > 0 ? 'rose' : 'emerald'}
          onClick={() => onNavigate('financials')}
        />
        <StatCard
          label="Trust Deposits Held"
          value={formatZAR(kpis.trustDepositsPrincipal + kpis.trustDepositsInterest)}
          subtext={`Incl. ${formatZAR(kpis.trustDepositsInterest)} accrued interest`}
          icon={<Landmark className="w-5 h-5" />}
          tone="amber"
          onClick={() => onNavigate('leases')}
        />
        <StatCard
          label="Commission MTD (Incl. VAT)"
          value={formatZAR(kpis.commissionMtd)}
          subtext="Calculated on collected rent roll"
          icon={<Percent className="w-5 h-5" />}
          tone="slate"
          onClick={() => onNavigate('financials')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 6-Month Cashflow Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">6-Month Rent Roll & Disbursement Cashflow</h3>
              <p className="text-xs text-slate-500">Billed vs Collected Rent Roll vs Net Landlord Remittances (ZAR)</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Billed</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Collected</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" /> Disbursed</span>
            </div>
          </div>

          <div className="h-60 flex items-end justify-between gap-3 pt-4">
            {monthlySeries.map((m) => {
              const billedH = Math.max(8, Math.round((m.billed / maxChartVal) * 185));
              const collH = Math.max(8, Math.round((m.collected / maxChartVal) * 185));
              const disbH = Math.max(8, Math.round((m.disbursed / maxChartVal) * 185));
              return (
                <div key={m.period} className="flex-1 flex flex-col items-center gap-2 group">
                  <div className="w-full flex items-end justify-center gap-1 h-48">
                    <div
                      style={{ height: `${billedH}px` }}
                      title={`Billed: ${formatZAR(m.billed)}`}
                      className="w-3.5 sm:w-5 rounded-t-md bg-slate-200 group-hover:bg-slate-300 transition-all"
                    />
                    <div
                      style={{ height: `${collH}px` }}
                      title={`Collected: ${formatZAR(m.collected)}`}
                      className="w-3.5 sm:w-5 rounded-t-md bg-emerald-500 group-hover:bg-emerald-600 transition-all"
                    />
                    <div
                      style={{ height: `${disbH}px` }}
                      title={`Landlord Payouts: ${formatZAR(m.disbursed)}`}
                      className="w-3.5 sm:w-5 rounded-t-md bg-indigo-500 group-hover:bg-indigo-600 transition-all"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{formatPeriod(m.period)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Portfolio Mix */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Portfolio Asset Mix</h3>
            <p className="text-xs text-slate-500 mb-5">Residential houses, townhouses & apartments occupancy breakdown</p>
            <div className="space-y-4">
              {portfolioMix.map((item) => {
                const pct = item.count > 0 ? Math.round((item.occupied / item.count) * 100) : 0;
                return (
                  <div key={item.unit_type}>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">{item.unit_type}</span>
                      <span className="text-slate-500 tabular-nums">
                        {item.occupied}/{item.count} occupied ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              PPRA Section 54 Trust Audit Status: <strong className="text-slate-900">Compliant</strong>
            </span>
            <button onClick={() => onNavigate('leases')} className="text-emerald-700 font-bold hover:underline">
              Trust Ledger →
            </button>
          </div>
        </div>
      </div>

      {/* Urgent Action Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              Priority Action Queue ({urgentActions.length})
            </h3>
            <p className="text-xs text-slate-500">Click any item to jump straight into the module and resolve it.</p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {urgentActions.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.targetView)}
              className="w-full px-6 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 text-left"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    item.severity === 'critical'
                      ? 'bg-rose-500'
                      : item.severity === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-indigo-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {item.category}
                    </span>
                    <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">{item.subtitle}</p>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
