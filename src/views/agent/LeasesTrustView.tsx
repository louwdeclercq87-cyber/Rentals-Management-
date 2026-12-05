import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Printer, AlertCircle, Landmark } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge, TabBar, Modal } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Lease } from '../../types.ts';

export function LeasesTrustView() {
  const { showToast } = useAuth();
  const [leases, setLeases] = useState<Lease[]>([]);
  const [tab, setTab] = useState('leases');
  const [renewLease, setRenewLease] = useState<Lease | null>(null);
  const [printLease, setPrintLease] = useState<Lease | null>(null);
  const [proposedRent, setProposedRent] = useState('');
  const [proposedEnd, setProposedEnd] = useState('');
  const [executeNow, setExecuteNow] = useState(false);

  const loadData = useCallback(async () => {
    const res = await apiFetch<{ leases: Lease[] }>('/api/leases');
    setLeases(res.leases);
  }, []);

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

  const totalPrincipal = leases.reduce((sum, l) => sum + l.deposit_principal, 0);
  const totalInterest = leases.reduce((sum, l) => sum + l.deposit_interest_accrued, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Leases, CPA Renewals & Trust Deposits</h2>
        <p className="text-sm text-slate-500">
          Manage fixed-term & commercial leases, 40–80 business day CPA renewal notices, annual escalations, and Rental Housing Act interest-bearing trust deposits.
        </p>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'leases', label: 'Active & Expiring Leases', count: leases.length },
          { id: 'trust', label: 'Trust Deposit & Interest Register', count: leases.length },
        ]}
      />

      {tab === 'leases' ? (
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
              {leases.map((l) => (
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
                    <p className="text-slate-500">Annual Escalation: <strong>{l.escalation_pct}%</strong></p>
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
                      {l.status !== 'Notice Given' && (
                        <button
                          onClick={() => logTermination(l)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5" /> Notice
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
                {leases.map((l) => (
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
    </div>
  );
}
