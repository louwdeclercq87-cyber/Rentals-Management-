import React, { useEffect, useState, useCallback } from 'react';
import {
  UserPlus, Briefcase, Building2, Edit3, ShieldCheck, ArrowUpRight,
  Send, Copy, Mail, ExternalLink, Trash2, CheckCircle2, Link2,
} from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { Modal, StatusBadge } from '../../components/ui.tsx';
import { AgentSummaryDrawer } from '../../components/AgentSummaryDrawer.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AgencyOverviewData, AgencyAgentMetric } from '../../types.ts';

interface AgentInvitationRow {
  id: number;
  token: string;
  agency_id: number;
  invited_by_name: string;
  agent_name: string;
  agent_email: string;
  branch: string;
  agent_split_pct: number;
  monthly_target: number;
  status: 'Pending' | 'Accepted' | 'Revoked';
  created_at: string;
  accepted_at: string;
  trading_as?: string;
}

export function AgencyTeamView() {
  const { showToast, user } = useAuth();
  const [data, setData] = useState<AgencyOverviewData | null>(null);
  const [invitations, setInvitations] = useState<AgentInvitationRow[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [createdInviteLink, setCreatedInviteLink] = useState<{
    url: string;
    agentName: string;
    agentEmail: string;
    agencyName: string;
  } | null>(null);
  const [editingAgent, setEditingAgent] = useState<AgencyAgentMetric | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);

  const [inviteForm, setInviteForm] = useState({
    agent_name: '',
    agent_email: '',
    branch: user?.entity_name?.includes('Seeff') ? 'Hermanus' : 'Cape Town',
    agent_split_pct: '60',
    monthly_target: '15000',
  });

  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    phone: '',
    branch: user?.entity_name?.includes('Seeff') ? 'Hermanus' : 'Cape Town',
    ffc_number: '',
    ffc_expiry_date: '2027-12-31',
    agent_split_pct: '60',
    monthly_target: '15000',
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
    const [res, invRes] = await Promise.all([
      apiFetch<AgencyOverviewData>('/api/agency/overview'),
      apiFetch<{ invitations: AgentInvitationRow[] }>('/api/agency/invitations'),
    ]);
    setData(res);
    setInvitations(invRes.invitations || []);
  }, []);

  function buildInviteUrl(token: string) {
    return `${window.location.origin}/?agentInvite=${token}`;
  }

  function buildMailtoHref(agentEmail: string, agentName: string, agencyName: string, url: string) {
    const subject = `You're invited to join ${agencyName} as a Rental Agent`;
    const body = `Hi ${agentName},\n\nYou have been invited by ${user?.name || 'your Agency Principal'} to join ${agencyName} as a Managing Rental Agent.\n\nClick the link below to create your password and activate your agent dashboard:\n${url}\n\nKind regards,\n${agencyName}`;
    return `mailto:${encodeURIComponent(agentEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  async function copyInviteUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Agent sign-up link copied to clipboard!');
    } catch {
      prompt('Copy agent sign-up link:', url);
    }
  }

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ invitation: AgentInvitationRow; agencyName: string; invitePath: string }>(
        '/api/agency/invitations',
        { method: 'POST', body: JSON.stringify(inviteForm) }
      );
      const fullUrl = `${window.location.origin}${res.invitePath}`;
      setCreatedInviteLink({
        url: fullUrl,
        agentName: res.invitation.agent_name,
        agentEmail: res.invitation.agent_email,
        agencyName: res.agencyName,
      });
      setInviteForm({
        agent_name: '',
        agent_email: '',
        branch: data?.settings?.trading_as?.includes('Seeff') ? 'Hermanus' : 'Cape Town',
        agent_split_pct: '60',
        monthly_target: '15000',
      });
      showToast(`Sign-up link generated for ${res.invitation.agent_name}!`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create agent invitation', 'error');
    }
  }

  async function handleRevokeInvite(id: number) {
    await apiFetch(`/api/agency/invitations/${id}`, { method: 'DELETE' });
    showToast('Invitation revoked.');
    await loadData();
  }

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
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            onClick={() => {
              setCreatedInviteLink(null);
              setShowInvite(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Send className="w-4 h-4" /> Invite Agent (Email / Link)
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <UserPlus className="w-4 h-4" /> Quick-Add Agent
          </button>
        </div>
      </div>

      {/* Agent Sign-Up Invitations (Email & Shareable Links) */}
      {invitations.length > 0 && (
        <div className="bg-white rounded-2xl border border-emerald-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Link2 className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-extrabold text-slate-900">Agent Sign-Up Invitations</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                {invitations.filter((i) => i.status === 'Pending').length} pending
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Send the sign-up link or email to invited agents so they can set their password &amp; activate their account.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {invitations.map((inv) => {
              const url = buildInviteUrl(inv.token);
              const agencyName = inv.trading_as || data.settings.trading_as || 'Our Agency';
              return (
                <div key={inv.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{inv.agent_name}</span>
                      <StatusBadge value={inv.status} />
                      <span className="text-slate-500">• {inv.branch} Branch • {inv.agent_split_pct}% Split</span>
                    </div>
                    <p className="text-slate-600 mt-0.5 font-mono text-[11px]">{inv.agent_email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {inv.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => copyInviteUrl(url)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" /> Copy Link
                        </button>
                        <a
                          href={buildMailtoHref(inv.agent_email, inv.agent_name, agencyName, url)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Mail className="w-3.5 h-3.5" /> Send Email
                        </a>
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Open
                        </a>
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inv.id)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Revoke Invitation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {inv.status === 'Accepted' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Signed Up &amp; Active
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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

      {/* Invite Agent via Email / Sign-Up Link Modal */}
      <Modal
        open={showInvite}
        onClose={() => {
          setShowInvite(false);
          setCreatedInviteLink(null);
        }}
        title="Invite Rental Agent (Email / Sign-Up Link)"
      >
        {createdInviteLink ? (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <p className="font-extrabold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Sign-Up Link Ready for {createdInviteLink.agentName}
              </p>
              <p className="text-xs text-emerald-800">
                Share this link or send the pre-filled email below so <strong>{createdInviteLink.agentName}</strong> can set their password and join{' '}
                <strong>{createdInviteLink.agencyName}</strong>.
              </p>
              <div className="p-2.5 rounded-xl bg-white border border-emerald-200 font-mono text-xs text-slate-800 break-all">
                {createdInviteLink.url}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyInviteUrl(createdInviteLink.url)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4" /> Copy Sign-Up Link
              </button>
              <a
                href={buildMailtoHref(
                  createdInviteLink.agentEmail,
                  createdInviteLink.agentName,
                  createdInviteLink.agencyName,
                  createdInviteLink.url
                )}
                className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Mail className="w-4 h-4" /> Send Email Invite
              </a>
              <a
                href={createdInviteLink.url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" /> Test Link
              </a>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  setCreatedInviteLink(null);
                  setShowInvite(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateInvite} className="space-y-4 text-sm">
            <p className="text-xs text-slate-600">
              Generate a private sign-up link and email invite for a new rental agent to join{' '}
              <strong>{data.settings.trading_as}</strong>.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Agent Full Name *</label>
                <input
                  required
                  value={inviteForm.agent_name}
                  onChange={(e) => setInviteForm({ ...inviteForm, agent_name: e.target.value })}
                  placeholder="e.g. Lindiwe Pretorius"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Agent Email *</label>
                <input
                  required
                  type="email"
                  value={inviteForm.agent_email}
                  onChange={(e) => setInviteForm({ ...inviteForm, agent_email: e.target.value })}
                  placeholder="agent@agency.co.za"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Branch</label>
                <input
                  value={inviteForm.branch}
                  onChange={(e) => setInviteForm({ ...inviteForm, branch: e.target.value })}
                  placeholder="Hermanus"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Agent Split %</label>
                <input
                  type="number"
                  value={inviteForm.agent_split_pct}
                  onChange={(e) => setInviteForm({ ...inviteForm, agent_split_pct: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Target (R)</label>
                <input
                  type="number"
                  value={inviteForm.monthly_target}
                  onChange={(e) => setInviteForm({ ...inviteForm, monthly_target: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Generate Sign-Up Link &amp; Email
              </button>
            </div>
          </form>
        )}
      </Modal>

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
