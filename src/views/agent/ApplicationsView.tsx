import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, ShieldCheck, Calendar, CheckCircle2, Sparkles, CalendarDays, Link2, ArrowRight } from 'lucide-react';
import { apiFetch, formatZAR } from '../../api.ts';
import { StatusBadge, Modal } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Application, Property, PropertyViewing } from '../../types.ts';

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

export function ApplicationsView({ onNavigate }: { onNavigate?: (view: string) => void }) {
  const { showToast, refreshBadges } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [viewings, setViewings] = useState<PropertyViewing[]>([]);
  const [stageFilter, setStageFilter] = useState('All');
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const [schedulingApp, setSchedulingApp] = useState<Application | null>(null);
  const [scheduleViewingForm, setScheduleViewingForm] = useState({
    date: '2026-12-09',
    time: '14:00',
    feedback: '',
  });

  const [form, setForm] = useState({
    viewing_id: '',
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
    create_calendar_viewing: true,
    desired_move_in: '2027-01-01',
    proposed_lease_months: '12',
    stage: 'Viewing Scheduled',
    agent_notes: '',
  });

  const loadData = useCallback(async () => {
    const [appRes, propRes, leadsRes] = await Promise.all([
      apiFetch<{ applications: Application[] }>('/api/applications'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
      apiFetch<{ viewings: PropertyViewing[] }>('/api/leads'),
    ]);
    setApplications(appRes.applications);
    setProperties(propRes.properties);
    setViewings(leadsRes.viewings || []);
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
  const unlinkedViewings = viewings.filter((v) => !(v.linked_application_id || v.application_id) && v.status !== 'Cancelled');

  function handleSelectExistingViewing(viewingIdStr: string) {
    if (!viewingIdStr) {
      setForm((prev) => ({ ...prev, viewing_id: '' }));
      return;
    }
    const v = viewings.find((item) => String(item.id) === viewingIdStr);
    if (!v) return;
    setForm((prev) => ({
      ...prev,
      viewing_id: viewingIdStr,
      unit_id: v.unit_id ? String(v.unit_id) : prev.unit_id,
      applicant_name: v.lead_name || prev.applicant_name,
      applicant_email: v.lead_email || `${(v.lead_name || 'applicant').toLowerCase().replace(/\s+/g, '.')}@prospect.co.za`,
      applicant_phone: v.lead_phone || prev.applicant_phone,
      viewing_date: v.viewing_date || prev.viewing_date,
      stage: v.status === 'Attended' ? 'FICA & Credit Vetting' : 'Viewing Scheduled',
      agent_notes: v.feedback ? `From viewing (${v.viewing_date}): ${v.feedback}` : prev.agent_notes,
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          viewing_id: form.viewing_id ? Number(form.viewing_id) : undefined,
        }),
      });
      showToast(
        form.viewing_id
          ? `Application created & linked to viewing for ${form.applicant_name}`
          : form.create_calendar_viewing && form.viewing_date
          ? `Application created & viewing added to calendar for ${form.applicant_name}`
          : `Application created for ${form.applicant_name}`
      );
      setShowNew(false);
      setForm((prev) => ({
        ...prev,
        viewing_id: '',
        applicant_name: '',
        applicant_email: '',
        applicant_phone: '',
        id_number: '',
        employer_name: '',
        agent_notes: '',
      }));
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create application', 'error');
    }
  }

  async function handleScheduleViewingForApp(e: React.FormEvent) {
    e.preventDefault();
    if (!schedulingApp) return;
    try {
      await apiFetch(`/api/applications/${schedulingApp.id}/schedule-viewing`, {
        method: 'POST',
        body: JSON.stringify({
          viewing_date: `${scheduleViewingForm.date} ${scheduleViewingForm.time}`,
          feedback: scheduleViewingForm.feedback,
        }),
      });
      showToast(`Viewing scheduled on ${scheduleViewingForm.date} at ${scheduleViewingForm.time} & linked to ${schedulingApp.applicant_name}'s application.`);
      setSchedulingApp(null);
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to schedule viewing', 'error');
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
        <div className="flex flex-wrap gap-2 self-start">
          {onNavigate && (
            <button
              onClick={() => onNavigate('calendar')}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <CalendarDays className="w-4 h-4 text-emerald-600" /> Viewing Calendar
            </button>
          )}
          <button
            onClick={() => setShowNew(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <UserPlus className="w-4 h-4" /> Log Applicant
          </button>
        </div>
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

                <div className="mt-3 text-xs text-slate-600 space-y-1.5">
                  <p><strong>Employer:</strong> {app.employer_name || '—'} • <strong>Net Income:</strong> {formatZAR(app.net_monthly_income)}/mo</p>
                  {app.viewing_id ? (
                    <div className="p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-200/80 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-indigo-900 font-bold">
                          <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                          Linked Viewing: {app.linked_viewing_date || app.viewing_date}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {app.viewing_status && <StatusBadge value={app.viewing_status} />}
                          {app.viewing_interest_level && app.viewing_interest_level !== 'Pending' && (
                            <StatusBadge value={app.viewing_interest_level} />
                          )}
                        </div>
                      </div>
                      {app.viewing_feedback && (
                        <p className="text-[11px] text-indigo-900/80 italic">"{app.viewing_feedback}"</p>
                      )}
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('calendar')}
                          className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
                        >
                          View on Calendar <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ) : app.viewing_date ? (
                    <p className="flex items-center gap-1 text-indigo-700 font-medium">
                      <Calendar className="w-3.5 h-3.5" /> Viewing: {app.viewing_date}
                    </p>
                  ) : null}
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
                <div className="flex flex-wrap gap-2">
                  {!app.viewing_id && app.stage !== 'Onboarded' && app.stage !== 'Declined' && (
                    <button
                      onClick={() => {
                        setSchedulingApp(app);
                        setScheduleViewingForm({ date: '2026-12-09', time: '14:00', feedback: '' });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-indigo-800 flex items-center gap-1"
                    >
                      <CalendarDays className="w-3.5 h-3.5" /> Schedule Viewing
                    </button>
                  )}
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
          {unlinkedViewings.length > 0 && (
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
              <label className="block text-xs font-bold text-indigo-900 mb-1 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" /> Link from Existing Property Viewing (Optional)
              </label>
              <select
                value={form.viewing_id}
                onChange={(e) => handleSelectExistingViewing(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs"
              >
                <option value="">— Standalone / New Application —</option>
                {unlinkedViewings.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.lead_name} • {v.property_name}{v.unit_number ? ` (${v.unit_number})` : ''} • {v.viewing_date} ({v.status})
                  </option>
                ))}
              </select>
            </div>
          )}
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
          {!form.viewing_id && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Viewing Date & Time</label>
                <input
                  value={form.viewing_date}
                  onChange={(e) => setForm({ ...form, viewing_date: e.target.value })}
                  placeholder="e.g. 2026-12-09 14:00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <label className="flex items-center gap-2 pt-4 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.create_calendar_viewing}
                  onChange={(e) => setForm({ ...form, create_calendar_viewing: e.target.checked })}
                />
                Sync &amp; link to Viewing Calendar
              </label>
            </div>
          )}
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

      {/* Schedule Linked Viewing Modal */}
      <Modal
        open={Boolean(schedulingApp)}
        onClose={() => setSchedulingApp(null)}
        title={`Schedule Linked Viewing — ${schedulingApp?.applicant_name || ''}`}
        subtitle={schedulingApp ? `${schedulingApp.unit_number}, ${schedulingApp.property_name}` : ''}
      >
        {schedulingApp && (
          <form onSubmit={handleScheduleViewingForApp} className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Viewing Date *</label>
                <input
                  required
                  type="date"
                  value={scheduleViewingForm.date}
                  onChange={(e) => setScheduleViewingForm({ ...scheduleViewingForm, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Time *</label>
                <input
                  required
                  type="time"
                  value={scheduleViewingForm.time}
                  onChange={(e) => setScheduleViewingForm({ ...scheduleViewingForm, time: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Viewing / Access Notes</label>
              <input
                value={scheduleViewingForm.feedback}
                onChange={(e) => setScheduleViewingForm({ ...scheduleViewingForm, feedback: e.target.value })}
                placeholder="e.g. Meet at main gate, verify FICA originals during walkthrough"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSchedulingApp(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Schedule & Link Viewing</button>
            </div>
          </form>
        )}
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
