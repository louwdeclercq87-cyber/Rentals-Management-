import { useEffect, useState } from 'react';
import { Landmark, Printer, CheckCircle2, Percent } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import type { AgencyOverviewData } from '../../types.ts';

export function AgencyTrustRevenueView() {
  const [data, setData] = useState<AgencyOverviewData | null>(null);
  const [showPrint, setShowPrint] = useState(false);

  useEffect(() => {
    apiFetch<AgencyOverviewData>('/api/agency/overview').then(setData);
  }, []);

  if (!data) return <div className="p-8 text-sm text-slate-500">Loading trust account reconciliation...</div>;

  const { settings, kpis, trustLedger, agents } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">PPRA Trust Account Audit & Commission Splits</h2>
          <p className="text-sm text-slate-500">
            Section 54 Trust Account reconciliation for tenant security deposits & accrued interest, plus monthly agency revenue splits.
          </p>
        </div>
        <button
          onClick={() => setShowPrint(true)}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <Printer className="w-4 h-4" /> Print Trust Reconciliation
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-950 text-white rounded-2xl p-5">
          <p className="text-xs font-bold uppercase text-violet-300 flex items-center gap-1.5">
            <Landmark className="w-4 h-4" /> Total Held in Trust
          </p>
          <p className="text-2xl font-extrabold mt-1 tabular-nums">{formatZAR(kpis.trustTotal)}</p>
          <p className="text-xs text-slate-400 mt-1">{settings.trust_bank_name} • {settings.trust_account_number}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Percent className="w-4 h-4 text-emerald-600" /> Gross Commission (Dec)
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{formatZAR(kpis.decCommissionInclVat)}</p>
          <p className="text-xs text-slate-500 mt-1">
            Excl. VAT: {formatZAR(kpis.decCommissionExclVat)} • 15% VAT: {formatZAR(kpis.decCommissionVat)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Audit Status
          </p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">Reconciled</p>
          <p className="text-xs text-slate-500 mt-1">
            Agency Net: {formatZAR(kpis.projectedAgencyRetained)} • Agent Splits: {formatZAR(kpis.projectedAgentPayouts)}
          </p>
        </div>
      </div>

      {/* Trust Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">PPRA Section 54 Tenant Deposit Trust Ledger ({trustLedger.length} Active Accounts)</h3>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-5">Trust Ref & Property</th>
              <th className="py-3.5 px-4">Tenant & Landlord</th>
              <th className="py-3.5 px-4">Lease Term</th>
              <th className="py-3.5 px-4 text-right">Principal</th>
              <th className="py-3.5 px-4 text-right">Interest Accrued</th>
              <th className="py-3.5 px-5 text-right">Total Trust Liability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {trustLedger.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="py-3.5 px-5">
                  <p className="font-mono font-bold text-slate-900">{t.trust_account_ref}</p>
                  <p className="text-slate-500">{t.unit_number}, {t.property_name}</p>
                </td>
                <td className="py-3.5 px-4">
                  <p className="font-bold text-slate-800">{t.tenant_name}</p>
                  <p className="text-slate-500">Owner: {t.landlord_name}</p>
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  {formatDateSA(t.start_date)} → {formatDateSA(t.end_date)}
                </td>
                <td className="py-3.5 px-4 text-right tabular-nums">{formatZAR(t.deposit_principal)}</td>
                <td className="py-3.5 px-4 text-right tabular-nums text-emerald-700 font-semibold">
                  {formatZAR(t.deposit_interest_accrued)} ({t.deposit_interest_rate}%)
                </td>
                <td className="py-3.5 px-5 text-right tabular-nums font-extrabold text-slate-900">
                  {formatZAR(t.deposit_principal + t.deposit_interest_accrued)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Commission Split Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">Monthly Agent Commission Split Breakdown</h3>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-5">Agent & Branch</th>
              <th className="py-3.5 px-4 text-right">Managed Rent Roll</th>
              <th className="py-3.5 px-4 text-right">Gross Commission</th>
              <th className="py-3.5 px-4 text-center">Split Ratio</th>
              <th className="py-3.5 px-4 text-right">Agent Payout</th>
              <th className="py-3.5 px-5 text-right">Agency Net Retained</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {agents.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="py-3.5 px-5">
                  <p className="font-bold text-slate-900">{a.name}</p>
                  <p className="text-slate-500">{a.branch} • {a.ffc_number}</p>
                </td>
                <td className="py-3.5 px-4 text-right tabular-nums">{formatZAR(a.managed_rent_roll)}</td>
                <td className="py-3.5 px-4 text-right tabular-nums font-bold">{formatZAR(a.gross_monthly_commission)}</td>
                <td className="py-3.5 px-4 text-center"><StatusBadge value={`${a.agent_split_pct}% / ${100 - a.agent_split_pct}%`} /></td>
                <td className="py-3.5 px-4 text-right tabular-nums font-bold text-emerald-700">{formatZAR(a.agent_payout)}</td>
                <td className="py-3.5 px-5 text-right tabular-nums font-extrabold text-violet-700">{formatZAR(a.agency_retained)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PrintableModal open={showPrint} onClose={() => setShowPrint(false)} title="PPRA Section 54 Trust Account Reconciliation" docRef={settings.ppra_ffc_number}>
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <p className="font-bold">{settings.agency_name}</p>
              <p>Bank: {settings.trust_bank_name}</p>
              <p>Account: {settings.trust_account_number}</p>
            </div>
            <div className="text-right">
              <p>Total Principal: <strong>{formatZAR(kpis.trustPrincipal)}</strong></p>
              <p>Accrued Interest: <strong>{formatZAR(kpis.trustInterest)}</strong></p>
              <p className="text-sm font-extrabold mt-1">Total Trust Liability: {formatZAR(kpis.trustTotal)}</p>
            </div>
          </div>
          <table className="w-full border border-slate-200">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="p-2 text-left">Trust Ref</th>
                <th className="p-2 text-left">Tenant</th>
                <th className="p-2 text-left">Unit</th>
                <th className="p-2 text-right">Principal</th>
                <th className="p-2 text-right">Interest</th>
                <th className="p-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {trustLedger.map((t) => (
                <tr key={t.id}>
                  <td className="p-2 font-mono">{t.trust_account_ref}</td>
                  <td className="p-2">{t.tenant_name}</td>
                  <td className="p-2">{t.unit_number}, {t.property_name}</td>
                  <td className="p-2 text-right tabular-nums">{formatZAR(t.deposit_principal)}</td>
                  <td className="p-2 text-right tabular-nums">{formatZAR(t.deposit_interest_accrued)}</td>
                  <td className="p-2 text-right tabular-nums font-bold">{formatZAR(t.deposit_principal + t.deposit_interest_accrued)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintableModal>
    </div>
  );
}
