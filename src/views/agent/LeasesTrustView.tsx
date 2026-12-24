import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Printer, AlertCircle, Landmark, Plus, Search, Calculator, TrendingUp, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge, TabBar, Modal, SlideOverDrawer } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Lease, Property, User } from '../../types.ts';

function getCpaWindowBadge(endDate: string, status: string) {
  if (status === 'Ended') return null;
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  const now = new Date('2026-12-24T00:00:00Z').getTime();
  const days = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: `Expired (${Math.abs(days)}d ago)`, cls: 'bg-rose-100 text-rose-800 border-rose-200' };
  if (days <= 56) return { label: `CPA Urgent • ${days}d left`, cls: 'bg-rose-100 text-rose-800 border-rose-200' };
  if (days <= 112) return { label: `CPA 40–80bd Window • ${days}d left`, cls: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: `${days}d remaining`, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
}

export function LeasesTrustView() {
  const { showToast } = useAuth();
  const [leases, setLeases] = useState<Lease[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [tenants, setTenants] = useState<User[]>([]);
  const [tab, setTab] = useState('leases');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [renewLease, setRenewLease] = useState<Lease | null>(null);
  const [printLease, setPrintLease] = useState<Lease | null>(null);
  const [showCreateLease, setShowCreateLease] = useState(false);
  const [proposedRent, setProposedRent] = useState('');
  const [proposedEnd, setProposedEnd] = useState('');
  const [executeNow, setExecuteNow] = useState(false);

  // Section 54 Deposit Settlement Drawer state
  const [settleLease, setSettleLease] = useState<Lease | null>(null);
  const [settlePreview, setSettlePreview] = useState<{
    principal: number;
    interest: number;
    grossDeposit: number;
    arrearsDeduction: number;
    inspectionDamages: number;
    outgoingInspectionStatus: string;
    netRefund: number;
  } | null>(null);
  const [settleForm, setSettleForm] = useState({
    arrears_deduction: '0',
    damages_deduction: '0',
    other_deduction: '0',
    other_description: '',
    payout_reference: '',
  });
  const [accruingInterest, setAccruingInterest] = useState(false);
  const [settling, setSettling] = useState(false);

  const [newLeaseForm, setNewLeaseForm] = useState({
    unit_id: '',
    tenant_id: '',
    lease_type: 'Fixed Term (CPA)',
    start_date: '2027-01-01',
    end_date: '2027-12-31',
    monthly_rent: '18500',
    escalation_pct: '8.0',
    deposit_principal: '37000',
    special_conditions: '',
  });

  const loadData = useCallback(async () => {
    const [lRes, pRes, pplRes] = await Promise.all([
      apiFetch<{ leases: Lease[] }>('/api/leases'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
      apiFetch<{ tenants: User[] }>('/api/communications/people'),
    ]);
    setLeases(lRes.leases);
    setProperties(pRes.properties);
    setTenants(pplRes.tenants);
    const vacantUnits = pRes.properties.flatMap((p) => p.units.filter((u) => u.status !== 'Occupied'));
    if (vacantUnits.length > 0 && !newLeaseForm.unit_id) {
      setNewLeaseForm((prev) => ({
        ...prev,
        unit_id: String(vacantUnits[0].id),
        monthly_rent: String(vacantUnits[0].market_rent),
        deposit_principal: String(vacantUnits[0].deposit_required),
      }));
    }
    if (pplRes.tenants.length > 0 && !newLeaseForm.tenant_id) {
      setNewLeaseForm((prev) => ({ ...prev, tenant_id: String(pplRes.tenants[0].id) }));
    }
  }, [newLeaseForm.unit_id, newLeaseForm.tenant_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openRenew(l: Lease) {
    setRenewLease(l);
    const calc = Math.round(l.monthly_rent * (1 + l.escalation_pct / 100));
    setProposedRent(String(calc));
    const dt = new Date(`${l.end_date}T00:00:00Z`);
    dt.setUTCFullYear(dt.getUTCFullYear() + 1);
    setProposedEnd(dt.toISOString().slice(0, 10));
    setExecuteNow(false);
  }

  async function submitRenewal(e: React.FormEvent) {
    e.preventDefault();
    if (!renewLease) return;
    await apiFetch(`/api/leases/${renewLease.id}/renew`, {
      method: 'POST',
      body: JSON.stringify({
        proposed_rent: Number(proposedRent),
        proposed_end_date: proposedEnd,
        execute_immediately: executeNow,
      }),
    });
    showToast(executeNow ? `Lease ${renewLease.lease_code} renewed immediately.` : `CPA Renewal Offer sent to ${renewLease.tenant_name}'s portal.`);
    setRenewLease(null);
    await loadData();
  }

  async function logTermination(l: Lease) {
    if (!confirm(`Log Notice to Vacate for ${l.lease_code} (${l.tenant_name})? This automatically schedules an Outgoing Inspection on ${l.end_date}.`)) return;
    await apiFetch(`/api/leases/${l.id}/terminate-notice`, { method: 'POST' });
    showToast(`Notice logged & Outgoing Inspection scheduled for ${l.unit_number}`);
    await loadData();
  }

  async function handleAccrueInterest() {
    setAccruingInterest(true);
    try {
      const res = await apiFetch<{ leasesUpdated: number; totalInterestAdded: number; alreadyPosted?: boolean }>('/api/leases/accrue-interest', { method: 'POST' });
      if (res.alreadyPosted || res.leasesUpdated === 0) {
        showToast('Trust interest for this month has already been posted.', 'info');
      } else {
        showToast(`Accrued ${formatZAR(res.totalInterestAdded)} monthly Sec 5(3)(d) trust interest across ${res.leasesUpdated} active leases!`);
      }
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Interest accrual failed', 'error');
    } finally {
      setAccruingInterest(false);
    }
  }

  async function openDepositSettlement(l: Lease) {
    setSettleLease(l);
    setSettlePreview(null);
    try {
      const res = await apiFetch<{
        breakdown: {
          principal: number;
          interest: number;
          grossDeposit: number;
          arrearsDeduction: number;
          inspectionDamages: number;
          outgoingInspectionStatus: string;
          netRefund: number;
        };
      }>(`/api/leases/${l.id}/settlement-preview`);
      setSettlePreview(res.breakdown);
      setSettleForm({
        arrears_deduction: String(res.breakdown.arrearsDeduction),
        damages_deduction: String(res.breakdown.inspectionDamages),
        other_deduction: '0',
        other_description: '',
        payout_reference: `DEP-${l.lease_code.split('-').pop()}-${new Date().toISOString().slice(0, 7).replace('-', '')}`,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load settlement preview', 'error');
      setSettleLease(null);
    }
  }

  async function submitDepositSettlement(e: React.FormEvent) {
    e.preventDefault();
    if (!settleLease) return;
    setSettling(true);
    try {
      const res = await apiFetch<{ netRefund: number; reference: string }>(`/api/leases/${settleLease.id}/settle-deposit`, {
        method: 'POST',
        body: JSON.stringify(settleForm),
      });
      showToast(`Settled deposit (${res.reference}) — Net refund ${formatZAR(Math.max(0, res.netRefund))}. Unit marked Vacant.`);
      setSettleLease(null);
      setSettlePreview(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Settlement failed', 'error');
    } finally {
      setSettling(false);
    }
  }

  async function handleCreateLease(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ lease_code: string }>('/api/leases', {
        method: 'POST',
        body: JSON.stringify(newLeaseForm),
      });
      showToast(`Created active lease ${res.lease_code} & marked unit Occupied.`);
      setShowCreateLease(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create lease', 'error');
    }
  }

  const allUnits = properties.flatMap((p) => p.units.map((u) => ({ ...u, property_name: p.name })));
  const filteredLeases = leases.filter((l) => {
    if (statusFilter !== 'All' && l.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return `${l.lease_code} ${l.unit_number} ${l.property_name} ${l.tenant_name} ${l.landlord_name}`.toLowerCase().includes(q);
    }
    return true;
  });

  const heldLeases = leases.filter((l) => l.status !== 'Ended');
  const totalPrincipal = heldLeases.reduce((sum, l) => sum + l.deposit_principal, 0);
  const totalInterest = heldLeases.reduce((sum, l) => sum + l.deposit_interest_accrued, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Leases, CPA Renewals & Trust Deposits</h2>
          <p className="text-sm text-slate-500">
            Manage residential CPA leases, 40–80 business day renewal notices, annual escalations, and Rental Housing Act interest-bearing trust deposits.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start">
          <button
            onClick={handleAccrueInterest}
            disabled={accruingInterest}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            {accruingInterest ? 'Posting...' : 'Post Monthly Trust Interest'}
          </button>
          <button
            onClick={() => setShowCreateLease(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Create Lease
          </button>
        </div>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'leases', label: 'Active & Expiring Leases', count: leases.length },
          { id: 'trust', label: 'Trust Deposit & Interest Register', count: heldLeases.length },
        ]}
      />

      {tab === 'leases' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lease code, tenant, property, or landlord..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Active', 'Expiring Soon', 'Renewal Offered', 'Notice Given'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Lease / Unit</th>
                  <th className="py-3.5 px-4">Tenant & Landlord</th>
                  <th className="py-3.5 px-4">Term & Escalation</th>
                  <th className="py-3.5 px-4 text-right">Monthly Rent</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLeases.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/80">
                  <td className="py-4 px-5">
                    <p className="font-bold text-slate-900">{l.unit_number}, {l.property_name}</p>
                    <p className="text-slate-500 font-mono text-[11px]">{l.lease_code} • {l.lease_type}</p>
                  </td>
                  <td className="py-4 px-4">
                    <p className="font-bold text-slate-800">{l.tenant_name}</p>
                    <p className="text-slate-500">Owner: {l.landlord_entity || l.landlord_name}</p>
                  </td>
                  <td className="py-4 px-4">
                    <p className="font-medium text-slate-800">{formatDateSA(l.start_date)} → <strong>{formatDateSA(l.end_date)}</strong></p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="text-slate-500">Escalation: <strong>{l.escalation_pct}%</strong></span>
                      {(() => {
                        const cpa = getCpaWindowBadge(l.end_date, l.status);
                        return cpa ? (
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${cpa.cls}`}>
                            {cpa.label}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    {l.status === 'Renewal Offered' && l.renewal_proposed_rent && (
                      <p className="text-amber-700 font-semibold mt-0.5">
                        Offer Pending: {formatZAR(l.renewal_proposed_rent)} until {formatDateSA(l.renewal_proposed_end_date)}
                      </p>
                    )}
                  </td>
                  <td className="py-4 px-4 text-right font-extrabold text-slate-900 tabular-nums">
                    {formatZAR(l.monthly_rent)}
                  </td>
                  <td className="py-4 px-4">
                    <StatusBadge value={l.status} />
                  </td>
                  <td className="py-4 px-5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openRenew(l)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Renew
                      </button>
                      {l.status !== 'Notice Given' && l.status !== 'Ended' && (
                        <button
                          onClick={() => logTermination(l)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5" /> Notice
                        </button>
                      )}
                      {l.status !== 'Ended' && (
                        <button
                          onClick={() => openDepositSettlement(l)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold flex items-center gap-1"
                          title="Section 54 Deposit Close-Out & Refund Calculator"
                        >
                          <Calculator className="w-3.5 h-3.5" /> Settle
                        </button>
                      )}
                      <button
                        onClick={() => setPrintLease(l)}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                        title="Print Lease Summary"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <p className="text-xs font-bold uppercase text-slate-500">Total Principal Deposits</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{formatZAR(totalPrincipal)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <p className="text-xs font-bold uppercase text-slate-500">Accrued Trust Interest (Sec 5(3)(d))</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{formatZAR(totalInterest)}</p>
            </div>
            <div className="bg-slate-900 text-white p-5 rounded-2xl">
              <p className="text-xs font-bold uppercase text-emerald-300 flex items-center gap-1.5"><Landmark className="w-4 h-4" /> Total Held in FNB Trust</p>
              <p className="text-2xl font-extrabold mt-1 tabular-nums">{formatZAR(totalPrincipal + totalInterest)}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3.5 px-5">Trust Ref & Unit</th>
                  <th className="py-3.5 px-4">Tenant</th>
                  <th className="py-3.5 px-4 text-right">Principal Held</th>
                  <th className="py-3.5 px-4 text-right">Interest Rate</th>
                  <th className="py-3.5 px-4 text-right">Accrued Interest</th>
                  <th className="py-3.5 px-5 text-right">Refundable Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heldLeases.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-5">
                      <p className="font-mono font-bold text-slate-900">{l.trust_account_ref}</p>
                      <p className="text-slate-500">{l.unit_number}, {l.property_name}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{l.tenant_name}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums">{formatZAR(l.deposit_principal)}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums">{l.deposit_interest_rate.toFixed(2)}% p.a.</td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-emerald-700 font-semibold">{formatZAR(l.deposit_interest_accrued)}</td>
                    <td className="py-3.5 px-5 text-right tabular-nums font-extrabold text-slate-900">{formatZAR(l.deposit_principal + l.deposit_interest_accrued)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Renewal & Escalation Modal */}
      <SlideOverDrawer
        open={Boolean(settleLease)}
        onClose={() => setSettleLease(null)}
        title={`Section 54 Deposit Settlement — ${settleLease?.lease_code || ''}`}
        subtitle={settleLease ? `${settleLease.unit_number}, ${settleLease.property_name} • Tenant: ${settleLease.tenant_name}` : ''}
      >
        {settleLease && settlePreview && (() => {
          const gross = settlePreview.grossDeposit;
          const totalDed =
            Math.max(0, Number(settleForm.arrears_deduction || 0)) +
            Math.max(0, Number(settleForm.damages_deduction || 0)) +
            Math.max(0, Number(settleForm.other_deduction || 0));
          const net = Math.round((gross - totalDed) * 100) / 100;
          return (
            <form onSubmit={submitDepositSettlement} className="space-y-4 text-sm">
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2 text-xs">
                <p className="text-[11px] font-bold uppercase text-emerald-300 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4" /> Trust Account Balance ({settleLease.trust_account_ref})
                </p>
                <div className="flex justify-between">
                  <span className="text-slate-300">Deposit Principal</span>
                  <span className="font-bold tabular-nums">{formatZAR(settlePreview.principal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">Accrued Statutory Interest</span>
                  <span className="font-bold text-emerald-300 tabular-nums">+ {formatZAR(settlePreview.interest)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-700 text-sm font-extrabold">
                  <span>Gross Trust Funds Held</span>
                  <span className="tabular-nums">{formatZAR(gross)}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Outgoing Inspection Status: <strong>{settlePreview.outgoingInspectionStatus}</strong> • Auto-pulled{' '}
                <strong>{formatZAR(settlePreview.arrearsDeduction)}</strong> unpaid arrears &amp;{' '}
                <strong>{formatZAR(settlePreview.inspectionDamages)}</strong> inspection deductions.
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Unpaid Rent / Arrears (R)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={settleForm.arrears_deduction}
                    onChange={(e) => setSettleForm({ ...settleForm, arrears_deduction: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Inspection Damages (R)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={settleForm.damages_deduction}
                    onChange={(e) => setSettleForm({ ...settleForm, damages_deduction: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Other Deduction (R)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={settleForm.other_deduction}
                    onChange={(e) => setSettleForm({ ...settleForm, other_deduction: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Reason (e.g. Keys / Cleaning)</label>
                  <input
                    value={settleForm.other_description}
                    onChange={(e) => setSettleForm({ ...settleForm, other_description: e.target.value })}
                    placeholder="Optional note..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">EFT Settlement Reference</label>
                <input
                  required
                  value={settleForm.payout_reference}
                  onChange={(e) => setSettleForm({ ...settleForm, payout_reference: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                />
              </div>

              <div className={`p-4 rounded-2xl border-2 flex items-center justify-between ${net >= 0 ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-rose-50 border-rose-300 text-rose-950'}`}>
                <div>
                  <p className="text-[11px] font-bold uppercase">{net >= 0 ? 'Net Refund Due to Tenant' : 'Shortfall Owed by Tenant'}</p>
                  <p className="text-xs opacity-75">Total Deductions: {formatZAR(totalDed)}</p>
                </div>
                <p className="text-2xl font-extrabold tabular-nums">{formatZAR(Math.abs(net))}</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSettleLease(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={settling}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {settling ? 'Finalizing...' : 'Finalize Settlement & Mark Unit Vacant'}
                </button>
              </div>
            </form>
          );
        })()}
      </SlideOverDrawer>

      <Modal
        open={Boolean(renewLease)}
        onClose={() => setRenewLease(null)}
        title={`Renew / Escalate Lease — ${renewLease?.lease_code || ''}`}
        subtitle={renewLease ? `${renewLease.tenant_name} • Current rent ${formatZAR(renewLease.monthly_rent)} (${renewLease.escalation_pct}% escalation)` : ''}
      >
        {renewLease && (
          <form onSubmit={submitRenewal} className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Proposed New Rent (R/mo)</label>
                <input required type="number" value={proposedRent} onChange={(e) => setProposedRent(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">New Lease End Date</label>
                <input required type="date" value={proposedEnd} onChange={(e) => setProposedEnd(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
            </div>
            <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <input id="exec-now" type="checkbox" checked={executeNow} onChange={(e) => setExecuteNow(e.target.checked)} />
              <label htmlFor="exec-now" className="text-xs font-semibold text-slate-700">
                Execute immediately (unchecked sends CPA Renewal Offer to Tenant Portal for acceptance)
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewLease(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                {executeNow ? 'Apply Renewal Now' : 'Send Renewal Offer to Tenant'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Printable Lease Summary */}
      <PrintableModal
        open={Boolean(printLease)}
        onClose={() => setPrintLease(null)}
        title="Lease & Trust Deposit Summary"
        docRef={printLease?.lease_code}
      >
        {printLease && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs uppercase font-bold text-slate-500">Leased Premises</p>
                <p className="font-bold text-slate-900 mt-1">{printLease.unit_number}, {printLease.property_name}</p>
                <p className="text-xs text-slate-600">{printLease.suburb}, {printLease.city} ({printLease.size_sqm} m²)</p>
              </div>
              <div>
                <p className="text-xs uppercase font-bold text-slate-500">Parties</p>
                <p className="font-bold text-slate-900 mt-1">Tenant: {printLease.tenant_name}</p>
                <p className="text-xs text-slate-600">Landlord: {printLease.landlord_entity || printLease.landlord_name}</p>
              </div>
            </div>
            <table className="w-full text-xs border border-slate-200">
              <tbody className="divide-y divide-slate-200">
                <tr><td className="p-3 font-bold bg-slate-50 w-1/3">Lease Type</td><td className="p-3">{printLease.lease_type}</td></tr>
                <tr><td className="p-3 font-bold bg-slate-50">Lease Period</td><td className="p-3">{formatDateSA(printLease.start_date)} to {formatDateSA(printLease.end_date)}</td></tr>
                <tr><td className="p-3 font-bold bg-slate-50">Monthly Base Rental</td><td className="p-3 font-bold">{formatZAR(printLease.monthly_rent)} (Annual Escalation: {printLease.escalation_pct}%)</td></tr>
                <tr><td className="p-3 font-bold bg-slate-50">Security Deposit in Trust</td><td className="p-3">{formatZAR(printLease.deposit_principal)} + {formatZAR(printLease.deposit_interest_accrued)} accrued interest ({printLease.trust_account_ref})</td></tr>
                <tr><td className="p-3 font-bold bg-slate-50">Special Conditions</td><td className="p-3">{printLease.special_conditions || 'Standard CPA residential/commercial conditions apply.'}</td></tr>
              </tbody>
            </table>
          </div>
        )}
      </PrintableModal>

      {/* Create New Lease Modal */}
      <Modal open={showCreateLease} onClose={() => setShowCreateLease(false)} title="Create New Residential Lease">
        <form onSubmit={handleCreateLease} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Unit *</label>
              <select
                required
                value={newLeaseForm.unit_id}
                onChange={(e) => {
                  const u = allUnits.find((x) => String(x.id) === e.target.value);
                  setNewLeaseForm({
                    ...newLeaseForm,
                    unit_id: e.target.value,
                    monthly_rent: u ? String(u.market_rent) : newLeaseForm.monthly_rent,
                    deposit_principal: u ? String(u.deposit_required) : newLeaseForm.deposit_principal,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                {allUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.property_name} — {u.unit_number} ({u.status} • {formatZAR(u.market_rent)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tenant *</label>
              <select
                required
                value={newLeaseForm.tenant_id}
                onChange={(e) => setNewLeaseForm({ ...newLeaseForm, tenant_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.email})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lease Type</label>
              <select value={newLeaseForm.lease_type} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, lease_type: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                <option>Fixed Term (CPA)</option>
                <option>Month-to-Month</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Start Date</label>
              <input required type="date" value={newLeaseForm.start_date} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">End Date</label>
              <input required type="date" value={newLeaseForm.end_date} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Rent (R)</label>
              <input required type="number" value={newLeaseForm.monthly_rent} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, monthly_rent: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Trust Deposit (R)</label>
              <input required type="number" value={newLeaseForm.deposit_principal} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, deposit_principal: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Escalation %</label>
              <input type="number" step="0.5" value={newLeaseForm.escalation_pct} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, escalation_pct: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Special Conditions</label>
            <textarea rows={2} value={newLeaseForm.special_conditions} onChange={(e) => setNewLeaseForm({ ...newLeaseForm, special_conditions: e.target.value })} placeholder="e.g. Pets approved; garden service included..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setShowCreateLease(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Activate Lease</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
