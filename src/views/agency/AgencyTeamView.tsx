import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, Briefcase, Building2, Edit3, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { Modal, StatusBadge } from '../../components/ui.tsx';
import { AgentSummaryDrawer } from '../../components/AgentSummaryDrawer.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AgencyOverviewData, AgencyAgentMetric } from '../../types.ts';

export function AgencyTeamView() {
  const { showToast } = useAuth();
  const [data, setData] = useState<AgencyOverviewData | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgencyAgentMetric | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);

  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    phone: '',
    branch: 'Cape Town',
    ffc_number: '',
    ffc_expiry_date: '2027-12-31',
    agent_split_pct: '60',
    monthly_target: '10000',
  });

  const [editForm, setEditForm] = useState({
    branch: '',
    ffc_number: '',
    ffc_expiry_date: '',
    agent_split_pct: '',
    monthly_target: '',
    phone: '',
  });

  const loadData = useCallback(async () => {
    const res = await apiFetch<AgencyOverviewData>('/api/agency/overview');
    setData(res);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openEdit(a: AgencyAgentMetric) {
    setEditingAgent(a);
    setEditForm({
      branch: a.branch,
      ffc_number: a.ffc_number,
      ffc_expiry_date: a.ffc_expiry_date,
      agent_split_pct: String(a.agent_split_pct),
      monthly_target: String(a.monthly_target),
      phone: a.phone,
    });
  }

  async function handleAddAgent(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/agency/agents', { method: 'POST', body: JSON.stringify(addForm) });
      showToast(`Added agent "${addForm.name}" to ${addForm.branch} branch.`);
      setShowAdd(false);
      setAddForm({ name: '', email: '', phone: '', branch: 'Cape Town', ffc_number: '', ffc_expiry_date: '2027-12-31', agent_split_pct: '60', monthly_target: '10000' });
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add agent', 'error');
    }
  }

  async function handleUpdateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAgent) return;
    await apiFetch(`/api/agency/agents/${editingAgent.id}`, { method: 'PUT', body: JSON.stringify(editForm) });
    showToast(`Updated ${editingAgent.name}'s commission split & FFC details.`);
    setEditingAgent(null);
    await loadData();
  }

  async function reassignProperty(propertyId: number, agentId: number) {
    await apiFetch(`/api/agency/properties/${propertyId}/assign`, {
      method: 'PUT',
      body: JSON.stringify({ assigned_agent_id: agentId }),
    });
    showToast('Property reassigned to new managing agent.');
    await loadData();
  }

  if (!data) return <div className="p-8 text-sm text-slate-500">Loading agency team...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Agents Team, Commission Splits & Assignments</h2>
          <p className="text-sm text-slate-500">
            Track each rental agent’s portfolio, PPRA FFC compliance, monthly target attainment, commission split payouts, and property allocations.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <UserPlus className="w-4 h-4" /> Add Rental Agent
        </button>
      </div>

      {/* Agents Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {data.agents.map((a) => {
          const ffcSoon = a.ffc_expiry_date <= '2027-01-31';
          return (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-800 font-extrabold flex items-center justify-center">
                      {a.avatar_initials}
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{a.name}</h3>
                      <p className="text-xs text-slate-500">{a.branch} Branch • {a.email}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => openEdit(a)}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
                    title="Edit Split / FFC"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70 text-xs">
                  <div>
                    <p className="text-slate-500">Portfolio</p>
                    <p className="font-bold text-slate-900">{a.property_count} props / {a.unit_count} units</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Rent Roll</p>
                    <p className="font-bold text-slate-900 tabular-nums">{formatZAR(a.managed_rent_roll)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Agent Payout ({a.agent_split_pct}%)</p>
                    <p className="font-extrabold text-emerald-700 tabular-nums">{formatZAR(a.agent_payout)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Agency Net ({100 - a.agent_split_pct}%)</p>
                    <p className="font-extrabold text-violet-700 tabular-nums">{formatZAR(a.agency_retained)}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span className="text-slate-500">Monthly Target ({formatZAR(a.monthly_target)})</span>
                    <span className="text-violet-700">{a.target_attainment_pct}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-600 rounded-full" style={{ width: `${Math.min(100, a.target_attainment_pct)}%` }} />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 font-mono text-slate-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {a.ffc_number}
                  </span>
                  <StatusBadge value={ffcSoon ? `FFC Exp ${formatDateSA(a.ffc_expiry_date)}` : `FFC Valid ${formatDateSA(a.ffc_expiry_date)}`} />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAgentId(a.id)}
                  className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
                >
                  View {a.name.split(' ')[0]}’s Performance &amp; Portfolio <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Property-to-Agent Allocation Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-violet-600" />
          <h3 className="text-base font-bold text-slate-900">Property Portfolio Allocation by Agent</h3>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-5">Property & Location</th>
              <th className="py-3.5 px-4">Landlord</th>
              <th className="py-3.5 px-4">Occupancy</th>
              <th className="py-3.5 px-4 text-right">Monthly Rent Roll</th>
              <th className="py-3.5 px-5">Assigned Managing Agent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.properties.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-3.5 px-5">
                  <p className="font-bold text-slate-900">{p.name}</p>
                  <p className="text-slate-500">{p.suburb}, {p.city} ({p.category})</p>
                </td>
                <td className="py-3.5 px-4 font-semibold text-slate-700">{p.landlord_entity || p.landlord_name}</td>
                <td className="py-3.5 px-4">{p.occupied_units}/{p.total_units} units</td>
                <td className="py-3.5 px-4 text-right font-extrabold tabular-nums text-slate-900">{formatZAR(p.rent_roll)}</td>
                <td className="py-3.5 px-5">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={p.assigned_agent_id || ''}
                      onChange={(e) => reassignProperty(p.id, Number(e.target.value))}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    >
                      {data.agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>{ag.name} ({ag.branch})</option>
                      ))}
                    </select>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Agent Modal */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Rental Agent to Agency">
        <form onSubmit={handleAddAgent} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
              <input required value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email *</label>
              <input required type="email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Phone</label>
              <input value={addForm.phone} onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Branch</label>
              <select value={addForm.branch} onChange={(e) => setAddForm({ ...addForm, branch: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Cape Town</option>
                <option>Johannesburg</option>
                <option>Durban / Umhlanga</option>
                <option>Pretoria</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Agent Split %</label>
              <input type="number" value={addForm.agent_split_pct} onChange={(e) => setAddForm({ ...addForm, agent_split_pct: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Target (R)</label>
              <input type="number" value={addForm.monthly_target} onChange={(e) => setAddForm({ ...addForm, monthly_target: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">FFC Expiry</label>
              <input type="date" value={addForm.ffc_expiry_date} onChange={(e) => setAddForm({ ...addForm, ffc_expiry_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold">Create Agent</button>
          </div>
        </form>
      </Modal>

      {/* Edit Agent Modal */}
      <Modal open={Boolean(editingAgent)} onClose={() => setEditingAgent(null)} title={`Edit Agent — ${editingAgent?.name || ''}`}>
        <form onSubmit={handleUpdateAgent} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Branch</label>
              <input value={editForm.branch} onChange={(e) => setEditForm({ ...editForm, branch: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">PPRA FFC Number</label>
              <input value={editForm.ffc_number} onChange={(e) => setEditForm({ ...editForm, ffc_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Agent Split %</label>
              <input type="number" value={editForm.agent_split_pct} onChange={(e) => setEditForm({ ...editForm, agent_split_pct: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Target (R/mo)</label>
              <input type="number" value={editForm.monthly_target} onChange={(e) => setEditForm({ ...editForm, monthly_target: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">FFC Expiry</label>
              <input type="date" value={editForm.ffc_expiry_date} onChange={(e) => setEditForm({ ...editForm, ffc_expiry_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingAgent(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Save Changes</button>
          </div>
        </form>
      </Modal>
      <AgentSummaryDrawer agentId={selectedAgentId} onClose={() => setSelectedAgentId(null)} />
    </div>
  );
}
