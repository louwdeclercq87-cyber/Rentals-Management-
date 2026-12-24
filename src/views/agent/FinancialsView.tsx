import React, { useEffect, useState, useCallback } from 'react';
import { Play, CreditCard, AlertTriangle, Printer, Send, CheckCircle2, Plus, Download, TrendingUp } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA, formatPeriod } from '../../api.ts';
import { StatusBadge, TabBar, Modal } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Invoice, LandlordStatement, Lease } from '../../types.ts';

export function FinancialsView() {
  const { showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('invoices');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [statements, setStatements] = useState<LandlordStatement[]>([]);
  const [leases, setLeases] = useState<Lease[]>([]);
  const [periodFilter, setPeriodFilter] = useState('2026-12');

  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('EFT');
  const [payRef, setPayRef] = useState('');

  const [showRentRun, setShowRentRun] = useState(false);
  const [runPeriod, setRunPeriod] = useState('2027-01');
  const [showCustomInv, setShowCustomInv] = useState(false);
  const [customForm, setCustomForm] = useState({
    lease_id: '',
    billing_period: '2026-12',
    rent_amount: '0',
    utilities_electricity: '850',
    utilities_water: '420',
    utilities_refuse_sewerage: '310',
    other_charges: '0',
    other_description: 'Municipal Utilities Recovery',
  });

  const [printInv, setPrintInv] = useState<Invoice | null>(null);
  const [printStmt, setPrintStmt] = useState<LandlordStatement | null>(null);

  const loadData = useCallback(async () => {
    const [invRes, stmtRes, leaseRes] = await Promise.all([
      apiFetch<{ invoices: Invoice[] }>('/api/financials/invoices'),
      apiFetch<{ statements: LandlordStatement[] }>('/api/financials/statements'),
      apiFetch<{ leases: Lease[] }>('/api/leases'),
    ]);
    setInvoices(invRes.invoices);
    setStatements(stmtRes.statements);
    setLeases(leaseRes.leases);
    if (leaseRes.leases.length > 0 && !customForm.lease_id) {
      setCustomForm((prev) => ({ ...prev, lease_id: String(leaseRes.leases[0].id) }));
    }
  }, [customForm.lease_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const periods = Array.from(new Set(invoices.map((i) => i.billing_period))).sort().reverse();
  const visibleInvoices = periodFilter === 'All' ? invoices : invoices.filter((i) => i.billing_period === periodFilter);
  const arrearsInvoices = invoices.filter((i) => i.total_amount - i.amount_paid > 0.01);

  const periodBilled = visibleInvoices.reduce((s, i) => s + i.total_amount, 0);
  const periodCollected = visibleInvoices.reduce((s, i) => s + i.amount_paid, 0);
  const periodOutstanding = Math.max(0, periodBilled - periodCollected);
  const periodRate = periodBilled > 0 ? Math.round((periodCollected / periodBilled) * 100) : 0;

  // 30 / 60 / 90+ Day Arrears Aging Buckets
  const refNow = new Date('2026-12-24T00:00:00Z').getTime();
  const agingBuckets = arrearsInvoices.reduce(
    (acc, inv) => {
      const bal = Math.max(0, inv.total_amount - inv.amount_paid);
      const dueTs = new Date(`${inv.due_date}T00:00:00Z`).getTime();
      const overdueDays = Math.floor((refNow - dueTs) / (1000 * 60 * 60 * 24));
      if (overdueDays <= 0) { acc.current += bal; acc.currentCount += 1; }
      else if (overdueDays <= 30) { acc.d30 += bal; acc.d30Count += 1; }
      else if (overdueDays <= 60) { acc.d60 += bal; acc.d60Count += 1; }
      else { acc.d90 += bal; acc.d90Count += 1; }
      return acc;
    },
    { current: 0, currentCount: 0, d30: 0, d30Count: 0, d60: 0, d60Count: 0, d90: 0, d90Count: 0 }
  );

  function exportInvoicesCsv() {
    const header = ['Invoice #', 'Tenant', 'Property', 'Unit', 'Period', 'Due Date', 'Rent (ZAR)', 'Utilities (ZAR)', 'Total (ZAR)', 'Paid (ZAR)', 'Balance (ZAR)', 'Status'];
    const rows = visibleInvoices.map((i) => {
      const utils = i.utilities_electricity + i.utilities_water + i.utilities_refuse_sewerage + i.other_charges;
      const bal = Math.max(0, i.total_amount - i.amount_paid);
      return [i.invoice_number, i.tenant_name, i.property_name, i.unit_number, i.billing_period, i.due_date, i.rent_amount.toFixed(2), utils.toFixed(2), i.total_amount.toFixed(2), i.amount_paid.toFixed(2), bal.toFixed(2), i.status];
    });
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rent_roll_invoices_${periodFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${visibleInvoices.length} invoices to CSV.`);
  }

  function exportStatementsCsv() {
    const header = ['Statement #', 'Landlord', 'Entity', 'Period', 'Gross Collected', 'Mgmt Fee Excl VAT', 'VAT 15%', 'Maintenance', 'Net Payout', 'Status', 'Reference'];
    const rows = statements.map((s) => [
      s.statement_number, s.landlord_name, s.entity_name, s.billing_period,
      s.gross_collected.toFixed(2), s.management_fee_excl_vat.toFixed(2), s.vat_on_fee.toFixed(2),
      s.maintenance_deductions.toFixed(2), s.net_payout.toFixed(2), s.status, s.payout_reference || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'landlord_remittance_statements.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${statements.length} landlord remittance statements to CSV.`);
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payInv) return;
    await apiFetch(`/api/financials/invoices/${payInv.id}/pay`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(payAmount), method: payMethod, reference: payRef }),
    });
    showToast(`Recorded ${formatZAR(Number(payAmount))} payment on ${payInv.invoice_number}`);
    setPayInv(null);
    await loadData();
    await refreshBadges();
  }

  async function handleRentRun(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<{ createdCount: number; billing_period: string }>('/api/financials/rent-run', {
      method: 'POST',
      body: JSON.stringify({ billing_period: runPeriod }),
    });
    showToast(`Generated ${res.createdCount} invoices for ${formatPeriod(res.billing_period)}`);
    setShowRentRun(false);
    setPeriodFilter(runPeriod);
    await loadData();
    await refreshBadges();
  }

  async function handleCustomInvoice(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/financials/invoices', {
      method: 'POST',
      body: JSON.stringify(customForm),
    });
    showToast('Itemized utility/charge invoice created.');
    setShowCustomInv(false);
    await loadData();
  }

  async function sendArrearsNotice(inv: Invoice, stage: string) {
    await apiFetch(`/api/financials/invoices/${inv.id}/arrears-notice`, {
      method: 'POST',
      body: JSON.stringify({ stage }),
    });
    showToast(`${stage} dispatched to ${inv.tenant_name}'s inbox`);
    await loadData();
  }

  async function generateStatements() {
    const res = await apiFetch<{ generated: number }>('/api/financials/statements/generate', {
      method: 'POST',
      body: JSON.stringify({ billing_period: periodFilter === 'All' ? '2026-12' : periodFilter }),
    });
    showToast(res.generated > 0 ? `Generated ${res.generated} landlord statements.` : 'Statements already exist for this period.');
    await loadData();
  }

  async function settlePayout(stmt: LandlordStatement) {
    const ref = `EFT-PAYOUT-${stmt.billing_period.replace('-', '')}-${stmt.id}`;
    await apiFetch(`/api/financials/statements/${stmt.id}/payout`, {
      method: 'POST',
      body: JSON.stringify({ payout_reference: ref }),
    });
    showToast(`Marked ${stmt.statement_number} as Paid Out (${ref})`);
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Financial Engine, Arrears & Landlord Payouts</h2>
          <p className="text-sm text-slate-500">
            Itemized rent & municipal utility billing, EFT payment allocation, CPA arrears notices, and VAT-compliant landlord remittance statements.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={tab === 'statements' ? exportStatementsCsv : exportInvoicesCsv}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={() => setShowCustomInv(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Utility / Custom Invoice
          </button>
          <button
            onClick={() => setShowRentRun(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Play className="w-3.5 h-3.5" /> Run Monthly Rent Roll
          </button>
        </div>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'invoices', label: 'Rent Roll & Invoices', count: visibleInvoices.length },
          { id: 'arrears', label: 'Arrears & CPA Collections', count: arrearsInvoices.length },
          { id: 'statements', label: 'Landlord Disbursements', count: statements.length },
        ]}
      />

      {tab === 'invoices' && (
        <div className="space-y-4">
          {/* Period Collection Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Billed</p>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">{formatZAR(periodBilled)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-emerald-700">Collected</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">{formatZAR(periodCollected)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-rose-700">Outstanding</p>
              <p className="text-xl font-extrabold text-rose-700 mt-0.5 tabular-nums">{formatZAR(periodOutstanding)}</p>
            </div>
            <div className="bg-slate-900 text-white rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-emerald-300 flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> Collection Rate</p>
              <p className="text-xl font-extrabold mt-0.5 tabular-nums">{periodRate}%</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Billing Period:</span>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="All">All Periods ({invoices.length})</option>
              {periods.map((p) => (
                <option key={p} value={p}>{formatPeriod(p)} ({p})</option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3.5 px-5">Invoice & Tenant</th>
                  <th className="py-3.5 px-4">Period / Due</th>
                  <th className="py-3.5 px-4 text-right">Rent</th>
                  <th className="py-3.5 px-4 text-right">Utilities & Other</th>
                  <th className="py-3.5 px-4 text-right">Total / Paid</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleInvoices.map((inv) => {
                  const utils = inv.utilities_electricity + inv.utilities_water + inv.utilities_refuse_sewerage + inv.other_charges;
                  const balance = Math.max(0, inv.total_amount - inv.amount_paid);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-slate-900">{inv.tenant_name}</p>
                        <p className="text-slate-500 font-mono text-[11px]">{inv.invoice_number} • {inv.unit_number}, {inv.property_name}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-800">{formatPeriod(inv.billing_period)}</p>
                        <p className="text-slate-500">Due {formatDateSA(inv.due_date)}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">{formatZAR(inv.rent_amount)}</td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">{formatZAR(utils)}</td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <p className="font-extrabold text-slate-900">{formatZAR(inv.total_amount)}</p>
                        <p className="text-[11px] text-emerald-700">Paid: {formatZAR(inv.amount_paid)}</p>
                      </td>
                      <td className="py-3.5 px-4"><StatusBadge value={inv.status} /></td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {balance > 0.01 && (
                            <button
                              onClick={() => {
                                setPayInv(inv);
                                setPayAmount(String(balance));
                                setPayRef(`EFT-${inv.invoice_number.slice(-6)}`);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1"
                            >
                              <CreditCard className="w-3.5 h-3.5" /> Record Pay
                            </button>
                          )}
                          <button
                            onClick={() => setPrintInv(inv)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                            title="Print Invoice"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'arrears' && (
        <div className="space-y-4">
          {/* 30 / 60 / 90+ Day Arrears Aging Buckets */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Current / Not Yet Overdue</p>
              <p className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">{formatZAR(agingBuckets.current)}</p>
              <p className="text-[11px] text-slate-500">{agingBuckets.currentCount} account(s)</p>
            </div>
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4">
              <p className="text-[11px] font-bold uppercase text-amber-800">1–30 Days Overdue</p>
              <p className="text-lg font-extrabold text-amber-900 mt-0.5 tabular-nums">{formatZAR(agingBuckets.d30)}</p>
              <p className="text-[11px] text-amber-700">{agingBuckets.d30Count} account(s)</p>
            </div>
            <div className="bg-orange-50/70 rounded-2xl border border-orange-200 p-4">
              <p className="text-[11px] font-bold uppercase text-orange-800">31–60 Days (CPA Notice)</p>
              <p className="text-lg font-extrabold text-orange-900 mt-0.5 tabular-nums">{formatZAR(agingBuckets.d60)}</p>
              <p className="text-[11px] text-orange-700">{agingBuckets.d60Count} account(s)</p>
            </div>
            <div className="bg-rose-50/80 rounded-2xl border border-rose-200 p-4">
              <p className="text-[11px] font-bold uppercase text-rose-800">60+ Days (Legal Risk)</p>
              <p className="text-lg font-extrabold text-rose-900 mt-0.5 tabular-nums">{formatZAR(agingBuckets.d90)}</p>
              <p className="text-[11px] text-rose-700">{agingBuckets.d90Count} account(s)</p>
            </div>
          </div>

          {arrearsInvoices.length === 0 ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <h4 className="text-base font-bold text-emerald-900 mt-2">Zero Arrears Outstanding</h4>
              <p className="text-xs text-emerald-700 mt-1">All tenant rent and municipal recovery accounts are paid up to date.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {arrearsInvoices.map((inv) => {
                const balance = inv.total_amount - inv.amount_paid;
                return (
                  <div key={inv.id} className="bg-white rounded-2xl border border-rose-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-extrabold text-slate-900">{inv.tenant_name}</h4>
                          <StatusBadge value={inv.status} />
                          <StatusBadge value={inv.arrears_stage} />
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {inv.unit_number}, {inv.property_name} • Invoice <span className="font-mono">{inv.invoice_number}</span> (Due {formatDateSA(inv.due_date)})
                        </p>
                        <p className="text-sm font-extrabold text-rose-700 mt-1 tabular-nums">
                          Balance Outstanding: {formatZAR(balance)} <span className="text-xs font-normal text-slate-500">(Total {formatZAR(inv.total_amount)})</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => sendArrearsNotice(inv, '7-Day Demand Sent')}
                        className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" /> 7-Day Demand
                      </button>
                      <button
                        onClick={() => sendArrearsNotice(inv, '20-Day CPA Breach Notice')}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" /> 20-Day CPA Breach
                      </button>
                      <button
                        onClick={() => {
                          setPayInv(inv);
                          setPayAmount(String(balance));
                          setPayRef(`EFT-${inv.invoice_number.slice(-6)}`);
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Allocate Payment
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'statements' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={generateStatements}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              Generate Statements for {periodFilter === 'All' ? 'Dec 2026' : formatPeriod(periodFilter)}
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3.5 px-5">Statement & Landlord</th>
                  <th className="py-3.5 px-4">Period</th>
                  <th className="py-3.5 px-4 text-right">Gross Collected</th>
                  <th className="py-3.5 px-4 text-right">Fee + 15% VAT</th>
                  <th className="py-3.5 px-4 text-right">Maint / Levies</th>
                  <th className="py-3.5 px-4 text-right">Net Payout</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statements.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-5">
                      <p className="font-bold text-slate-900">{s.entity_name || s.landlord_name}</p>
                      <p className="text-slate-500 font-mono text-[11px]">{s.statement_number} • {s.bank_name} {s.bank_account_masked}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold">{formatPeriod(s.billing_period)}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums">{formatZAR(s.gross_collected)}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-rose-700">-{formatZAR(s.management_fee_excl_vat + s.vat_on_fee)}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">-{formatZAR(s.maintenance_deductions + s.municipal_levy_deductions)}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-extrabold text-emerald-700">{formatZAR(s.net_payout)}</td>
                    <td className="py-3.5 px-4"><StatusBadge value={s.status} /></td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {s.status === 'Pending Payout' && (
                          <button
                            onClick={() => settlePayout(s)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            Mark Paid Out
                          </button>
                        )}
                        <button
                          onClick={() => setPrintStmt(s)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                          title="Print Remittance Statement"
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
      )}

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Record Payment — ${payInv?.invoice_number || ''}`}
        subtitle={payInv ? `${payInv.tenant_name} (${payInv.unit_number}, ${payInv.property_name})` : ''}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Amount Received (R)</label>
            <input required type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Method</label>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>EFT</option>
                <option>Instant EFT (PayShap/Ozow)</option>
                <option>Debit Order</option>
                <option>Card</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bank Reference</label>
              <input required value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayInv(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Post Payment</button>
          </div>
        </form>
      </Modal>

      {/* Run Monthly Rent Roll Modal */}
      <Modal open={showRentRun} onClose={() => setShowRentRun(false)} title="Run Monthly Rent Roll">
        <form onSubmit={handleRentRun} className="space-y-4 text-sm">
          <p className="text-xs text-slate-600">
            Generates itemized monthly rental & standard municipal recovery invoices for all active leases that have not yet been billed for the selected period.
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Billing Period (YYYY-MM)</label>
            <input required value={runPeriod} onChange={(e) => setRunPeriod(e.target.value)} placeholder="2027-01" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowRentRun(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Generate Invoices</button>
          </div>
        </form>
      </Modal>

      {/* Custom Utility Invoice Modal */}
      <Modal open={showCustomInv} onClose={() => setShowCustomInv(false)} title="Create Itemized Utility / Charge Invoice">
        <form onSubmit={handleCustomInvoice} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lease / Tenant</label>
              <select value={customForm.lease_id} onChange={(e) => setCustomForm({ ...customForm, lease_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                {leases.map((l) => (
                  <option key={l.id} value={l.id}>{l.unit_number} {l.property_name} — {l.tenant_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Billing Period</label>
              <input value={customForm.billing_period} onChange={(e) => setCustomForm({ ...customForm, billing_period: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Electricity (R)</label>
              <input type="number" value={customForm.utilities_electricity} onChange={(e) => setCustomForm({ ...customForm, utilities_electricity: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Water (R)</label>
              <input type="number" value={customForm.utilities_water} onChange={(e) => setCustomForm({ ...customForm, utilities_water: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Refuse/Sewer (R)</label>
              <input type="number" value={customForm.utilities_refuse_sewerage} onChange={(e) => setCustomForm({ ...customForm, utilities_refuse_sewerage: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCustomInv(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Create Invoice</button>
          </div>
        </form>
      </Modal>

      {/* Printable Invoice */}
      <PrintableModal open={Boolean(printInv)} onClose={() => setPrintInv(null)} title="Rental & Municipal Utilities Tax Invoice" docRef={printInv?.invoice_number}>
        {printInv && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold uppercase text-slate-500">Bill To</p>
                <p className="text-sm font-bold text-slate-900 mt-1">{printInv.tenant_name}</p>
                <p className="text-slate-600">{printInv.unit_number}, {printInv.property_name}, {printInv.suburb}</p>
              </div>
              <div className="text-right">
                <p>Billing Period: <strong>{formatPeriod(printInv.billing_period)}</strong></p>
                <p>Due Date: <strong>{formatDateSA(printInv.due_date)}</strong></p>
                <p>Status: <strong>{printInv.status}</strong></p>
              </div>
            </div>
            <table className="w-full border border-slate-200">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200">
                  <th className="p-3 text-left">Description</th>
                  <th className="p-3 text-right">Amount (ZAR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr><td className="p-3">Monthly Base Rental ({printInv.lease_code})</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.rent_amount)}</td></tr>
                {printInv.utilities_electricity > 0 && <tr><td className="p-3">Municipal Electricity Recovery</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.utilities_electricity)}</td></tr>}
                {printInv.utilities_water > 0 && <tr><td className="p-3">Water & Sanitation Recovery</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.utilities_water)}</td></tr>}
                {printInv.utilities_refuse_sewerage > 0 && <tr><td className="p-3">Refuse & Sewerage Levy</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.utilities_refuse_sewerage)}</td></tr>}
                {printInv.other_charges > 0 && <tr><td className="p-3">{printInv.other_description || 'Other Charges'}</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.other_charges)}</td></tr>}
                <tr className="bg-slate-50 font-extrabold text-sm"><td className="p-3">Total Billed</td><td className="p-3 text-right tabular-nums">{formatZAR(printInv.total_amount)}</td></tr>
                <tr><td className="p-3 text-emerald-700 font-bold">Less: Payments Received</td><td className="p-3 text-right tabular-nums text-emerald-700 font-bold">-{formatZAR(printInv.amount_paid)}</td></tr>
                <tr className="bg-slate-900 text-white font-extrabold text-sm"><td className="p-3">Balance Due</td><td className="p-3 text-right tabular-nums">{formatZAR(Math.max(0, printInv.total_amount - printInv.amount_paid))}</td></tr>
              </tbody>
            </table>
          </div>
        )}
      </PrintableModal>

      {/* Printable Landlord Statement */}
      <PrintableModal open={Boolean(printStmt)} onClose={() => setPrintStmt(null)} title="Landlord Monthly Remittance Statement" docRef={printStmt?.statement_number}>
        {printStmt && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold uppercase text-slate-500">Property Owner</p>
                <p className="text-sm font-bold text-slate-900 mt-1">{printStmt.entity_name || printStmt.landlord_name}</p>
                <p className="text-slate-600">EFT Bank: {printStmt.bank_name} ({printStmt.bank_account_masked})</p>
              </div>
              <div className="text-right">
                <p>Remittance Period: <strong>{formatPeriod(printStmt.billing_period)}</strong></p>
                <p>Status: <strong>{printStmt.status}</strong></p>
                {printStmt.payout_reference && <p>EFT Reference: <span className="font-mono">{printStmt.payout_reference}</span></p>}
              </div>
            </div>
            <table className="w-full border border-slate-200">
              <tbody className="divide-y divide-slate-200">
                <tr className="font-bold"><td className="p-3">Gross Rental & Utilities Collected</td><td className="p-3 text-right tabular-nums">{formatZAR(printStmt.gross_collected)}</td></tr>
                <tr><td className="p-3">Less: Management Commission ({printStmt.commission_pct}% excl. VAT)</td><td className="p-3 text-right tabular-nums text-rose-700">-{formatZAR(printStmt.management_fee_excl_vat)}</td></tr>
                <tr><td className="p-3">Less: VAT on Management Commission (15%)</td><td className="p-3 text-right tabular-nums text-rose-700">-{formatZAR(printStmt.vat_on_fee)}</td></tr>
                <tr><td className="p-3">Less: Approved Maintenance Deductions</td><td className="p-3 text-right tabular-nums">-{formatZAR(printStmt.maintenance_deductions)}</td></tr>
                <tr><td className="p-3">Less: Body Corporate Levies / Municipal Disbursements</td><td className="p-3 text-right tabular-nums">-{formatZAR(printStmt.municipal_levy_deductions)}</td></tr>
                <tr className="bg-emerald-950 text-white font-extrabold text-sm"><td className="p-3">Net Remittance Payable to Owner</td><td className="p-3 text-right tabular-nums">{formatZAR(printStmt.net_payout)}</td></tr>
              </tbody>
            </table>
            {printStmt.notes && <p className="text-slate-600 italic">Agent Notes: {printStmt.notes}</p>}
          </div>
        )}
      </PrintableModal>
    </div>
  );
}
