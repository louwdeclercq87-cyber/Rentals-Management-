import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Star, ShieldCheck, ArrowRight, Search, Scale, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch, formatZAR } from '../../api.ts';
import { StatusBadge, TabBar, Modal, SlideOverDrawer } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { MaintenanceTicket, Contractor, Property } from '../../types.ts';

function getSlaBadge(t: MaintenanceTicket) {
  if (t.status === 'Completed') return null;
  const created = new Date(t.created_at.replace(' ', 'T') + (t.created_at.includes('T') ? '' : 'Z')).getTime();
  const now = new Date('2026-12-24T10:00:00Z').getTime();
  const hrs = Math.max(0, Math.round((now - created) / (1000 * 60 * 60)));
  const limitHrs = t.priority === 'Emergency' ? 24 : t.priority === 'High' ? 72 : 168;
  if (hrs > limitHrs) {
    return { label: `SLA Breached (${Math.floor(hrs / 24)}d open)`, cls: 'bg-rose-100 text-rose-800 border-rose-200' };
  }
  return { label: `Within SLA (${hrs < 24 ? `${hrs}h` : `${Math.floor(hrs / 24)}d`})`, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
}

export function MaintenanceView() {
  const { showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('tickets');
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [activeTicket, setActiveTicket] = useState<MaintenanceTicket | null>(null);
  const [showNewTicket, setShowNewTicket] = useState(false);
  const [showNewContractor, setShowNewContractor] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [quoteForm, setQuoteForm] = useState({
    contractor_id: '',
    contractor_name: '',
    amount: '',
    lead_time_days: '2',
    scope_notes: '',
  });

  const [newTicket, setNewTicket] = useState({
    unit_id: '',
    title: '',
    description: '',
    category: 'Plumbing & Geysers',
    priority: 'Medium',
    access_instructions: '',
  });

  const [manageForm, setManageForm] = useState({
    contractor_id: '',
    status: '',
    quoted_amount: '',
    quote_description: '',
    final_cost: '',
    cost_responsibility: 'Landlord',
    scheduled_date: '',
    request_landlord_approval: false,
  });

  const [newContractor, setNewContractor] = useState({
    company_name: '',
    contact_person: '',
    trade: 'Plumbing & Geysers',
    phone: '',
    email: '',
    callout_fee: '600',
  });

  const loadData = useCallback(async () => {
    const [mRes, pRes] = await Promise.all([
      apiFetch<{ tickets: MaintenanceTicket[]; contractors: Contractor[] }>('/api/maintenance'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setTickets(mRes.tickets);
    setContractors(mRes.contractors);
    setProperties(pRes.properties);
    const firstUnit = pRes.properties[0]?.units[0];
    if (firstUnit && !newTicket.unit_id) {
      setNewTicket((prev) => ({ ...prev, unit_id: String(firstUnit.id) }));
    }
  }, [newTicket.unit_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openTicket(t: MaintenanceTicket) {
    setActiveTicket(t);
    setManageForm({
      contractor_id: t.contractor_id ? String(t.contractor_id) : '',
      status: t.status,
      quoted_amount: t.quoted_amount !== null ? String(t.quoted_amount) : '',
      quote_description: t.quote_description || '',
      final_cost: t.final_cost !== null ? String(t.final_cost) : '',
      cost_responsibility: t.cost_responsibility || 'Landlord',
      scheduled_date: t.scheduled_date || '',
      request_landlord_approval: false,
    });
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/maintenance', { method: 'POST', body: JSON.stringify(newTicket) });
    showToast('Work order logged.');
    setShowNewTicket(false);
    setNewTicket({ ...newTicket, title: '', description: '' });
    await loadData();
    await refreshBadges();
  }

  async function handleUpdateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTicket) return;
    const res = await apiFetch<{ status: string; landlord_approval_status: string }>(`/api/maintenance/${activeTicket.id}`, {
      method: 'PUT',
      body: JSON.stringify(manageForm),
    });
    if (res.landlord_approval_status === 'Pending') {
      showToast(`Quote exceeds ${activeTicket.landlord_name}'s mandate limit — routed to Landlord Portal for approval.`, 'info');
    } else {
      showToast(`Updated work order ${activeTicket.ticket_code} (${res.status})`);
    }
    setActiveTicket(null);
    await loadData();
    await refreshBadges();
  }

  async function handleAddContractor(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/maintenance/contractors', { method: 'POST', body: JSON.stringify(newContractor) });
    showToast(`Added ${newContractor.company_name} to vetted vendor panel`);
    setShowNewContractor(false);
    await loadData();
  }

  async function handleAddQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTicket) return;
    try {
      await apiFetch(`/api/maintenance/${activeTicket.id}/quotes`, {
        method: 'POST',
        body: JSON.stringify(quoteForm),
      });
      showToast('Added competing quote for side-by-side comparison.');
      setQuoteForm({ contractor_id: '', contractor_name: '', amount: '', lead_time_days: '2', scope_notes: '' });
      const mRes = await apiFetch<{ tickets: MaintenanceTicket[]; contractors: Contractor[] }>('/api/maintenance');
      setTickets(mRes.tickets);
      const updated = mRes.tickets.find((x) => x.id === activeTicket.id);
      if (updated) setActiveTicket(updated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log quote', 'error');
    }
  }

  async function handleAcceptQuote(quoteId: number) {
    if (!activeTicket) return;
    try {
      const res = await apiFetch<{ status: string; needsLandlord: boolean }>(
        `/api/maintenance/${activeTicket.id}/quotes/${quoteId}/accept`,
        { method: 'POST' }
      );
      showToast(
        res.needsLandlord
          ? 'Quote accepted — exceeds owner mandate limit, routed to Landlord Portal for sign-off!'
          : 'Quote accepted & auto-approved within owner mandate!',
        res.needsLandlord ? 'info' : 'success'
      );
      setActiveTicket(null);
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to accept quote', 'error');
    }
  }

  const filteredTickets = tickets.filter((t) => {
    if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return `${t.ticket_code} ${t.title} ${t.property_name} ${t.unit_number} ${t.contractor_name || ''}`.toLowerCase().includes(q);
    }
    return true;
  });

  const openTicketsCount = tickets.filter((t) => t.status !== 'Completed').length;
  const pendingOwnerCount = tickets.filter((t) => t.status === 'Pending Landlord Approval').length;
  const totalMaintSpend = tickets.reduce((s, t) => s + Number(t.final_cost ?? t.quoted_amount ?? 0), 0);

  const allUnits = properties.flatMap((p) => p.units.map((u) => ({ ...u, property_name: p.name })));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Maintenance Work Orders & Vendor Panel</h2>
          <p className="text-sm text-slate-500">
            Assign vetted SA contractors, capture quotes, auto-route amounts exceeding owner mandate limits, and allocate repair costs.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowNewContractor(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold"
          >
            + Add Contractor
          </button>
          <button
            onClick={() => setShowNewTicket(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Log Work Order
          </button>
        </div>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'tickets', label: 'Work Orders', count: tickets.length },
          { id: 'contractors', label: 'Vetted Contractor Panel', count: contractors.length },
        ]}
      />

      {tab === 'tickets' ? (
        <div className="space-y-4">
          {/* Spend & SLA Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Open Work Orders</p>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5">{openTicketsCount}</p>
            </div>
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4">
              <p className="text-[11px] font-bold uppercase text-amber-800">Awaiting Owner Sign-Off</p>
              <p className="text-xl font-extrabold text-amber-900 mt-0.5">{pendingOwnerCount}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Committed Spend</p>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">{formatZAR(totalMaintSpend)}</p>
            </div>
            <div className="bg-slate-900 text-white rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-emerald-300">Vetted Vendors</p>
              <p className="text-xl font-extrabold mt-0.5">{contractors.length}</p>
            </div>
          </div>

          {/* Search & Priority Filters */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket code, property, issue, or vendor..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Emergency', 'High', 'Medium', 'Low'].map((pr) => (
                <button
                  key={pr}
                  onClick={() => setPriorityFilter(pr)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    priorityFilter === pr
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {pr}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
          {filteredTickets.map((t) => {
            const sla = getSlaBadge(t);
            const quoteCount = t.quotes?.length || 0;
            return (
            <div
              key={t.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-slate-300 transition-all"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">{t.ticket_code}</span>
                  <StatusBadge value={t.priority} />
                  <StatusBadge value={t.status} />
                  {sla && (
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${sla.cls}`}>
                      <Clock className="w-3 h-3" /> {sla.label}
                    </span>
                  )}
                  {quoteCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                      <Scale className="w-3 h-3" /> {quoteCount} Quote{quoteCount === 1 ? '' : 's'}
                    </span>
                  )}
                  {t.landlord_approval_status !== 'Not Required' && (
                    <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                      Owner Quote: {t.landlord_approval_status}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{t.title}</h3>
                <p className="text-xs text-slate-600">{t.description}</p>
                <p className="text-xs text-slate-500">
                  <strong>{t.unit_number}, {t.property_name}</strong> • Owner: {t.landlord_name} (Auto-approve limit {formatZAR(t.maintenance_auto_approve_limit)})
                  {t.contractor_name && <> • Vendor: <strong className="text-slate-800">{t.contractor_name}</strong></>}
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  {t.quoted_amount !== null && (
                    <p className="text-xs text-slate-500">Quote: <strong className="text-slate-900 tabular-nums">{formatZAR(t.quoted_amount)}</strong></p>
                  )}
                  {t.final_cost !== null && (
                    <p className="text-xs text-emerald-700">Final: <strong className="tabular-nums">{formatZAR(t.final_cost)}</strong></p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-0.5">Payable by: {t.cost_responsibility}</p>
                </div>
                <button
                  onClick={() => openTicket(t)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
                >
                  Manage <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            );
          })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {contractors.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-base font-extrabold text-slate-900">{c.company_name}</h4>
                  <p className="text-xs font-semibold text-emerald-700">{c.trade}</p>
                </div>
                <span className="flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200">
                  <Star className="w-3.5 h-3.5 fill-amber-500" /> {c.rating}
                </span>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <p>Contact: <strong>{c.contact_person}</strong></p>
                <p>Phone: {c.phone} • {c.email}</p>
                <p>Standard Callout Fee: <strong className="tabular-nums">{formatZAR(c.callout_fee)}</strong></p>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                <ShieldCheck className="w-4 h-4" /> Public Liability & COC Registered
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Manage Work Order Drawer */}
      <SlideOverDrawer
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={`Work Order ${activeTicket?.ticket_code || ''}`}
        subtitle={activeTicket ? `${activeTicket.unit_number}, ${activeTicket.property_name} • Landlord Auto-Approve Limit: ${formatZAR(activeTicket.maintenance_auto_approve_limit)}` : ''}
      >
        {activeTicket && (
          <form onSubmit={handleUpdateTicket} className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-900 text-sm">{activeTicket.title}</p>
              <p className="text-slate-600">{activeTicket.description}</p>
              {activeTicket.access_instructions && <p className="text-indigo-700 pt-1">Access: {activeTicket.access_instructions}</p>}
              {activeTicket.landlord_notes && <p className="text-amber-800 pt-1"><strong>Landlord Note:</strong> {activeTicket.landlord_notes}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Assign Contractor</label>
                <select value={manageForm.contractor_id} onChange={(e) => setManageForm({ ...manageForm, contractor_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                  <option value="">-- Unassigned --</option>
                  {contractors.map((c) => (
                    <option key={c.id} value={c.id}>{c.company_name} ({c.trade})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Workflow Status</label>
                <select value={manageForm.status} onChange={(e) => setManageForm({ ...manageForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                  <option>Reported</option>
                  <option>Awaiting Quote</option>
                  <option>Pending Landlord Approval</option>
                  <option>Approved & Scheduled</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Quoted Amount (R)</label>
                <input type="number" step="0.01" value={manageForm.quoted_amount} onChange={(e) => setManageForm({ ...manageForm, quoted_amount: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Scheduled Date/Time</label>
                <input value={manageForm.scheduled_date} onChange={(e) => setManageForm({ ...manageForm, scheduled_date: e.target.value })} placeholder="2026-12-10 09:00" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Quote Scope Description</label>
              <textarea rows={2} value={manageForm.quote_description} onChange={(e) => setManageForm({ ...manageForm, quote_description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Final Invoice Cost (R)</label>
                <input type="number" step="0.01" value={manageForm.final_cost} onChange={(e) => setManageForm({ ...manageForm, final_cost: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Cost Responsibility</label>
                <select value={manageForm.cost_responsibility} onChange={(e) => setManageForm({ ...manageForm, cost_responsibility: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                  <option>Landlord</option>
                  <option>Tenant</option>
                  <option>Body Corporate / Warranty</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <input
                id="req-approval"
                type="checkbox"
                checked={manageForm.request_landlord_approval}
                onChange={(e) => setManageForm({ ...manageForm, request_landlord_approval: e.target.checked })}
              />
              <label htmlFor="req-approval" className="font-semibold">
                Explicitly route to Landlord Portal for quote sign-off (auto-triggers whenever quote &gt; {formatZAR(activeTicket.maintenance_auto_approve_limit)})
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setActiveTicket(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Save Work Order</button>
            </div>
          </form>
        )}

        {/* Multi-Quote Side-by-Side Comparison Engine */}
        {activeTicket && (
          <div className="mt-6 pt-5 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-indigo-600" />
                Competing Contractor Quotes ({activeTicket.quotes?.length || 0})
              </h4>
              <span className="text-[11px] text-slate-500">Compare quotes before assigning</span>
            </div>

            {activeTicket.quotes && activeTicket.quotes.length > 0 && (() => {
              const lowestAmt = Math.min(...activeTicket.quotes.map((q) => q.amount));
              return (
                <div className="space-y-2">
                  {activeTicket.quotes.map((q) => (
                    <div key={q.id} className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      q.status === 'Accepted' ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-slate-900">{q.contractor_name}</span>
                          {q.amount === lowestAmt && activeTicket.quotes!.length > 1 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-100 text-emerald-800">Lowest Quote</span>
                          )}
                          <StatusBadge value={q.status} />
                        </div>
                        <p className="text-slate-600 mt-0.5">
                          <strong className="text-slate-900 tabular-nums">{formatZAR(q.amount)}</strong> • Lead time: {q.lead_time_days}d
                          {q.scope_notes ? ` • ${q.scope_notes}` : ''}
                        </p>
                      </div>
                      {q.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleAcceptQuote(q.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Accept &amp; Assign
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}

            <form onSubmit={handleAddQuote} className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2.5 text-xs">
              <p className="font-extrabold text-indigo-950">+ Log Competing Quote</p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={quoteForm.contractor_id}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const found = contractors.find((c) => String(c.id) === cid);
                    setQuoteForm({ ...quoteForm, contractor_id: cid, contractor_name: found?.company_name || quoteForm.contractor_name });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">Select panel vendor (or type below)</option>
                  {contractors.map((c) => (
                    <option key={c.id} value={c.id}>{c.company_name}</option>
                  ))}
                </select>
                <input
                  value={quoteForm.contractor_name}
                  onChange={(e) => setQuoteForm({ ...quoteForm, contractor_name: e.target.value })}
                  placeholder="Vendor name"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  type="number"
                  step="0.01"
                  value={quoteForm.amount}
                  onChange={(e) => setQuoteForm({ ...quoteForm, amount: e.target.value })}
                  placeholder="Quote ZAR *"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
                <input
                  type="number"
                  min="1"
                  value={quoteForm.lead_time_days}
                  onChange={(e) => setQuoteForm({ ...quoteForm, lead_time_days: e.target.value })}
                  placeholder="Lead days"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
                <input
                  value={quoteForm.scope_notes}
                  onChange={(e) => setQuoteForm({ ...quoteForm, scope_notes: e.target.value })}
                  placeholder="Scope / warranty note"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                Add Quote to Comparison
              </button>
            </form>
          </div>
        )}
      </SlideOverDrawer>

      {/* Log New Ticket Modal */}
      <Modal open={showNewTicket} onClose={() => setShowNewTicket(false)} title="Log Maintenance Work Order">
        <form onSubmit={handleCreateTicket} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Unit *</label>
            <select value={newTicket.unit_id} onChange={(e) => setNewTicket({ ...newTicket, unit_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              {allUnits.map((u) => (
                <option key={u.id} value={u.id}>{u.property_name} — {u.unit_number}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Issue Title *</label>
            <input required value={newTicket.title} onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })} placeholder="e.g. Geyser thermostat tripping DB" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
              <select value={newTicket.category} onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Plumbing & Geysers</option>
                <option>Electrical & Solar</option>
                <option>Security & Locks</option>
                <option>Waterproofing & General</option>
                <option>HVAC & Commercial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Priority</label>
              <select value={newTicket.priority} onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Emergency</option>
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Description *</label>
            <textarea required rows={3} value={newTicket.description} onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewTicket(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Create Work Order</button>
          </div>
        </form>
      </Modal>

      {/* Add Contractor Modal */}
      <Modal open={showNewContractor} onClose={() => setShowNewContractor(false)} title="Add Vetted Contractor">
        <form onSubmit={handleAddContractor} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Company Name *</label>
              <input required value={newContractor.company_name} onChange={(e) => setNewContractor({ ...newContractor, company_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Trade *</label>
              <input required value={newContractor.trade} onChange={(e) => setNewContractor({ ...newContractor, trade: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Contact Person</label>
              <input value={newContractor.contact_person} onChange={(e) => setNewContractor({ ...newContractor, contact_person: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Phone *</label>
              <input required value={newContractor.phone} onChange={(e) => setNewContractor({ ...newContractor, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Callout Fee (R)</label>
              <input type="number" value={newContractor.callout_fee} onChange={(e) => setNewContractor({ ...newContractor, callout_fee: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewContractor(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Add Vendor</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
