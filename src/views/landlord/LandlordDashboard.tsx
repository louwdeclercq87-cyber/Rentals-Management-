import { useEffect, useState, useCallback } from 'react';
import { Building2, Wallet, Landmark, AlertCircle, CheckCircle2, XCircle, Wrench, UserCheck, TrendingUp } from 'lucide-react';
import { apiFetch, formatZAR, formatPeriod, formatDateSA } from '../../api.ts';
import { StatCard, StatusBadge } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { MaintenanceTicket, Application } from '../../types.ts';

interface LandlordDashboardData {
  kpis: {
    totalUnits: number;
    occupiedUnits: number;
    occupancyRate: number;
    grossCollectedMtd: number;
    netPayoutMtd: number;
    latestPeriod: string;
    latestStatus: string;
    trustDepositsHeld: number;
    pendingApprovals: number;
  };
  pendingQuotes: MaintenanceTicket[];
  reviewApplicants: Application[];
  statementHistory: Array<{
    period: string;
    gross: number;
    net: number;
    fees: number;
    maintenance: number;
    status: string;
  }>;
  unitsOverview: Array<{
    id: number;
    unit_number: string;
    unit_type: string;
    market_rent: number;
    status: string;
    property_name: string;
    monthly_rent: number | null;
    end_date: string | null;
    lease_status: string | null;
    tenant_name: string | null;
  }>;
}

export function LandlordDashboard({ onNavigate }: { onNavigate: (view: string) => void }) {
  const { user, showToast, refreshBadges } = useAuth();
  const [data, setData] = useState<LandlordDashboardData | null>(null);

  const loadData = useCallback(async () => {
    const res = await apiFetch<LandlordDashboardData>('/api/dashboard');
    setData(res);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function decideQuote(ticketId: number, decision: 'Approved' | 'Declined') {
    await apiFetch(`/api/maintenance/${ticketId}/landlord-decision`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        landlord_notes: decision === 'Approved' ? 'Approved via Landlord Owner Dashboard.' : 'Please obtain an alternative quote.',
      }),
    });
    showToast(`Maintenance quote ${decision.toLowerCase()}.`);
    await loadData();
    await refreshBadges();
  }

  async function decideApplicant(appId: number, approve: boolean) {
    await apiFetch(`/api/applications/${appId}`, {
      method: 'PUT',
      body: JSON.stringify({
        stage: approve ? 'Approved' : 'Declined',
        landlord_recommendation: approve ? 'Approved by owner — proceed to lease.' : 'Declined by owner.',
      }),
    });
    showToast(approve ? 'Applicant approved — Agent can now onboard to lease.' : 'Applicant declined.');
    await loadData();
    await refreshBadges();
  }

  if (!data) return <div className="p-8 text-sm text-slate-500">Loading owner portfolio...</div>;

  const { kpis, pendingQuotes, reviewApplicants, statementHistory, unitsOverview } = data;
  const maxVal = Math.max(...statementHistory.map((s) => Math.max(s.gross, s.net)), 1);
  const totalHistGross = statementHistory.reduce((s, r) => s + r.gross, 0);
  const totalHistNet = statementHistory.reduce((s, r) => s + r.net, 0);
  const totalHistFees = statementHistory.reduce((s, r) => s + r.fees, 0);
  const totalHistMaint = statementHistory.reduce((s, r) => s + r.maintenance, 0);
  const netMarginPct = totalHistGross > 0 ? Math.round((totalHistNet / totalHistGross) * 1000) / 10 : 0;
  const annualizedGross = unitsOverview.reduce((s, u) => s + Number(u.monthly_rent || 0) * 12, 0);
  const annualizedNetEst = Math.round(annualizedGross * (netMarginPct > 0 ? netMarginPct / 100 : 0.908));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Welcome, {user?.entity_name || user?.name}
          </h2>
          <p className="text-sm text-slate-500">
            Owner portfolio summary, monthly net rental payouts, maintenance approvals, and tenant vetting decisions.
          </p>
        </div>
        <button
          onClick={() => onNavigate('financials')}
          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs self-start"
        >
          View Remittance Statements
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Portfolio Occupancy"
          value={`${kpis.occupancyRate}%`}
          subtext={`${kpis.occupiedUnits} of ${kpis.totalUnits} units let`}
          icon={<Building2 className="w-5 h-5" />}
          tone="amber"
          onClick={() => onNavigate('properties')}
        />
        <StatCard
          label={`Net Payout (${formatPeriod(kpis.latestPeriod)})`}
          value={formatZAR(kpis.netPayoutMtd)}
          subtext={`Status: ${kpis.latestStatus} • Gross ${formatZAR(kpis.grossCollectedMtd)}`}
          icon={<Wallet className="w-5 h-5" />}
          tone="emerald"
          onClick={() => onNavigate('financials')}
        />
        <StatCard
          label="Deposits Held in Trust"
          value={formatZAR(kpis.trustDepositsHeld)}
          subtext="PPRA Trust Account (Principal + Interest)"
          icon={<Landmark className="w-5 h-5" />}
          tone="indigo"
        />
        <StatCard
          label="Owner Decisions Needed"
          value={kpis.pendingApprovals}
          subtext="Maintenance quotes & applicant sign-offs"
          icon={<AlertCircle className="w-5 h-5" />}
          tone={kpis.pendingApprovals > 0 ? 'rose' : 'emerald'}
          onClick={() => onNavigate('maintenance')}
        />
      </div>

      {/* Action Required Section */}
      {(pendingQuotes.length > 0 || reviewApplicants.length > 0) && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-extrabold text-amber-950 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            Owner Action Required ({pendingQuotes.length + reviewApplicants.length})
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingQuotes.map((q) => (
              <div key={q.id} className="bg-white rounded-xl border border-amber-200 p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-amber-700 flex items-center gap-1">
                      <Wrench className="w-3.5 h-3.5" /> Maintenance Quote Approval
                    </span>
                    <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">{q.title}</h4>
                    <p className="text-xs text-slate-500">{q.unit_number}, {q.property_name} • Contractor: {q.contractor_name}</p>
                  </div>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">{formatZAR(q.quoted_amount)}</span>
                </div>
                <p className="text-xs text-slate-600">{q.quote_description || q.description}</p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => decideQuote(q.id, 'Approved')}
                    className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Quote
                  </button>
                  <button
                    onClick={() => decideQuote(q.id, 'Declined')}
                    className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}

            {reviewApplicants.map((a) => (
              <div key={a.id} className="bg-white rounded-xl border border-amber-200 p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-indigo-700 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" /> Vetted Applicant for Review
                    </span>
                    <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">{a.applicant_name}</h4>
                    <p className="text-xs text-slate-500">{a.unit_number}, {a.property_name} • {formatZAR(a.market_rent)}/mo</p>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    TPN: {a.credit_score}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Employer: <strong>{a.employer_name}</strong> • Net Income: <strong>{formatZAR(a.net_monthly_income)}/mo</strong> • FICA Verified
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => decideApplicant(a.id, true)}
                    className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Approve Tenant
                  </button>
                  <button
                    onClick={() => decideApplicant(a.id, false)}
                    className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner Yield & Margin Analyzer */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-600" />
              Portfolio Yield &amp; Net Operating Margin Analyzer
            </h3>
            <p className="text-xs text-slate-500">
              Live owner cashflow retention after management fees (+15% VAT) and maintenance deductions.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
            Net Owner Margin: {netMarginPct > 0 ? `${netMarginPct}%` : '—'}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 font-semibold">Annualized Gross Rent</p>
            <p className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">{formatZAR(annualizedGross)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <p className="text-emerald-800 font-semibold">Est. Annual Net Income</p>
            <p className="text-lg font-extrabold text-emerald-900 mt-0.5 tabular-nums">{formatZAR(annualizedNetEst)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
            <p className="text-amber-800 font-semibold">YTD Mgmt Fees + VAT</p>
            <p className="text-lg font-extrabold text-amber-900 mt-0.5 tabular-nums">{formatZAR(totalHistFees)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200">
            <p className="text-rose-800 font-semibold">YTD Maintenance Spend</p>
            <p className="text-lg font-extrabold text-rose-900 mt-0.5 tabular-nums">{formatZAR(totalHistMaint)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 6-Month Net Payout Chart */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">6-Month Owner Cashflow</h3>
              <p className="text-xs text-slate-500">Gross Collected vs Net Payout to Bank</p>
            </div>
            <div className="flex gap-3 text-xs">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Gross</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> Net Payout</span>
            </div>
          </div>
          <div className="h-52 flex items-end justify-between gap-3">
            {statementHistory.map((s) => {
              const gH = Math.max(8, Math.round((s.gross / maxVal) * 165));
              const nH = Math.max(8, Math.round((s.net / maxVal) * 165));
              return (
                <div key={s.period} className="flex-1 flex flex-col items-center gap-2">
                  <div className="flex items-end gap-1 h-44">
                    <div style={{ height: `${gH}px` }} title={`Gross: ${formatZAR(s.gross)}`} className="w-4 sm:w-6 bg-slate-200 rounded-t-md" />
                    <div style={{ height: `${nH}px` }} title={`Net: ${formatZAR(s.net)}`} className="w-4 sm:w-6 bg-amber-500 rounded-t-md" />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{formatPeriod(s.period)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unit Performance Table */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Unit Performance & Lease Dates</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {unitsOverview.map((u) => (
              <div key={u.id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">{u.unit_number}, {u.property_name}</p>
                  <p className="text-slate-500 truncate">
                    {u.tenant_name ? `Tenant: ${u.tenant_name} • Ends ${formatDateSA(u.end_date)}` : u.unit_type}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-slate-900 tabular-nums">{formatZAR(u.monthly_rent || u.market_rent)}</span>
                  <StatusBadge value={u.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
