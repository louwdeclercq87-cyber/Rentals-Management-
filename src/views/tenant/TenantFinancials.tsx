import React, { useEffect, useState, useCallback } from 'react';
import { CreditCard, Printer, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA, formatPeriod } from '../../api.ts';
import { StatusBadge, Modal, TabBar } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Invoice, Payment } from '../../types.ts';

export function TenantFinancials() {
  const { showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('invoices');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Instant EFT (PayShap/Ozow)');
  const [payRef, setPayRef] = useState('');
  const [printInv, setPrintInv] = useState<Invoice | null>(null);

  const loadData = useCallback(async () => {
    const res = await apiFetch<{ invoices: Invoice[]; payments: Payment[] }>('/api/financials/invoices');
    setInvoices(res.invoices);
    setPayments(res.payments);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!payInv) return;
    await apiFetch(`/api/financials/invoices/${payInv.id}/pay`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(payAmount), method: payMethod, reference: payRef }),
    });
    showToast(`Payment of ${formatZAR(Number(payAmount))} confirmed!`);
    setPayInv(null);
    await loadData();
    await refreshBadges();
  }

  const totalDue = invoices.reduce((s, i) => s + Math.max(0, i.total_amount - i.amount_paid), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Rent, Utilities & Payment Receipts</h2>
          <p className="text-sm text-slate-500">
            View itemized monthly rent and municipal recoveries, pay open balances via EFT, and download tax invoices.
          </p>
        </div>
        <div className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs">
          Total Outstanding: <strong className={`text-base ml-1 tabular-nums ${totalDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{formatZAR(totalDue)}</strong>
        </div>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'invoices', label: 'Monthly Statements & Invoices', count: invoices.length },
          { id: 'payments', label: 'Payment Receipt History', count: payments.length },
        ]}
      />

      {tab === 'invoices' ? (
        <div className="space-y-3">
          {invoices.map((inv) => {
            const balance = Math.max(0, inv.total_amount - inv.amount_paid);
            return (
              <div key={inv.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700">{inv.invoice_number}</span>
                    <StatusBadge value={inv.status} />
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900">{formatPeriod(inv.billing_period)} Rental Statement</h4>
                  <p className="text-xs text-slate-600">
                    Rent: {formatZAR(inv.rent_amount)}
                    {inv.utilities_electricity > 0 && ` • Elec: ${formatZAR(inv.utilities_electricity)}`}
                    {inv.utilities_water > 0 && ` • Water: ${formatZAR(inv.utilities_water)}`}
                    {inv.utilities_refuse_sewerage > 0 && ` • Refuse/Sewer: ${formatZAR(inv.utilities_refuse_sewerage)}`}
                  </p>
                  <p className="text-[11px] text-slate-400">Due Date: {formatDateSA(inv.due_date)}</p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Total: <strong className="text-slate-900 tabular-nums">{formatZAR(inv.total_amount)}</strong></p>
                    {balance > 0.01 ? (
                      <p className="text-sm font-extrabold text-rose-700 tabular-nums">Due: {formatZAR(balance)}</p>
                    ) : (
                      <p className="text-xs font-bold text-emerald-700 flex items-center justify-end gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Settled</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {balance > 0.01 && (
                      <button
                        onClick={() => {
                          setPayInv(inv);
                          setPayAmount(String(balance));
                          setPayRef(`TENANT-${inv.invoice_number.slice(-6)}`);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay Now
                      </button>
                    )}
                    <button
                      onClick={() => setPrintInv(inv)}
                      className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
                      title="Print Invoice"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3.5 px-5">Payment Date</th>
                <th className="py-3.5 px-4">Reference</th>
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Recorded By</th>
                <th className="py-3.5 px-5 text-right">Amount Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-5 font-semibold text-slate-900">{formatDateSA(p.payment_date)}</td>
                  <td className="py-3.5 px-4 font-mono">{p.reference}</td>
                  <td className="py-3.5 px-4">{p.method}</td>
                  <td className="py-3.5 px-4 text-slate-500">{p.recorded_by}</td>
                  <td className="py-3.5 px-5 text-right tabular-nums font-extrabold text-emerald-700">{formatZAR(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(payInv)} onClose={() => setPayInv(null)} title={`Pay Invoice ${payInv?.invoice_number || ''}`}>
        <form onSubmit={handlePay} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Payment Amount (R)</label>
            <input required type="number" step="0.01" min="0.01" max={payInv ? Math.max(0, payInv.total_amount - payInv.amount_paid) : undefined} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Payment Method</label>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Instant EFT (PayShap/Ozow)</option>
                <option>Standard Bank / FNB EFT</option>
                <option>Debit / Credit Card</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Payment Reference</label>
              <input required value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayInv(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">Submit Payment</button>
          </div>
        </form>
      </Modal>

      <PrintableModal open={Boolean(printInv)} onClose={() => setPrintInv(null)} title="Tenant Rental & Utility Invoice" docRef={printInv?.invoice_number}>
        {printInv && (
          <table className="w-full text-xs border border-slate-200">
            <tbody className="divide-y divide-slate-200">
              <tr><td className="p-3">Monthly Base Rental</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.rent_amount)}</td></tr>
              <tr><td className="p-3">Electricity</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.utilities_electricity)}</td></tr>
              <tr><td className="p-3">Water & Sanitation</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.utilities_water)}</td></tr>
              <tr><td className="p-3">Refuse & Sewerage</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.utilities_refuse_sewerage)}</td></tr>
              <tr className="font-bold bg-slate-50"><td className="p-3">Total Billed</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.total_amount)}</td></tr>
              <tr><td className="p-3 text-emerald-700 font-bold">Amount Paid</td><td className="p-3 text-right tabular-nums text-emerald-700 font-bold">{formatZAR(printInv.amount_paid)}</td></tr>
            </tbody>
          </table>
        )}
      </PrintableModal>
    </div>
  );
}
