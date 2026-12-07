import React, { useEffect, useState, useCallback } from 'react';
import {
  Briefcase, Clock, Star, Eye, EyeOff, Plus, Printer, Trash2, CheckCircle2, Award, Search, MapPin,
} from 'lucide-react';
import { apiFetch, formatDateSA } from '../../api.ts';
import { StatCard, StatusBadge, TabBar, Modal, EmptyState } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AgentWorkLog, Property } from '../../types.ts';

interface WorkResponse {
  logs: AgentWorkLog[];
  stats: {
    totalEntries: number;
    totalHours: number;
    featuredCount: number;
    sharedWithLandlords: number;
    completedViewings: number;
    activeLeases: number;
    publishedPosts: number;
  };
}

const WORK_TYPES = [
  'All',
  'Leasing Milestone',
  'Property Viewing',
  'Property Listing Prep',
  'Marketing Campaign',
  'Inspection Completed',
  'Maintenance Supervised',
  'Landlord Report',
] as const;

export function AgentWorkView() {
  const { showToast } = useAuth();
  const [tab, setTab] = useState('showcase');
  const [data, setData] = useState<WorkResponse | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);

  const [propertyFilter, setPropertyFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showPrint, setShowPrint] = useState(false);

  const [form, setForm] = useState({
    property_id: '',
    work_type: 'Leasing Milestone',
    title: '',
    description: '',
    outcome: '',
    hours_spent: '2.0',
    work_date: '2026-12-07',
    visible_to_landlord: true,
    featured: true,
  });

  const loadData = useCallback(async () => {
    const [wRes, pRes] = await Promise.all([
      apiFetch<WorkResponse>('/api/work'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setData(wRes);
    setProperties(pRes.properties);
    if (pRes.properties.length > 0 && !form.property_id) {
      setForm((prev) => ({ ...prev, property_id: String(pRes.properties[0].id) }));
    }
  }, [form.property_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/work', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          property_id: form.property_id ? Number(form.property_id) : null,
          hours_spent: Number(form.hours_spent || 1),
        }),
      });
      showToast('Work entry added to your showcase & activity log!');
      setShowAdd(false);
      setForm((prev) => ({ ...prev, title: '', description: '', outcome: '' }));
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log work', 'error');
    }
  }

  async function toggleFeatured(item: AgentWorkLog) {
    await apiFetch(`/api/work/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ featured: item.featured === 0 }),
    });
    showToast(item.featured === 0 ? 'Pinned to Featured Showcase!' : 'Removed from Featured Showcase.');
    await loadData();
  }

  async function toggleLandlordVisibility(item: AgentWorkLog) {
    await apiFetch(`/api/work/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ visible_to_landlord: item.visible_to_landlord === 0 }),
    });
    showToast(item.visible_to_landlord === 0 ? 'Now visible in the Landlord Portal!' : 'Set to internal agency only.');
    await loadData();
  }

  async function deleteEntry(id: number) {
    if (!confirm('Delete this work entry?')) return;
    await apiFetch(`/api/work/${id}`, { method: 'DELETE' });
    showToast('Work entry deleted.');
    await loadData();
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading agent work showcase...</div>;
  }

  const { logs, stats } = data;

  const filtered = logs.filter((w) => {
    if (propertyFilter !== 'All' && String(w.property_id) !== propertyFilter) return false;
    if (typeFilter !== 'All' && w.work_type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return `${w.title} ${w.description} ${w.outcome} ${w.property_name || ''} ${w.agent_name}`.toLowerCase().includes(q);
    }
    return true;
  });

  const featuredLogs = filtered.filter((w) => w.featured === 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Agent Work Showcase & Proof-of-Work Log</h2>
          <p className="text-sm text-slate-500">
            Document leasing milestones, viewings, staging, negotiations, and inspections — share directly with landlords and showcase your track record.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowPrint(true)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Print Owner Report
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Log Work & Achievement
          </button>
        </div>
      </div>

      {/* 5 Track Record KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Work Entries Logged"
          value={stats.totalEntries}
          subtext={`${stats.sharedWithLandlords} shared with landlords`}
          icon={<Briefcase className="w-5 h-5" />}
          tone="emerald"
        />
        <StatCard
          label="Hours Invested"
          value={`${stats.totalHours}h`}
          subtext="Documented management effort"
          icon={<Clock className="w-5 h-5" />}
          tone="indigo"
        />
        <StatCard
          label="Featured Highlights"
          value={stats.featuredCount}
          subtext="Pinned to Portfolio Showcase"
          icon={<Star className="w-5 h-5" />}
          tone="amber"
        />
        <StatCard
          label="Active Leases Managed"
          value={stats.activeLeases}
          subtext={`${stats.completedViewings} completed viewings`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          tone="slate"
        />
        <StatCard
          label="Social Campaigns Live"
          value={stats.publishedPosts}
          subtext="Published across connected socials"
          icon={<Award className="w-5 h-5" />}
          tone="emerald"
        />
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'showcase', label: 'Featured Showcase Board', count: featuredLogs.length },
          { id: 'timeline', label: 'Complete Activity Log', count: filtered.length },
        ]}
      />

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search achievements, outcomes, property, or agent..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
        >
          <option value="All">All Properties</option>
          {properties.map((p) => (
            <option key={p.id} value={String(p.id)}>{p.name} ({p.suburb})</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
        >
          {WORK_TYPES.map((t) => (
            <option key={t} value={t}>{t === 'All' ? 'All Work Types' : t}</option>
          ))}
        </select>
      </div>

      {/* TAB 1: FEATURED SHOWCASE BOARD */}
      {tab === 'showcase' && (
        featuredLogs.length === 0 ? (
          <EmptyState
            title="No featured highlights yet"
            description="Pin any work entry with the star icon or log a new achievement to build your showcase board."
            action={
              <button onClick={() => setShowAdd(true)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                + Log Work & Achievement
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {featuredLogs.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between hover:border-emerald-300 transition-all"
              >
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={item.work_type} />
                      {item.visible_to_landlord === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <Eye className="w-3 h-3" /> Shared with Owner
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">{formatDateSA(item.work_date)}</span>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 leading-snug">{item.title}</h3>
                    {item.property_name && (
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        <strong>{item.property_name}</strong> ({item.suburb}, {item.city})
                        {item.landlord_name && <> • Owner: {item.landlord_entity || item.landlord_name}</>}
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>

                  {item.outcome && (
                    <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Result: {item.outcome}</span>
                    </div>
                  )}
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">
                    {item.agent_name} • <span className="text-slate-400">{item.hours_spent} hrs</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleLandlordVisibility(item)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold flex items-center gap-1"
                    >
                      {item.visible_to_landlord ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {item.visible_to_landlord ? 'Hide Owner' : 'Share Owner'}
                    </button>
                    <button
                      onClick={() => toggleFeatured(item)}
                      title="Unpin from Showcase"
                      className="p-1.5 rounded-lg bg-amber-50 text-amber-600 border border-amber-200"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-500" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 2: COMPLETE ACTIVITY LOG */}
      {tab === 'timeline' && (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">{formatDateSA(item.work_date)}</span>
                  <StatusBadge value={item.work_type} />
                  {item.property_name && (
                    <span className="text-xs font-bold text-slate-800">{item.property_name}</span>
                  )}
                  <span className="text-[11px] font-semibold text-slate-400">• {item.hours_spent}h by {item.agent_name}</span>
                </div>
                <h4 className="text-base font-extrabold text-slate-900">{item.title}</h4>
                <p className="text-xs text-slate-600">{item.description}</p>
                {item.outcome && (
                  <p className="text-xs font-bold text-emerald-700">Outcome: {item.outcome}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => toggleFeatured(item)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                    item.featured
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${item.featured ? 'fill-amber-500' : ''}`} />
                  {item.featured ? 'Featured' : 'Feature'}
                </button>
                <button
                  onClick={() => toggleLandlordVisibility(item)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                    item.visible_to_landlord
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.visible_to_landlord ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {item.visible_to_landlord ? 'Owner Visible' : 'Internal'}
                </button>
                <button
                  onClick={() => deleteEntry(item.id)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                  title="Delete entry"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LOG WORK MODAL */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Log Agent Work & Achievement"
        subtitle="Record completed work to build your portfolio showcase and keep landlords informed."
      >
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Property</label>
              <select value={form.property_id} onChange={(e) => setForm({ ...form, property_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                <option value="">General Agency Work</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.suburb})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Work Category</label>
              <select value={form.work_type} onChange={(e) => setForm({ ...form, work_type: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                {WORK_TYPES.filter((t) => t !== 'All').map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Headline / Achievement Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Hosted 4 viewings & secured qualified applicant" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Work Completed (Details) *</label>
            <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the exact work performed, client interactions, photos, or negotiations..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Outcome / Value Delivered</label>
              <input value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} placeholder="e.g. Lease signed at full asking rent" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Hours Spent</label>
              <input type="number" step="0.5" value={form.hours_spent} onChange={(e) => setForm({ ...form, hours_spent: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Date Completed</label>
              <input type="date" value={form.work_date} onChange={(e) => setForm({ ...form, work_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div className="space-y-1.5 pt-4 text-xs">
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" checked={form.visible_to_landlord} onChange={(e) => setForm({ ...form, visible_to_landlord: e.target.checked })} />
                Share in Landlord Portal
              </label>
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
                Pin to Featured Showcase
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Save Work Entry</button>
          </div>
        </form>
      </Modal>

      {/* PRINTABLE PROOF-OF-WORK REPORT */}
      <PrintableModal
        open={showPrint}
        onClose={() => setShowPrint(false)}
        title="Agent Activity & Proof-of-Work Report"
        docRef={propertyFilter === 'All' ? 'PORTFOLIO-WORK-LOG' : `PROP-${propertyFilter}-WORK-LOG`}
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">
            Verified record of leasing, marketing, viewing, inspection, and management activities completed by the PropPulse SA agency team ({filtered.length} entries • {Math.round(filtered.reduce((s, x) => s + x.hours_spent, 0) * 10) / 10} total hours).
          </p>
          <table className="w-full border border-slate-200">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Property</th>
                <th className="p-2.5 text-left">Activity & Details</th>
                <th className="p-2.5 text-left">Outcome</th>
                <th className="p-2.5 text-right">Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((w) => (
                <tr key={w.id}>
                  <td className="p-2.5 whitespace-nowrap">{formatDateSA(w.work_date)}</td>
                  <td className="p-2.5 font-bold">{w.property_name || 'Agency'}</td>
                  <td className="p-2.5">
                    <p className="font-bold">{w.title}</p>
                    <p className="text-slate-600">{w.description}</p>
                  </td>
                  <td className="p-2.5 font-semibold text-emerald-800">{w.outcome || '—'}</td>
                  <td className="p-2.5 text-right tabular-nums">{w.hours_spent}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintableModal>
    </div>
  );
}
