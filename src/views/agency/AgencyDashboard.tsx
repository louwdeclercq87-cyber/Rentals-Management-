import { useEffect, useState } from 'react';
import {
  Building2, Wallet, Landmark, Users, ShieldAlert, TrendingUp, Award, ArrowUpRight, Flame, Activity,
} from 'lucide-react';
import { apiFetch, formatZAR, formatPeriod, formatDateSA } from '../../api.ts';
import { StatCard, StatusBadge } from '../../components/ui.tsx';
import { AgentSummaryDrawer } from '../../components/AgentSummaryDrawer.tsx';
import { LandlordVerificationQueue } from '../../components/LandlordVerificationQueue.tsx';
import { TenantVerificationQueue } from '../../components/TenantVerificationQueue.tsx';
import type { AgencyOverviewData, ActivityLogItem } from '../../types.ts';

export function AgencyDashboard({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [data, setData] = useState<AgencyOverviewData | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<AgencyOverviewData>('/api/agency/overview').then(setData);
    apiFetch<{ logs: ActivityLogItem[] }>('/api/agency/activity')
      .then((res) => setActivityLogs(res.logs || []))
      .catch(() => setActivityLogs([]));
  }, []);

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading agency executive dashboard...</div>;
  }

  const { settings, kpis, revenueTrend, agents, ffcRisks, leadStats } = data;
  const maxTrend = Math.max(...revenueTrend.map((r) => r.agency_fee_incl_vat), 1);

  return (
    <div className="space-y-6">
      {/* Executive Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-violet-950/90 to-slate-900 text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
            Agency Principal Executive Portal • {settings.headquarters}
          </span>
          <h2 className="text-2xl font-extrabold mt-1">{settings.agency_name}</h2>
          <p className="text-xs text-slate-300 mt-1">
            PPRA FFC: <span className="font-mono font-bold text-white">{settings.ppra_ffc_number}</span> (Expires {formatDateSA(settings.ppra_ffc_expiry)}) • VAT #{settings.vat_number}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('team')}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-xs"
          >
            Manage Agents & Splits
          </button>
          <button
            onClick={() => onNavigate('trust')}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold"
          >
            PPRA Trust Audit
          </button>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Managed Rent Roll"
          value={formatZAR(kpis.activeRentRoll)}
          subtext={`${kpis.occupiedUnits}/${kpis.totalUnits} units (${kpis.occupancyRate}% occ.)`}
          icon={<Building2 className="w-5 h-5" />}
          tone="indigo"
          onClick={() => onNavigate('properties')}
        />
        <StatCard
          label="Agency Revenue (Dec)"
          value={formatZAR(kpis.decCommissionInclVat)}
          subtext={`Excl. VAT: ${formatZAR(kpis.decCommissionExclVat)}`}
          icon={<Wallet className="w-5 h-5" />}
          tone="emerald"
          onClick={() => onNavigate('trust')}
        />
        <StatCard
          label="Net Agency Retained"
          value={formatZAR(kpis.projectedAgencyRetained)}
          subtext={`Agent splits: ${formatZAR(kpis.projectedAgentPayouts)}/mo`}
          icon={<TrendingUp className="w-5 h-5" />}
          tone="slate"
          onClick={() => onNavigate('team')}
        />
        <StatCard
          label="PPRA Trust Balance"
          value={formatZAR(kpis.trustTotal)}
          subtext={`Principal ${formatZAR(kpis.trustPrincipal)} + interest`}
          icon={<Landmark className="w-5 h-5" />}
          tone="amber"
          onClick={() => onNavigate('trust')}
        />
        <StatCard
          label="FFC Alerts & Arrears"
          value={ffcRisks.length}
          subtext={`Agent FFCs • Arrears ${formatZAR(kpis.arrearsTotal)}`}
          icon={<ShieldAlert className="w-5 h-5" />}
          tone={ffcRisks.length > 0 || kpis.arrearsTotal > 0 ? 'rose' : 'emerald'}
          onClick={() => onNavigate('team')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 6-Month Agency Commission Revenue Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">6-Month Agency Commission Revenue</h3>
              <p className="text-xs text-slate-500">Monthly management fees earned (Excl. VAT vs Incl. 15% VAT)</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-violet-300" /> Excl. VAT</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-violet-600" /> Incl. VAT</span>
            </div>
          </div>

          <div className="h-56 flex items-end justify-between gap-4 pt-4">
            {revenueTrend.map((r) => {
              const exclH = Math.max(12, Math.round((r.agency_fee_excl_vat / maxTrend) * 170));
              const inclH = Math.max(12, Math.round((r.agency_fee_incl_vat / maxTrend) * 170));
              return (
                <div key={r.period} className="flex-1 flex flex-col items-center gap-2">
                  <div className="flex items-end gap-1.5 h-44">
                    <div
                      style={{ height: `${exclH}px` }}
                      title={`Excl. VAT: ${formatZAR(r.agency_fee_excl_vat)}`}
                      className="w-4 sm:w-6 rounded-t-md bg-violet-300 hover:bg-violet-400 transition-all"
                    />
                    <div
                      style={{ height: `${inclH}px` }}
                      title={`Incl. VAT: ${formatZAR(r.agency_fee_incl_vat)}`}
                      className="w-4 sm:w-6 rounded-t-md bg-violet-600 hover:bg-violet-700 transition-all"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{formatPeriod(r.period)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Agent Performance Leaderboard */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-violet-600" />
                Agent Leaderboard ({agents.length})
              </h3>
              <button onClick={() => onNavigate('team')} className="text-xs font-bold text-violet-700 hover:underline flex items-center gap-0.5">
                Full Team <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-3.5">
              {agents.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-violet-100 text-violet-800 font-extrabold text-xs flex items-center justify-center">
                        {a.avatar_initials}
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">{a.name}</p>
                        <p className="text-[11px] text-slate-500">{a.branch} • {a.property_count} props ({a.unit_count} units)</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-extrabold text-slate-900 tabular-nums">{formatZAR(a.gross_monthly_commission)}/mo</p>
                      <p className="text-[10px] text-violet-700 font-bold">Split {a.agent_split_pct}% / {100 - a.agent_split_pct}%</p>
                    </div>
                  </div>
                  <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-violet-600 rounded-full"
                      style={{ width: `${Math.min(100, a.target_attainment_pct)}%` }}
                    />
                  </div>
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedAgentId(a.id)}
                      className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs"
                    >
                      View Agent Summary <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-semibold">
              <Flame className="w-4 h-4 text-rose-500" /> {leadStats.hot_leads} Hot Leads • {leadStats.upcoming_viewings} Upcoming Viewings
            </span>
            <button onClick={() => onNavigate('calendar')} className="text-violet-700 font-bold hover:underline">
              Calendar →
            </button>
          </div>
        </div>
      </div>

      {/* Agency Oversight & FFC Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-violet-600" />
              Agent Work Showcase & Activity
            </h3>
            <button onClick={() => onNavigate('work')} className="text-xs font-bold text-violet-700 hover:underline">
              Open Work Showcase →
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Review verified leasing milestones, property showings, marketing campaigns, and landlord-shared proof-of-work logs submitted by your rental agents.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Completed Viewings</p>
              <p className="text-lg font-extrabold text-slate-900 mt-0.5">{leadStats.completed_viewings}</p>
            </div>
            <div className="p-3 rounded-xl bg-violet-50 border border-violet-200">
              <p className="text-violet-700">Hot Leads Active</p>
              <p className="text-lg font-extrabold text-violet-900 mt-0.5">{leadStats.hot_leads}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-600" />
              PPRA Agent FFC Expiry Monitor ({ffcRisks.length})
            </h3>
            <button onClick={() => onNavigate('team')} className="text-xs font-bold text-violet-700 hover:underline">
              Update FFCs →
            </button>
          </div>
          {ffcRisks.length === 0 ? (
            <p className="text-xs text-emerald-700 font-semibold">All agent PPRA Fidelity Fund Certificates are valid beyond Jan 2027.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {ffcRisks.map((f) => (
                <div key={f.agent_id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{f.agent_name} ({f.branch})</p>
                    <p className="text-slate-500 font-mono text-[11px]">{f.ffc_number} • Expires {formatDateSA(f.ffc_expiry_date)}</p>
                  </div>
                  <StatusBadge value="Expiring Soon" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <LandlordVerificationQueue compact />
      <TenantVerificationQueue />

      {/* Live Agency Operations & Audit Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-violet-600" />
            Agency Operations &amp; Audit Feed ({activityLogs.length})
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">Real-time agency-scoped audit trail</span>
        </div>
        {activityLogs.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            No operational events recorded yet. Actions like agent invitations, rent roll runs, trust interest postings, deposit settlements, and maintenance approvals will appear here automatically.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {activityLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-50 text-violet-800 border border-violet-200">
                      {log.category}
                    </span>
                    <span className="font-bold text-slate-900">{log.title}</span>
                  </div>
                  {log.detail && <p className="text-slate-600 mt-0.5">{log.detail}</p>}
                </div>
                <div className="text-right text-[11px] text-slate-400 shrink-0">
                  <p className="font-semibold text-slate-600">{log.actor_name}</p>
                  <p>{formatDateSA(log.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AgentSummaryDrawer agentId={selectedAgentId} onClose={() => setSelectedAgentId(null)} />
    </div>
  );
}
