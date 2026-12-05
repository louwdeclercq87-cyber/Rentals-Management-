import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Wrench, Calendar, Phone } from 'lucide-react';
import { apiFetch } from '../../api.ts';
import { StatusBadge, Modal } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { MaintenanceTicket } from '../../types.ts';

const STEPS = ['Reported', 'Pending Landlord Approval', 'Approved & Scheduled', 'In Progress', 'Completed'];

export function TenantMaintenance() {
  const { showToast, refreshBadges } = useAuth();
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Plumbing & Geysers',
    priority: 'Medium',
    description: '',
    access_instructions: '',
  });

  const loadData = useCallback(async () => {
    const res = await apiFetch<{ tickets: MaintenanceTicket[] }>('/api/maintenance');
    setTickets(res.tickets);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/maintenance', { method: 'POST', body: JSON.stringify(form) });
      showToast('Maintenance request submitted to your Managing Agent.');
      setShowNew(false);
      setForm({ title: '', category: 'Plumbing & Geysers', priority: 'Medium', description: '', access_instructions: '' });
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log issue', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Maintenance Requests & Repair Tracker</h2>
          <p className="text-sm text-slate-500">
            Report issues in your unit and track contractor assignment, owner approval, and scheduled repair visits live.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <Plus className="w-4 h-4" /> Report Maintenance Issue
        </button>
      </div>

      <div className="space-y-4">
        {tickets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            You haven’t logged any maintenance requests yet.
          </div>
        ) : (
          tickets.map((t) => {
            const activeStepIdx = Math.max(0, STEPS.indexOf(t.status === 'Awaiting Quote' ? 'Reported' : t.status));
            return (
              <div key={t.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{t.ticket_code}</span>
                      <StatusBadge value={t.priority} />
                      <StatusBadge value={t.status} />
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 mt-1.5">{t.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{t.description}</p>
                  </div>
                  {t.contractor_name && (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs shrink-0">
                      <p className="font-bold text-indigo-950 flex items-center gap-1"><Wrench className="w-3.5 h-3.5" /> {t.contractor_name}</p>
                      {t.contractor_phone && <p className="text-indigo-800 flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3" /> {t.contractor_phone}</p>}
                      {t.scheduled_date && <p className="text-indigo-700 flex items-center gap-1 mt-0.5"><Calendar className="w-3 h-3" /> {t.scheduled_date}</p>}
                    </div>
                  )}
                </div>

                {/* Progress Steps */}
                <div className="grid grid-cols-5 gap-1.5 pt-2">
                  {STEPS.map((st, idx) => (
                    <div key={st} className="space-y-1">
                      <div className={`h-1.5 rounded-full ${idx <= activeStepIdx ? 'bg-indigo-600' : 'bg-slate-200'}`} />
                      <p className={`text-[10px] font-semibold truncate ${idx <= activeStepIdx ? 'text-indigo-800' : 'text-slate-400'}`}>{st}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Report a Maintenance Issue">
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Issue Summary *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Kitchen sink P-trap leaking" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Plumbing & Geysers</option>
                <option>Electrical & Solar</option>
                <option>Security & Locks</option>
                <option>Waterproofing & General</option>
                <option>Appliances</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Urgency</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Emergency</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Detailed Description *</label>
            <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the room and issue clearly..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Access Instructions / Preferred Times</label>
            <input value={form.access_instructions} onChange={(e) => setForm({ ...form, access_instructions: e.target.value })} placeholder="e.g. Gate code / available after 15:00" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">Submit Ticket</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
