import { useEffect, useState } from 'react';
import {
  Building2, Phone, Mail, ShieldCheck, Wallet, Flame, Eye, CalendarDays,
  Wrench, Award, Star,
} from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../api.ts';
import { SlideOverDrawer, StatusBadge } from './ui.tsx';

interface AgentSummaryResponse {
  agent: {
    id: number;
    name: string;
    email: string;
    phone: string;
    ffc_number: string;
    avatar_initials: string;
    entity_name: string;
    branch: string;
    agent_split_pct: number;
    monthly_target: number;
    ffc_expiry_date: string;
  };
  kpis: {
    propertyCount: number;
    totalUnits: number;
    occupiedUnits: number;
    occupancyRate: number;
    managedRentRoll: number;
    decBilled: number;
    decCollected: number;
    collectionRate: number;
    arrearsTotal: number;
    overdueCount: number;
    grossMonthlyCommission: number;
    agentPayout: number;
    agencyRetained: number;
    targetAttainmentPct: number;
  };
  pipeline: {
    activeLeads: number;
    hotLeads: number;
    completedViewings: number;
    upcomingViewings: number;
    activeApplications: number;
    openMaintenance: number;
  };
  properties: Array<{
    id: number;
    name: string;
    suburb: string;
    city: string;
    province: string;
    commission_pct: number;
    landlord_name: string;
    landlord_entity: string;
    total_units: number;
    occupied_units: number;
    rent_roll: number;
  }>;
  recentViewings: Array<{
    id: number;
    viewing_date: string;
    status: string;
    interest_level: string;
    feedback: string;
    prospect_name: string;
    property_name: string;
    unit_number: string | null;
  }>;
  recentWorkLogs: Array<{
    id: number;
    work_type: string;
    title: string;
    outcome: string;
    hours_spent: number;
    work_date: string;
    featured: number;
    property_name: string | null;
  }>;
}

export function AgentSummaryDrawer({
  agentId,
  onClose,
}: {
  agentId: number | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<AgentSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!agentId) {
      setData(null);
      return;
    }
    setLoading(true);
    apiFetch<AgentSummaryResponse>(`/api/agency/agents/${agentId}/summary`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [agentId]);

  return (
    <SlideOverDrawer
      open={agentId !== null}
      onClose={onClose}
      title={data ? `${data.agent.name} — Agent Summary` : 'Agent Performance Summary'}
      subtitle={data ? `${data.agent.branch} Branch • ${data.agent.ffc_number} • Split ${data.agent.agent_split_pct}% / ${100 - data.agent.agent_split_pct}%` : 'Loading agent overview...'}
    >
      {loading || !data ? (
        <div className="py-12 text-center text-xs text-slate-500">Loading agent portfolio &amp; metrics...</div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* Contact & PPRA Compliance */}
          <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-extrabold text-sm text-slate-900">{data.agent.name}</p>
              <div className="flex flex-wrap items-center gap-3 text-slate-600">
                <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-violet-600" /> {data.agent.email}</span>
                <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-violet-600" /> {data.agent.phone}</span>
              </div>
            </div>
            <div className="text-right space-y-1">
              <p className="font-mono font-bold text-slate-700 flex items-center gap-1 justify-end">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {data.agent.ffc_number}
              </p>
              <p className="text-[11px] text-slate-500">FFC Valid Until {formatDateSA(data.agent.ffc_expiry_date)}</p>
            </div>
          </div>

          {/* Financial & Portfolio KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Managed Portfolio</p>
              <p className="text-base font-extrabold text-slate-900 mt-0.5">{data.kpis.propertyCount} Props</p>
              <p className="text-[11px] text-slate-500">{data.kpis.occupiedUnits}/{data.kpis.totalUnits} units ({data.kpis.occupancyRate}%)</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Dec Rent Collected</p>
              <p className="text-base font-extrabold text-emerald-700 tabular-nums mt-0.5">{formatZAR(data.kpis.decCollected)}</p>
              <p className="text-[11px] text-slate-500">{data.kpis.collectionRate}% of {formatZAR(data.kpis.decBilled)}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Arrears Balance</p>
              <p className={`text-base font-extrabold tabular-nums mt-0.5 ${data.kpis.arrearsTotal > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                {formatZAR(data.kpis.arrearsTotal)}
              </p>
              <p className="text-[11px] text-slate-500">{data.kpis.overdueCount} overdue acct(s)</p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <p className="text-[10px] font-bold uppercase text-emerald-800">Agent Payout ({data.agent.agent_split_pct}%)</p>
              <p className="text-base font-extrabold text-emerald-900 tabular-nums mt-0.5">{formatZAR(data.kpis.agentPayout)}</p>
              <p className="text-[11px] text-emerald-700">Target: {data.kpis.targetAttainmentPct}%</p>
            </div>
            <div className="p-3.5 rounded-xl bg-violet-50/70 border border-violet-200">
              <p className="text-[10px] font-bold uppercase text-violet-800">Agency Retained ({100 - data.agent.agent_split_pct}%)</p>
              <p className="text-base font-extrabold text-violet-900 tabular-nums mt-0.5">{formatZAR(data.kpis.agencyRetained)}</p>
              <p className="text-[11px] text-violet-700">Gross: {formatZAR(data.kpis.grossMonthlyCommission)}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Monthly Rent Roll</p>
              <p className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">{formatZAR(data.kpis.managedRentRoll)}</p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1"><Wallet className="w-3 h-3" /> Active leases</p>
            </div>
          </div>

          {/* Leasing Pipeline & Operations Snapshot */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
              <p className="text-sm font-extrabold text-slate-900">{data.pipeline.activeLeads}</p>
              <p className="text-[10px] font-bold text-slate-500">Leads</p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
              <p className="text-sm font-extrabold text-rose-700 flex items-center justify-center gap-0.5">
                <Flame className="w-3 h-3" /> {data.pipeline.hotLeads}
              </p>
              <p className="text-[10px] font-bold text-rose-700">Hot</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-sm font-extrabold text-emerald-700">{data.pipeline.completedViewings}</p>
              <p className="text-[10px] font-bold text-emerald-700">Shown</p>
            </div>
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200">
              <p className="text-sm font-extrabold text-indigo-700">{data.pipeline.upcomingViewings}</p>
              <p className="text-[10px] font-bold text-indigo-700">Booked</p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-sm font-extrabold text-amber-800">{data.pipeline.activeApplications}</p>
              <p className="text-[10px] font-bold text-amber-800">Apps</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-sm font-extrabold text-slate-800 flex items-center justify-center gap-0.5">
                <Wrench className="w-3 h-3" /> {data.pipeline.openMaintenance}
              </p>
              <p className="text-[10px] font-bold text-slate-500">Maint.</p>
            </div>
          </div>

          {/* Assigned Residential Properties */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-violet-600" />
              Assigned Residential Properties ({data.properties.length})
            </h4>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden bg-white">
              {data.properties.map((p) => (
                <div key={p.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-extrabold text-slate-900">{p.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.suburb}, {p.city} • Owner: {p.landlord_entity || p.landlord_name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-slate-900 tabular-nums">{formatZAR(p.rent_roll)}/mo</p>
                    <p className="text-[11px] text-slate-500">{p.occupied_units}/{p.total_units} occupied • {p.commission_pct}%</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Work Showcase */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              Recent Proof-of-Work &amp; Showcase ({data.recentWorkLogs.length})
            </h4>
            {data.recentWorkLogs.length === 0 ? (
              <p className="text-slate-400 italic">No work showcase entries logged yet.</p>
            ) : (
              <div className="space-y-2">
                {data.recentWorkLogs.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900 flex items-center gap-1">
                        {w.featured === 1 && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />}
                        {w.title}
                      </p>
                      <span className="text-[11px] text-slate-500 shrink-0">{w.work_date} • {w.hours_spent}h</span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {w.property_name ? `${w.property_name} • ` : ''}{w.outcome || w.work_type}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Property Viewings */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              Recent Property Viewings ({data.recentViewings.length})
            </h4>
            {data.recentViewings.length === 0 ? (
              <p className="text-slate-400 italic">No viewings logged for this agent’s properties yet.</p>
            ) : (
              <div className="space-y-2">
                {data.recentViewings.map((v) => (
                  <div key={v.id} className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{v.prospect_name}</p>
                      <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                        <CalendarDays className="w-3 h-3" /> {v.viewing_date} • {v.property_name}{v.unit_number ? ` (${v.unit_number})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge value={v.status} />
                      {v.interest_level !== 'Pending' && <StatusBadge value={v.interest_level} />}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </SlideOverDrawer>
  );
}
