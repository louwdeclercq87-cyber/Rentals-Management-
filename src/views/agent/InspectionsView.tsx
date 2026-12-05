import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardCheck, Plus, Printer, Send } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge, Modal, SlideOverDrawer } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Inspection, InspectionItem, Property } from '../../types.ts';

export function InspectionsView() {
  const { showToast, refreshBadges } = useAuth();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [editing, setEditing] = useState<Inspection | null>(null);
  const [editItems, setEditItems] = useState<InspectionItem[]>([]);
  const [editSummary, setEditSummary] = useState('');
  const [editStatus, setEditStatus] = useState('');

  const [printInsp, setPrintInsp] = useState<Inspection | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({
    unit_id: '',
    inspection_type: 'Interim',
    scheduled_date: '2026-12-15',
    overall_summary: '',
  });

  const loadData = useCallback(async () => {
    const [iRes, pRes] = await Promise.all([
      apiFetch<{ inspections: Inspection[] }>('/api/inspections'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setInspections(iRes.inspections);
    setProperties(pRes.properties);
    const firstUnit = pRes.properties[0]?.units[0];
    if (firstUnit && !newForm.unit_id) {
      setNewForm((prev) => ({ ...prev, unit_id: String(firstUnit.id) }));
    }
  }, [newForm.unit_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openEditor(insp: Inspection) {
    setEditing(insp);
    setEditItems(insp.items.map((it) => ({ ...it })));
    setEditSummary(insp.overall_summary || '');
    setEditStatus(insp.status);
  }

  async function saveInspection(targetStatus?: string) {
    if (!editing) return;
    const finalStatus = targetStatus || editStatus;
    await apiFetch(`/api/inspections/${editing.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status: finalStatus,
        overall_summary: editSummary,
        agent_signed: true,
        items: editItems,
      }),
    });
    showToast(
      finalStatus === 'Awaiting Tenant Sign-Off'
        ? `Sent ${editing.unit_number} inspection to Tenant Portal for co-signature!`
        : 'Inspection checklist saved.'
    );
    setEditing(null);
    await loadData();
    await refreshBadges();
  }

  async function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/inspections', { method: 'POST', body: JSON.stringify(newForm) });
    showToast('Inspection scheduled with 6 standard SA room checklist items.');
    setShowNew(false);
    await loadData();
    await refreshBadges();
  }

  const allUnits = properties.flatMap((p) => p.units.map((u) => ({ ...u, property_name: p.name })));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Room-by-Room Property Inspections</h2>
          <p className="text-sm text-slate-500">
            Conduct Rental Housing Act joint Ingoing, Interim, and Outgoing inspections with tenant co-sign & deposit deduction tracking.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <Plus className="w-4 h-4" /> Schedule Inspection
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {inspections.map((insp) => (
          <div key={insp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold">{insp.inspection_type}</span>
                  <StatusBadge value={insp.status} />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 mt-1.5">
                  {insp.unit_number}, {insp.property_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Tenant: <strong>{insp.tenant_name || 'Vacant'}</strong> • Scheduled: {formatDateSA(insp.scheduled_date)}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setPrintInsp(insp)}
                  className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
                  title="Print Report"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openEditor(insp)}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" /> Inspect / Edit
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200/70">
              {insp.overall_summary || 'No summary recorded yet.'}
            </p>

            <div className="flex items-center justify-between text-xs pt-1">
              <div className="flex gap-3">
                <span className={insp.agent_signed ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                  ✓ Agent Signed: {insp.agent_signed ? 'Yes' : 'No'}
                </span>
                <span className={insp.tenant_signed ? 'text-emerald-700 font-bold' : 'text-amber-700 font-semibold'}>
                  ✓ Tenant Signed: {insp.tenant_signed ? 'Yes' : 'Pending'}
                </span>
              </div>
              {insp.estimated_deposit_deduction > 0 && (
                <span className="font-bold text-rose-700">Est. Deduction: {formatZAR(insp.estimated_deposit_deduction)}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Room-by-Room Editor Drawer */}
      <SlideOverDrawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`${editing?.inspection_type || ''} Inspection — ${editing?.unit_number || ''}`}
        subtitle={`${editing?.property_name || ''} • Tenant: ${editing?.tenant_name || 'Vacant'}`}
      >
        {editing && (
          <div className="space-y-5 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Overall Inspector Summary</label>
              <textarea
                rows={2}
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-extrabold text-slate-900">Room-by-Room Condition Checklist</h4>
              {editItems.map((item, idx) => (
                <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-slate-900">{item.room_area}</span>
                    <select
                      value={item.condition}
                      onChange={(e) => {
                        const copy = [...editItems];
                        copy[idx] = { ...copy[idx], condition: e.target.value as InspectionItem['condition'] };
                        setEditItems(copy);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                    >
                      <option>Excellent</option>
                      <option>Good</option>
                      <option>Fair (Wear & Tear)</option>
                      <option>Damaged / Action Needed</option>
                    </select>
                  </div>
                  <input
                    value={item.agent_notes}
                    onChange={(e) => {
                      const copy = [...editItems];
                      copy[idx] = { ...copy[idx], agent_notes: e.target.value };
                      setEditItems(copy);
                    }}
                    placeholder="Inspector room notes..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  {item.tenant_notes && (
                    <p className="text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                      <strong>Tenant Remark:</strong> {item.tenant_notes}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500">Est. Repair Cost (R)</label>
                      <input
                        type="number"
                        value={item.estimated_repair_cost}
                        onChange={(e) => {
                          const copy = [...editItems];
                          copy[idx] = { ...copy[idx], estimated_repair_cost: Number(e.target.value) };
                          setEditItems(copy);
                        }}
                        className="w-full px-2.5 py-1 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">Responsibility</label>
                      <select
                        value={item.responsibility}
                        onChange={(e) => {
                          const copy = [...editItems];
                          copy[idx] = { ...copy[idx], responsibility: e.target.value };
                          setEditItems(copy);
                        }}
                        className="w-full px-2.5 py-1 rounded-lg border border-slate-300 bg-white"
                      >
                        <option>None</option>
                        <option>Landlord</option>
                        <option>Tenant Deposit</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => saveInspection('In Progress')}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-100"
              >
                Save Draft
              </button>
              <button
                onClick={() => saveInspection('Awaiting Tenant Sign-Off')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Sign & Send to Tenant Portal
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Schedule Inspection Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Schedule Property Inspection">
        <form onSubmit={handleSchedule} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Unit *</label>
            <select value={newForm.unit_id} onChange={(e) => setNewForm({ ...newForm, unit_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              {allUnits.map((u) => (
                <option key={u.id} value={u.id}>{u.property_name} — {u.unit_number}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Type</label>
              <select value={newForm.inspection_type} onChange={(e) => setNewForm({ ...newForm, inspection_type: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Ingoing</option>
                <option>Interim</option>
                <option>Outgoing</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Scheduled Date</label>
              <input type="date" value={newForm.scheduled_date} onChange={(e) => setNewForm({ ...newForm, scheduled_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
            <textarea rows={2} value={newForm.overall_summary} onChange={(e) => setNewForm({ ...newForm, overall_summary: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Create Checklist</button>
          </div>
        </form>
      </Modal>

      {/* Printable Report */}
      <PrintableModal
        open={Boolean(printInsp)}
        onClose={() => setPrintInsp(null)}
        title={`${printInsp?.inspection_type || ''} Condition Inspection Report`}
        docRef={printInsp ? `INSP-${printInsp.id}-${printInsp.unit_number}` : ''}
      >
        {printInsp && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p><strong>Premises:</strong> {printInsp.unit_number}, {printInsp.property_name}</p>
                <p><strong>Tenant:</strong> {printInsp.tenant_name || 'Vacant'}</p>
              </div>
              <div className="text-right">
                <p><strong>Inspection Date:</strong> {formatDateSA(printInsp.scheduled_date)}</p>
                <p><strong>Status:</strong> {printInsp.status}</p>
              </div>
            </div>
            <p className="text-slate-700"><strong>Summary:</strong> {printInsp.overall_summary}</p>
            <table className="w-full border border-slate-200">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200">
                  <th className="p-2.5 text-left">Room / Area</th>
                  <th className="p-2.5 text-left">Condition</th>
                  <th className="p-2.5 text-left">Agent Notes</th>
                  <th className="p-2.5 text-left">Tenant Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {printInsp.items.map((it) => (
                  <tr key={it.id}>
                    <td className="p-2.5 font-bold">{it.room_area}</td>
                    <td className="p-2.5">{it.condition}</td>
                    <td className="p-2.5">{it.agent_notes || '—'}</td>
                    <td className="p-2.5">{it.tenant_notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PrintableModal>
    </div>
  );
}
