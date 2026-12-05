import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, ShieldCheck, Calendar, CheckCircle2, Sparkles } from 'lucide-react';
import { apiFetch, formatZAR } from '../../api.ts';
import { StatusBadge, Modal } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Application, Property } from '../../types.ts';

const STAGES = [
  'All',
  'New Inquiry',
  'Viewing Scheduled',
  'FICA & Credit Vetting',
  'Landlord Review',
  'Approved',
  'Onboarded',
  'Declined',
];

export function ApplicationsView() {
  const { showToast, refreshBadges } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [stageFilter, setStageFilter] = useState('All');
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);

  const [form, setForm] = useState({
    unit_id: '',
    applicant_name: '',
    applicant_email: '',
    applicant_phone: '',
    id_number: '',
    employer_name: '',
    net_monthly_income: '55000',
    credit_score: '695',
    fica_complete: false,
    viewing_date: '2026-12-08 14:00',
    desired_move_in: '2027-01-01',
    proposed_lease_months: '12',
    stage: 'Viewing Scheduled',
    agent_notes: '',
  });

  const loadData = useCallback(async () => {
    const [appRes, propRes] = await Promise.all([
      apiFetch<{ applications: Application[] }>('/api/applications'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setApplications(appRes.applications);
    setProperties(propRes.properties);
    const availableUnits = propRes.properties.flatMap((p) => p.units.filter((u) => u.status !== 'Occupied'));
    if (availableUnits.length > 0 && !form.unit_id) {
      setForm((prev) => ({ ...prev, unit_id: String(availableUnits[0].id) }));
    }
  }, [form.unit_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = stageFilter === 'All' ? applications : applications.filter((a) => a.stage === stageFilter);
  const allUnits = properties.flatMap((p) => p.units.map((u) => ({ ...u, property_name: p.name })));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/applications', { method: 'POST', body: JSON.stringify(form) });
      showToast(`Application created for ${form.applicant_name}`);
      setShowNew(false);
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create application', 'error');
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    await apiFetch(`/api/applications/${editing.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        stage: editing.stage,
        credit_score: editing.credit_score,
        fica_complete: editing.fica_complete === 1,
        viewing_date: editing.viewing_date,
        agent_notes: editing.agent_notes,
      }),
    });
    showToast(`Updated ${editing.applicant_name}'s vetting record`);
    setEditing(null);
    await loadData();
    await refreshBadges();
  }

  async function handleOnboard(app: Application) {
    if (!confirm(`Onboard ${app.applicant_name} into ${app.unit_number} (${app.property_name})? This creates the Tenant profile, Active Lease, Trust Deposit Ref, Initial Invoice, and Ingoing Inspection.`)) {
      return;
    }
    try {
      const res = await apiFetch<{ leaseCode: string }>(`/api/applications/${app.id}/onboard`, { method: 'POST' });
      showToast(`Onboarded! Lease ${res.leaseCode}, move-in invoice & Ingoing Inspection created.`);
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Onboarding failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Applications, Viewings & TPN/FICA Screening</h2>
          <p className="text-sm text-slate-500">
            Track inquiries, verify SA 30% rent-to-income affordability, route to landlords, and onboard approved tenants in one click.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <UserPlus className="w-4 h-4" /> Log Applicant
        </button>
      </div>

      {/* Stage Filter */}
      <div className="flex flex-wrap gap-1.5">
        {STAGES.map((st) => (
          <button
            key={st}
            onClick={() => setStageFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              stageFilter === st
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Applicant Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((app) => {
          const ratio = app.net_monthly_income > 0 ? Math.round((app.market_rent / app.net_monthly_income) * 1000) / 10 : 0;
          const ratioCls = ratio <= 30 ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : ratio <= 35 ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-rose-700 bg-rose-50 border-rose-200';

          return (
            <div key={app.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">{app.applicant_name}</h3>
                    <p className="text-xs text-slate-500">{app.applicant_email} • {app.applicant_phone}</p>
                    <p className="text-xs font-semibold text-slate-700 mt-1">
                      Applying for: <span className="text-emerald-700">{app.unit_number}, {app.property_name}</span> ({formatZAR(app.market_rent)}/mo)
                    </p>
                  </div>
                  <StatusBadge value={app.stage} />
                </div>

                {/* Vetting Metrics */}
                <div className="grid grid-cols-3 gap-2.5 mt-4">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] font-bold uppercase text-slate-500">TPN Credit</p>
                    <p className={`text-sm font-extrabold mt-0.5 tabular-nums ${app.credit_score >= 670 ? 'text-emerald-700' : app.credit_score >= 600 ? 'text-amber-700' : 'text-rose-700'}`}>
                      {app.credit_score} {app.credit_score >= 670 ? '(Good)' : '(Review)'}
                    </p>
                  </div>
                  <div className={`p-2.5 rounded-xl border ${ratioCls}`}>
                    <p className="text-[10px] font-bold uppercase opacity-80">Affordability</p>
                    <p className="text-sm font-extrabold mt-0.5 tabular-nums">{ratio}% of Net</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] font-bold uppercase text-slate-500">FICA Pack</p>
                    <p className={`text-xs font-extrabold mt-1 flex items-center gap-1 ${app.fica_complete ? 'text-emerald-700' : 'text-amber-700'}`}>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {app.fica_complete ? 'Verified' : 'Pending Docs'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-600 space-y-1">
                  <p><strong>Employer:</strong> {app.employer_name || '—'} • <strong>Net Income:</strong> {formatZAR(app.net_monthly_income)}/mo</p>
                  {app.viewing_date && (
                    <p className="flex items-center gap-1 text-indigo-700 font-medium">
                      <Calendar className="w-3.5 h-3.5" /> Viewing: {app.viewing_date}
                    </p>
                  )}
                  {app.agent_notes && <p className="text-slate-500 italic">"{app.agent_notes}"</p>}
                  {app.landlord_recommendation && (
                    <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mt-1">
                      <strong>Owner Note:</strong> {app.landlord_recommendation}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">Move-in: <strong>{app.desired_move_in}</strong> ({app.proposed_lease_months} mo)</span>
                <div className="flex gap-2">
                  {app.stage !== 'Onboarded' && (
                    <button
                      onClick={() => setEditing(app)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700"
                    >
                      Update Vetting
                    </button>
                  )}
                  {(app.stage === 'Approved' || app.stage === 'Landlord Review') && (
                    <button
                      onClick={() => handleOnboard(app)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Approve & Onboard Lease
                    </button>
                  )}
                  {app.stage === 'Onboarded' && (
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Lease Active
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Applicant Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Log New Rental Application">
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Target Unit *</label>
            <select value={form.unit_id} onChange={(e) => setForm({ ...form, unit_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              {allUnits.map((u) => (
                <option key={u.id} value={u.id}>{u.property_name} — {u.unit_number} ({formatZAR(u.market_rent)} • {u.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
              <input required value={form.applicant_name} onChange={(e) => setForm({ ...form, applicant_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email *</label>
              <input required type="email" value={form.applicant_email} onChange={(e) => setForm({ ...form, applicant_email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Phone</label>
              <input value={form.applicant_phone} onChange={(e) => setForm({ ...form, applicant_phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">SA ID / Reg Number</label>
              <input value={form.id_number} onChange={(e) => setForm({ ...form, id_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Employer</label>
              <input value={form.employer_name} onChange={(e) => setForm({ ...form, employer_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Net Income (R)</label>
              <input type="number" value={form.net_monthly_income} onChange={(e) => setForm({ ...form, net_monthly_income: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">TPN Score</label>
              <input type="number" value={form.credit_score} onChange={(e) => setForm({ ...form, credit_score: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input id="fica-cb" type="checkbox" checked={form.fica_complete} onChange={(e) => setForm({ ...form, fica_complete: e.target.checked })} />
            <label htmlFor="fica-cb" className="text-xs font-semibold text-slate-700">FICA Pack Verified (ID, Proof of Residence, 3-Mo Bank Statements)</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save Applicant</button>
          </div>
        </form>
      </Modal>

      {/* Edit Vetting Modal */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Update Screening — ${editing?.applicant_name || ''}`}>
        {editing && (
          <form onSubmit={handleUpdate} className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Pipeline Stage</label>
                <select
                  value={editing.stage}
                  onChange={(e) => setEditing({ ...editing, stage: e.target.value as Application['stage'] })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {STAGES.filter((s) => s !== 'All' && s !== 'Onboarded').map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">TPN Credit Score</label>
                <input
                  type="number"
                  value={editing.credit_score}
                  onChange={(e) => setEditing({ ...editing, credit_score: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Viewing Date & Time</label>
              <input
                value={editing.viewing_date}
                onChange={(e) => setEditing({ ...editing, viewing_date: e.target.value })}
                placeholder="e.g. 2026-12-09 15:00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="edit-fica"
                type="checkbox"
                checked={editing.fica_complete === 1}
                onChange={(e) => setEditing({ ...editing, fica_complete: e.target.checked ? 1 : 0 })}
              />
              <label htmlFor="edit-fica" className="text-xs font-semibold text-slate-700">FICA Documents Verified</label>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Agent Vetting Notes</label>
              <textarea
                rows={3}
                value={editing.agent_notes}
                onChange={(e) => setEditing({ ...editing, agent_notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
