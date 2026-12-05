import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { apiFetch, formatZAR, formatPeriod, formatDateSA } from '../../api.ts';
import { StatusBadge, TabBar } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import type { LandlordStatement, Invoice } from '../../types.ts';

export function LandlordFinancials() {
  const [tab, setTab] = useState('statements');
  const [statements, setStatements] = useState<LandlordStatement[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [printStmt, setPrintStmt] = useState<LandlordStatement | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ statements: LandlordStatement[] }>('/api/financials/statements'),
      apiFetch<{ invoices: Invoice[] }>('/api/financials/invoices'),
    ]).then(([sRes, iRes]) => {
      setStatements(sRes.statements);
      setInvoices(iRes.invoices);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Owner Remittance Statements & Rent Roll</h2>
        <p className="text-sm text-slate-500">
          Full itemized transparency of gross rent collected, agency commission + 15% VAT, maintenance deductions, and net EFT payouts.
        </p>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'statements', label: 'Monthly Payout Statements', count: statements.length },
          { id: 'rentroll', label: 'Tenant Rent Collection Status', count: invoices.filter((i) => i.billing_period === '2026-12').length },
        ]}
      />

      {tab === 'statements' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3.5 px-5">Statement & Period</th>
                <th className="py-3.5 px-4 text-right">Gross Collected</th>
                <th className="py-3.5 px-4 text-right">Commission + VAT</th>
                <th className="py-3.5 px-4 text-right">Maintenance & Levies</th>
                <th className="py-3.5 px-4 text-right">Net Payout</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Statement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {statements.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-5">
                    <p className="font-bold text-slate-900">{formatPeriod(s.billing_period)}</p>
                    <p className="font-mono text-[11px] text-slate-500">{s.statement_number} {s.payout_reference ? `• ${s.payout_reference}` : ''}</p>
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-semibold">{formatZAR(s.gross_collected)}</td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-rose-700">-{formatZAR(s.management_fee_excl_vat + s.vat_on_fee)}</td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">-{formatZAR(s.maintenance_deductions + s.municipal_levy_deductions)}</td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-extrabold text-emerald-700">{formatZAR(s.net_payout)}</td>
                  <td className="py-3.5 px-4"><StatusBadge value={s.status} /></td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      onClick={() => setPrintStmt(s)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> View / PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3.5 px-5">Unit & Tenant</th>
                <th className="py-3.5 px-4">Period / Due</th>
                <th className="py-3.5 px-4 text-right">Total Billed</th>
                <th className="py-3.5 px-4 text-right">Collected</th>
                <th className="py-3.5 px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.slice(0, 16).map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-5">
                    <p className="font-bold text-slate-900">{inv.unit_number}, {inv.property_name}</p>
                    <p className="text-slate-500">{inv.tenant_name} • {inv.invoice_number}</p>
                  </td>
                  <td className="py-3.5 px-4">{formatPeriod(inv.billing_period)} (Due {formatDateSA(inv.due_date)})</td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-semibold">{formatZAR(inv.total_amount)}</td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-emerald-700 font-bold">{formatZAR(inv.amount_paid)}</td>
                  <td className="py-3.5 px-5"><StatusBadge value={inv.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PrintableModal open={Boolean(printStmt)} onClose={() => setPrintStmt(null)} title="Landlord Monthly Remittance Statement" docRef={printStmt?.statement_number}>
        {printStmt && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold uppercase text-slate-500">Property Owner</p>
                <p className="text-sm font-bold text-slate-900 mt-1">{printStmt.entity_name || printStmt.landlord_name}</p>
                <p className="text-slate-600">{printStmt.bank_name} ({printStmt.bank_account_masked})</p>
              </div>
              <div className="text-right">
                <p>Period: <strong>{formatPeriod(printStmt.billing_period)}</strong></p>
                <p>Status: <strong>{printStmt.status}</strong></p>
                {printStmt.payout_reference && <p>Ref: {printStmt.payout_reference}</p>}
              </div>
            </div>
            <table className="w-full border border-slate-200">
              <tbody className="divide-y divide-slate-200">
                <tr className="font-bold"><td className="p-3">Gross Collected</td><td className="p-3 text-right tabular-nums">{formatZAR(printStmt.gross_collected)}</td></tr>
                <tr><td className="p-3">Less: Agency Commission ({printStmt.commission_pct}%)</td><td className="p-3 text-right tabular-nums text-rose-700">-{formatZAR(printStmt.management_fee_excl_vat)}</td></tr>
                <tr><td className="p-3">Less: VAT on Commission (15%)</td><td className="p-3 text-right tabular-nums text-rose-700">-{formatZAR(printStmt.vat_on_fee)}</td></tr>
                <tr><td className="p-3">Less: Approved Maintenance Deductions</td><td className="p-3 text-right tabular-nums">-{formatZAR(printStmt.maintenance_deductions)}</td></tr>
                <tr><td className="p-3">Less: Levies / Municipal</td><td className="p-3 text-right tabular-nums">-{formatZAR(printStmt.municipal_levy_deductions)}</td></tr>
                <tr className="bg-amber-950 text-white font-extrabold text-sm"><td className="p-3">Net Remittance</td><td className="p-3 text-right tabular-nums">{formatZAR(printStmt.net_payout)}</td></tr>
              </tbody>
            </table>
          </div>
        )}
      </PrintableModal>
    </div>
  );
}
