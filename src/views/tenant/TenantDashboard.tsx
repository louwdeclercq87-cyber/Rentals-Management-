import { useEffect, useState, useCallback } from 'react';
import { Wallet, Landmark, Wrench, ClipboardCheck, Megaphone, Sparkles, Phone, CalendarClock, CreditCard, MessageSquare } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatCard, StatusBadge } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Lease, MaintenanceTicket, Inspection, Announcement } from '../../types.ts';

interface TenantDashboardData {
  activeLease: (Lease & {
    bedrooms: number;
    bathrooms: number;
    street_address: string;
    access_notes: string;
  }) | null;
  balanceDue: number;
  nextDueDate: string | null;
  openTickets: MaintenanceTicket[];
  pendingInspections: Inspection[];
  announcements: Announcement[];
  agent: { name: string; email: string; phone: string; entity_name: string } | null;
}

export function TenantDashboard({ onNavigate }: { onNavigate: (view: string) => void }) {
  const { user, showToast, refreshBadges } = useAuth();
  const [data, setData] = useState<TenantDashboardData | null>(null);

  const loadData = useCallback(async () => {
    const res = await apiFetch<TenantDashboardData>('/api/dashboard');
    setData(res);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function respondRenewal(accept: boolean) {
    if (!data?.activeLease) return;
    await apiFetch(`/api/leases/${data.activeLease.id}/respond-renewal`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    });
    showToast(accept ? 'Lease renewal accepted! Your updated term is now active.' : 'Notice logged with your Managing Agent.');
    await loadData();
    await refreshBadges();
  }

  if (!data) return <div className="p-8 text-sm text-slate-500">Loading your tenancy hub...</div>;

  const { activeLease, balanceDue, nextDueDate, openTickets, pendingInspections, announcements, agent } = data;
  const totalTrust = activeLease ? activeLease.deposit_principal + activeLease.deposit_interest_accrued : 0;
  const leaseTimeline = (() => {
    if (!activeLease) return null;
    const startTs = new Date(`${activeLease.start_date}T00:00:00Z`).getTime();
    const endTs = new Date(`${activeLease.end_date}T00:00:00Z`).getTime();
    const nowTs = new Date('2026-12-24T00:00:00Z').getTime();
    const totalDays = Math.max(1, Math.round((endTs - startTs) / (1000 * 60 * 60 * 24)));
    const daysLeft = Math.max(0, Math.ceil((endTs - nowTs) / (1000 * 60 * 60 * 24)));
    const elapsedPct = Math.min(100, Math.max(0, Math.round(((nowTs - startTs) / (endTs - startTs)) * 100)));
    const annualInterestEst = Math.round(activeLease.deposit_principal * (activeLease.deposit_interest_rate / 100));
    return { totalDays, daysLeft, elapsedPct, annualInterestEst };
  })();

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
            Tenant Self-Service Portal
          </span>
          <h2 className="text-2xl font-extrabold mt-1">Welcome home, {user?.name}</h2>
          {activeLease ? (
            <p className="text-sm text-slate-300 mt-1">
              {activeLease.unit_number}, <strong>{activeLease.property_name}</strong> • {activeLease.street_address}, {activeLease.suburb}
            </p>
          ) : (
            <p className="text-sm text-slate-300 mt-1">No active lease linked yet.</p>
          )}
        </div>

        {agent && (
          <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-xs space-y-0.5 shrink-0">
            <p className="text-indigo-200 font-bold uppercase text-[10px]">Your Managing Agent</p>
            <p className="font-bold text-white">{agent.name}</p>
            <p className="text-slate-300 flex items-center gap-1.5">
              <Phone className="w-3 h-3" /> {agent.phone} • {agent.email}
            </p>
          </div>
        )}
      </div>

      {/* Lease Renewal Offer Banner */}
      {activeLease?.status === 'Renewal Offered' && activeLease.renewal_proposed_rent && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-600 text-white shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-emerald-950">Lease Renewal Offer Ready ({activeLease.lease_code})</h3>
              <p className="text-xs text-emerald-800 mt-0.5">
                Proposed new rental: <strong>{formatZAR(activeLease.renewal_proposed_rent)}/mo</strong> extending through{' '}
                <strong>{formatDateSA(activeLease.renewal_proposed_end_date)}</strong>.
              </p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => respondRenewal(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Accept & Renew Lease
            </button>
            <button
              onClick={() => respondRenewal(false)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
            >
              Give Notice
            </button>
          </div>
        </div>
      )}

      {/* Pending Inspection Co-Sign Banner */}
      {pendingInspections.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ClipboardCheck className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-xs text-amber-950">
              <strong>{pendingInspections[0].inspection_type} Inspection Report</strong> completed on {formatDateSA(pendingInspections[0].scheduled_date)} is awaiting your remarks & co-signature.
            </p>
          </div>
          <button
            onClick={() => onNavigate('leases')}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
          >
            Review & Co-Sign →
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Account Balance Due"
          value={formatZAR(balanceDue)}
          subtext={balanceDue > 0 ? `Next due: ${formatDateSA(nextDueDate)}` : 'Account paid up to date'}
          icon={<Wallet className="w-5 h-5" />}
          tone={balanceDue > 0 ? 'rose' : 'emerald'}
          onClick={() => onNavigate('financials')}
        />
        <StatCard
          label="Deposit Held in Trust"
          value={formatZAR(totalTrust)}
          subtext={activeLease ? `Principal ${formatZAR(activeLease.deposit_principal)} + ${formatZAR(activeLease.deposit_interest_accrued)} interest` : ''}
          icon={<Landmark className="w-5 h-5" />}
          tone="indigo"
          onClick={() => onNavigate('leases')}
        />
        <StatCard
          label="Active Lease Term"
          value={activeLease ? formatDateSA(activeLease.end_date) : '—'}
          subtext={activeLease ? `${formatZAR(activeLease.monthly_rent)}/mo • ${activeLease.status}` : ''}
          icon={<ClipboardCheck className="w-5 h-5" />}
          tone="amber"
          onClick={() => onNavigate('leases')}
        />
        <StatCard
          label="Open Maintenance"
          value={openTickets.length}
          subtext="Click to log or track repairs"
          icon={<Wrench className="w-5 h-5" />}
          tone="slate"
          onClick={() => onNavigate('maintenance')}
        />
      </div>

      {/* Lease Progress & Quick Actions Strip */}
      {activeLease && leaseTimeline && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-indigo-600" />
                Lease Term Progress ({activeLease.lease_code})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatDateSA(activeLease.start_date)} → {formatDateSA(activeLease.end_date)} •{' '}
                <strong className="text-slate-800">{leaseTimeline.daysLeft} days remaining</strong> • Est. deposit interest earning{' '}
                <strong className="text-emerald-700">~{formatZAR(leaseTimeline.annualInterestEst)}/yr</strong> ({activeLease.deposit_interest_rate}% p.a.)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onNavigate('financials')}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5" /> Pay / Upload EFT
              </button>
              <button
                onClick={() => onNavigate('comms')}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Message Agent
              </button>
            </div>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${leaseTimeline.elapsedPct}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Tickets */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Your Maintenance Requests</h3>
            <button onClick={() => onNavigate('maintenance')} className="text-xs font-bold text-indigo-700 hover:underline">
              + Report Issue
            </button>
          </div>
          {openTickets.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No open maintenance tickets right now.</p>
          ) : (
            openTickets.map((t) => (
              <div key={t.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-700">{t.ticket_code}</span>
                  <StatusBadge value={t.status} />
                </div>
                <p className="font-bold text-slate-900 text-sm">{t.title}</p>
                <p className="text-slate-500">
                  {t.contractor_name ? `Contractor: ${t.contractor_name}` : 'Being assigned by Managing Agent'}
                  {t.scheduled_date ? ` • Scheduled: ${t.scheduled_date}` : ''}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Building Notices */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-indigo-600" /> Building & Complex Notices
          </h3>
          {announcements.map((a) => (
            <div key={a.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{a.title}</span>
                <span className="text-[11px] text-slate-400">{formatDateSA(a.created_at)}</span>
              </div>
              <p className="text-slate-600 leading-relaxed">{a.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
