import React, { useEffect, useState, useCallback } from 'react';
import {
  Users, Eye, CalendarCheck, Flame, Sun, Snowflake, CalendarDays, TrendingUp, Plus, Search, Phone, Mail,
  MapPin, ArrowRight, CheckCircle2, XCircle, Printer, Building2, Calendar, FileCheck2, Share2,
} from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatCard, StatusBadge, TabBar, Modal, SlideOverDrawer, EmptyState } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { SendPropertyLinkModal } from '../../components/SendPropertyLinkModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Lead, PropertyViewing, Property } from '../../types.ts';

interface LeadsResponse {
  leads: Lead[];
  viewings: PropertyViewing[];
  stats: {
    totalLeads: number;
    activeLeads: number;
    totalShowingsCompleted: number;
    upcomingShowings: number;
    hotProspects: number;
    conversionRate: number;
  };
}

const LEAD_STATUSES = [
  'All',
  'New Lead',
  'Contacted',
  'Viewing Scheduled',
  'Shown Property',
  'Application Sent',
  'Converted',
  'Cold / Lost',
] as const;

const SOURCES = ['All', 'Property Invite Link', 'Property24', 'Private Property', 'WhatsApp / Direct', 'Website', 'Referral', 'Walk-In'] as const;

export function LeadsViewingsView({ onNavigate }: { onNavigate?: (view: string) => void }) {
  const { showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('leads');
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [temperatureFilter, setTemperatureFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [propertyFilter, setPropertyFilter] = useState<string>('All');
  const [attendanceFilter, setAttendanceFilter] = useState<string>('All');

  // Modals & Drawer
  const [showAddLead, setShowAddLead] = useState(false);
  const [showLogViewing, setShowLogViewing] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [editingViewing, setEditingViewing] = useState<PropertyViewing | null>(null);
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [showSendLinkModal, setShowSendLinkModal] = useState(false);

  // Add Lead form
  const [leadForm, setLeadForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    source: 'Property24',
    status: 'New Lead',
    temperature: 'Warm',
    budget_min: '12000',
    budget_max: '18000',
    preferred_area: '',
    desired_move_in: '2027-01-01',
    preferred_unit_id: '',
    next_follow_up: '2026-12-08',
    notes: '',
    log_initial_viewing: false,
    initial_viewing_date: '2026-12-06 14:00',
    initial_viewing_status: 'Attended',
    initial_viewing_feedback: '',
  });

  // Log Showing form
  const [viewingForm, setViewingForm] = useState({
    lead_id: '',
    unit_id: '',
    viewing_date: '2026-12-05 14:00',
    status: 'Attended',
    interest_level: 'Warm',
    feedback: '',
    follow_up_action: '',
  });

  // Lead drawer edit state
  const [editLeadForm, setEditLeadForm] = useState({
    status: '',
    temperature: 'Warm',
    source: '',
    budget_min: '',
    budget_max: '',
    preferred_area: '',
    next_follow_up: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    const [lRes, pRes] = await Promise.all([
      apiFetch<LeadsResponse>('/api/leads'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setData(lRes);
    setProperties(pRes.properties);

    const allUnits = pRes.properties.flatMap((p) => p.units);
    if (allUnits.length > 0 && !viewingForm.unit_id) {
      const vacant = allUnits.find((u) => u.status !== 'Occupied') || allUnits[0];
      setViewingForm((prev) => ({ ...prev, unit_id: String(vacant.id) }));
      setLeadForm((prev) => ({ ...prev, preferred_unit_id: String(vacant.id) }));
    }
    if (lRes.leads.length > 0 && !viewingForm.lead_id) {
      setViewingForm((prev) => ({ ...prev, lead_id: String(lRes.leads[0].id) }));
    }

    setSelectedLead((prev) => (prev ? lRes.leads.find((l) => l.id === prev.id) || null : null));
  }, [viewingForm.unit_id, viewingForm.lead_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allUnits = properties.flatMap((p) =>
    p.units.map((u) => ({
      ...u,
      property_name: p.name,
      suburb: p.suburb,
    }))
  );

  function openLeadDrawer(lead: Lead) {
    setSelectedLead(lead);
    setEditLeadForm({
      status: lead.status,
      temperature: lead.temperature || 'Warm',
      source: lead.source,
      budget_min: String(lead.budget_min || 0),
      budget_max: String(lead.budget_max || 0),
      preferred_area: lead.preferred_area || '',
      next_follow_up: lead.next_follow_up || '',
      notes: lead.notes || '',
    });
  }

  function openLogViewingForLead(lead?: Lead) {
    if (lead) {
      setViewingForm((prev) => ({
        ...prev,
        lead_id: String(lead.id),
        unit_id: lead.preferred_unit_id ? String(lead.preferred_unit_id) : prev.unit_id,
      }));
    }
    setShowLogViewing(true);
  }

  async function handleAddLead(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/leads', {
        method: 'POST',
        body: JSON.stringify(leadForm),
      });
      showToast(
        leadForm.log_initial_viewing
          ? `Lead "${leadForm.full_name}" added & property viewing logged.`
          : `Lead "${leadForm.full_name}" added to tracker.`
      );
      setShowAddLead(false);
      setLeadForm((prev) => ({
        ...prev,
        full_name: '',
        email: '',
        phone: '',
        notes: '',
        log_initial_viewing: false,
        initial_viewing_feedback: '',
      }));
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create lead', 'error');
    }
  }

  async function handleSaveLeadEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLead) return;
    await apiFetch(`/api/leads/${selectedLead.id}`, {
      method: 'PUT',
      body: JSON.stringify(editLeadForm),
    });
    showToast(`Updated lead "${selectedLead.full_name}"`);
    await loadData();
    await refreshBadges();
  }

  async function handleLogViewing(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/leads/viewings', {
        method: 'POST',
        body: JSON.stringify(viewingForm),
      });
      showToast(
        viewingForm.status === 'Attended'
          ? 'Property showing recorded in viewing log!'
          : 'Viewing appointment scheduled.'
      );
      setShowLogViewing(false);
      setViewingForm((prev) => ({ ...prev, feedback: '', follow_up_action: '' }));
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log viewing', 'error');
    }
  }

  async function handleQuickViewingStatus(v: PropertyViewing, status: PropertyViewing['status'], interest?: PropertyViewing['interest_level']) {
    await apiFetch(`/api/leads/viewings/${v.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status,
        interest_level: interest || (status === 'Attended' ? 'Warm' : v.interest_level),
      }),
    });
    showToast(`Marked ${v.lead_name}'s viewing at ${v.unit_number || v.property_name} as ${status}`);
    await loadData();
    await refreshBadges();
  }

  async function handleUpdateViewing(e: React.FormEvent) {
    e.preventDefault();
    if (!editingViewing) return;
    await apiFetch(`/api/leads/viewings/${editingViewing.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        viewing_date: editingViewing.viewing_date,
        status: editingViewing.status,
        interest_level: editingViewing.interest_level,
        feedback: editingViewing.feedback,
        follow_up_action: editingViewing.follow_up_action,
      }),
    });
    showToast('Viewing outcome & prospect feedback saved.');
    setEditingViewing(null);
    await loadData();
    await refreshBadges();
  }

  async function handleConvertLead(lead: Lead) {
    if (!confirm(`Promote "${lead.full_name}" into the formal Applications & FICA/TPN Screening pipeline?`)) return;
    try {
      await apiFetch(`/api/leads/${lead.id}/convert-to-application`, {
        method: 'POST',
        body: JSON.stringify({ unit_id: lead.preferred_unit_id || undefined }),
      });
      showToast(`${lead.full_name} promoted to Applications pipeline!`);
      setSelectedLead(null);
      await loadData();
      await refreshBadges();
      if (onNavigate) onNavigate('applications');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Conversion failed', 'error');
    }
  }

  async function handleStartApplicationFromViewing(v: PropertyViewing) {
    try {
      const res = await apiFetch<{ applicationId: number; alreadyLinked: boolean }>(
        `/api/leads/viewings/${v.id}/create-application`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      showToast(
        res.alreadyLinked
          ? `Opening linked application for ${v.lead_name}.`
          : `Linked Rental Application created from ${v.lead_name}'s viewing!`
      );
      await loadData();
      await refreshBadges();
      if (onNavigate) onNavigate('applications');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create linked application', 'error');
    }
  }

  async function handleQuickTemperature(lead: Lead, temperature: 'Hot' | 'Warm' | 'Cold') {
    await apiFetch(`/api/leads/${lead.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        temperature,
        status: temperature === 'Cold' && lead.status !== 'Converted' ? 'Cold / Lost' : lead.status === 'Cold / Lost' ? 'Shown Property' : lead.status,
      }),
    });
    showToast(`Marked ${lead.full_name} as a ${temperature} Lead`);
    await loadData();
    await refreshBadges();
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading leads & property viewing log...</div>;
  }

  const { leads, viewings, stats } = data;

  const filteredLeads = leads.filter((l) => {
    if (statusFilter !== 'All' && l.status !== statusFilter) return false;
    if (temperatureFilter !== 'All' && (l.temperature || 'Warm') !== temperatureFilter) return false;
    if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hit =
        l.full_name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.preferred_area.toLowerCase().includes(q) ||
        (l.preferred_property_name || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const filteredViewings = viewings.filter((v) => {
    if (propertyFilter !== 'All' && String(v.property_id) !== propertyFilter) return false;
    if (attendanceFilter !== 'All' && v.status !== attendanceFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hit =
        v.lead_name.toLowerCase().includes(q) ||
        v.property_name.toLowerCase().includes(q) ||
        (v.unit_number || '').toLowerCase().includes(q) ||
        v.feedback.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  // Group viewings by Property + Unit for "By Property" tab
  const byPropertyGroups = new Map<string, { title: string; subtitle: string; rent: number | null; items: PropertyViewing[] }>();
  for (const v of viewings) {
    const key = `${v.property_id}::${v.unit_id || 0}`;
    if (!byPropertyGroups.has(key)) {
      byPropertyGroups.set(key, {
        title: v.unit_number ? `${v.property_name} — ${v.unit_number}` : v.property_name,
        subtitle: `${v.suburb}, ${v.city}${v.unit_type ? ` • ${v.unit_type}` : ''}`,
        rent: v.market_rent,
        items: [],
      });
    }
    byPropertyGroups.get(key)!.items.push(v);
  }
  const propertyGroupsList = Array.from(byPropertyGroups.values());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Leads & Property Viewings Tracker</h2>
          <p className="text-sm text-slate-500">
            Capture rental inquiries, record exactly who you’ve shown each property to, capture viewer feedback, and convert hot prospects to applications.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowSendLinkModal(true)}
            className="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Share2 className="w-4 h-4 text-emerald-600" /> Send Property Link
          </button>
          {onNavigate && (
            <button
              onClick={() => onNavigate('calendar')}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <CalendarDays className="w-4 h-4 text-emerald-600" /> Viewing Calendar
            </button>
          )}
          <button
            onClick={() => openLogViewingForLead()}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Eye className="w-4 h-4" /> Log / Schedule Showing
          </button>
          <button
            onClick={() => setShowAddLead(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Add Lead
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Active Leads"
          value={stats.activeLeads}
          subtext={`${stats.totalLeads} total inquiries tracked`}
          icon={<Users className="w-5 h-5" />}
          tone="indigo"
          onClick={() => setTab('leads')}
        />
        <StatCard
          label="Showings Completed"
          value={stats.totalShowingsCompleted}
          subtext="Confirmed attended viewings"
          icon={<Eye className="w-5 h-5" />}
          tone="emerald"
          onClick={() => setTab('viewings')}
        />
        <StatCard
          label="Upcoming Viewings"
          value={stats.upcomingShowings}
          subtext="Scheduled appointments"
          icon={<CalendarCheck className="w-5 h-5" />}
          tone="amber"
          onClick={() => {
            setTab('viewings');
            setAttendanceFilter('Scheduled');
          }}
        />
        <StatCard
          label="Hot Prospects"
          value={stats.hotProspects}
          subtext="High-interest viewers ready to apply"
          icon={<Flame className="w-5 h-5" />}
          tone="rose"
          onClick={() => setTab('viewings')}
        />
        <StatCard
          label="Lead → App Rate"
          value={`${stats.conversionRate}%`}
          subtext="Converted to FICA vetting"
          icon={<TrendingUp className="w-5 h-5" />}
          tone="slate"
        />
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'leads', label: 'Leads Pipeline', count: leads.length },
          { id: 'viewings', label: 'Showing Log (Who Saw What)', count: viewings.length },
          { id: 'by-property', label: 'Viewers by Property', count: propertyGroupsList.length },
        ]}
      />

      {/* TAB 1: LEADS PIPELINE */}
      {tab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lead by name, phone, email, suburb or property..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <select
              value={temperatureFilter}
              onChange={(e) => setTemperatureFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="All">All Temperatures</option>
              <option value="Hot">Hot Leads</option>
              <option value="Warm">Warm Leads</option>
              <option value="Cold">Cold Leads</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
              ))}
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All Lead Sources' : s}</option>
              ))}
            </select>
          </div>

          {filteredLeads.length === 0 ? (
            <EmptyState
              title="No matching leads found"
              description="Try clearing your search or log a new incoming rental lead."
              action={
                <button onClick={() => setShowAddLead(true)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                  + Add Lead
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-slate-300 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-extrabold text-slate-900">{lead.full_name}</h3>
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${lead.source === 'Property Invite Link' ? 'bg-indigo-50 text-indigo-800 border border-indigo-200' : 'bg-slate-100 text-slate-600'}`}>
                            {lead.source}
                          </span>
                          {(lead.docs_submitted_count || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1">
                              <FileCheck2 className="w-3 h-3" /> {lead.docs_submitted_count} Docs Submitted
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-3">
                          {lead.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {lead.phone}</span>}
                          {lead.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {lead.email}</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            lead.temperature === 'Hot'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : lead.temperature === 'Cold'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {lead.temperature === 'Hot' ? (
                            <Flame className="w-3 h-3" />
                          ) : lead.temperature === 'Cold' ? (
                            <Snowflake className="w-3 h-3" />
                          ) : (
                            <Sun className="w-3 h-3" />
                          )}
                          {lead.temperature || 'Warm'}
                        </span>
                        <StatusBadge value={lead.status} />
                      </div>
                    </div>

                    {/* Quick Hot / Warm / Cold Lead Toggle */}
                    <div className="flex items-center justify-between gap-2 text-[11px] bg-slate-50/90 px-3 py-2 rounded-xl border border-slate-200/70">
                      <span className="font-bold text-slate-500 uppercase tracking-wider">Lead Rating:</span>
                      <div className="flex items-center gap-1">
                        {(['Hot', 'Warm', 'Cold'] as const).map((temp) => {
                          const active = (lead.temperature || 'Warm') === temp;
                          const activeCls =
                            temp === 'Hot'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : temp === 'Cold'
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-amber-500 text-white border-amber-500';
                          return (
                            <button
                              key={temp}
                              type="button"
                              onClick={() => handleQuickTemperature(lead, temp)}
                              className={`px-2.5 py-1 rounded-lg font-bold border transition-all ${
                                active ? activeCls : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {temp}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Budget Range</p>
                        <p className="font-bold text-slate-900 tabular-nums mt-0.5">
                          {lead.budget_max > 0 ? `${formatZAR(lead.budget_min).replace('.00', '')} – ${formatZAR(lead.budget_max).replace('.00', '')}` : 'Flexible'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Target Area</p>
                        <p className="font-semibold text-slate-800 truncate mt-0.5">{lead.preferred_area || '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Move-In / Follow-Up</p>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {lead.next_follow_up ? `F/U ${formatDateSA(lead.next_follow_up)}` : formatDateSA(lead.desired_move_in)}
                        </p>
                      </div>
                    </div>

                    {/* Properties Shown to This Lead */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        Properties Shown / Scheduled ({lead.viewings.length})
                      </p>
                      {lead.viewings.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No property viewings logged yet.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {lead.viewings.map((v) => (
                            <span
                              key={v.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                v.status === 'Attended'
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                  : v.status === 'Scheduled'
                                  ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              <span>{v.label}</span>
                              <span className="opacity-70">• {v.viewing_date.slice(0, 10)}</span>
                              {v.interest_level !== 'Pending' && (
                                <strong className="uppercase text-[10px]">({v.interest_level})</strong>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {lead.notes && <p className="text-xs text-slate-600 italic">"{lead.notes}"</p>}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => openLeadDrawer(lead)}
                      className="text-xs font-bold text-slate-700 hover:text-slate-900 flex items-center gap-1"
                    >
                      Manage & Timeline <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={() => openLogViewingForLead(lead)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700"
                      >
                        + Log Showing
                      </button>
                      {lead.linked_application_id ? (
                        <button
                          onClick={() => onNavigate && onNavigate('applications')}
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold flex items-center gap-1"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          App: {lead.linked_application_stage || 'Linked'}
                        </button>
                      ) : lead.status !== 'Converted' && lead.status !== 'Cold / Lost' ? (
                        <button
                          onClick={() => handleConvertLead(lead)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          Promote to App
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CHRONOLOGICAL SHOWING LOG ("WHO SAW WHAT") */}
      {tab === 'viewings' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 flex-1">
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
                value={attendanceFilter}
                onChange={(e) => setAttendanceFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              >
                <option value="All">All Attendance</option>
                <option value="Attended">Attended (Shown)</option>
                <option value="Scheduled">Scheduled (Upcoming)</option>
                <option value="No-Show">No-Show</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by viewer name or feedback..."
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
            <button
              onClick={() => setShowPrintReport(true)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Printer className="w-4 h-4" /> Print Landlord Showing Report
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3.5 px-5">Date & Time</th>
                  <th className="py-3.5 px-4">Prospect Shown</th>
                  <th className="py-3.5 px-4">Property & Unit</th>
                  <th className="py-3.5 px-4">Attendance / Interest</th>
                  <th className="py-3.5 px-4">Feedback & Next Step</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredViewings.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/80 align-top">
                    <td className="py-4 px-5 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{v.viewing_date}</p>
                      <p className="text-[11px] text-slate-500">Agent: {v.agent_name}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-bold text-slate-900">{v.lead_name}</p>
                      <p className="text-slate-500">{v.lead_phone}</p>
                      <p className="text-[11px] text-slate-400">{v.lead_source}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-bold text-slate-900">{v.unit_number ? `${v.unit_number}, ` : ''}{v.property_name}</p>
                      <p className="text-slate-500">{v.suburb}, {v.city}</p>
                      {v.market_rent && <p className="text-[11px] font-semibold text-emerald-700 tabular-nums">{formatZAR(v.market_rent)}/mo</p>}
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex flex-col gap-1.5 items-start">
                        <StatusBadge value={v.status} />
                        <StatusBadge value={v.interest_level} />
                      </div>
                    </td>
                    <td className="py-4 px-4 max-w-xs">
                      <p className="text-slate-700">{v.feedback || <span className="italic text-slate-400">No feedback logged yet</span>}</p>
                      {v.follow_up_action && (
                        <p className="text-[11px] text-indigo-700 font-semibold mt-1">Next: {v.follow_up_action}</p>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {v.status === 'Scheduled' && (
                          <>
                            <button
                              onClick={() => handleQuickViewingStatus(v, 'Attended', 'Warm')}
                              title="Mark as Attended"
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Shown
                            </button>
                            <button
                              onClick={() => handleQuickViewingStatus(v, 'No-Show', 'Not Interested')}
                              title="Mark as No-Show"
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {(v.linked_application_id || v.application_id) ? (
                          <button
                            onClick={() => onNavigate && onNavigate('applications')}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold inline-flex items-center gap-1"
                            title="View linked rental application"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" /> {v.application_stage || 'Linked App'}
                          </button>
                        ) : v.status !== 'Cancelled' && v.status !== 'No-Show' ? (
                          <button
                            onClick={() => handleStartApplicationFromViewing(v)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                            title="Create a linked Rental Application from this viewing"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" /> Start App
                          </button>
                        ) : null}
                        <button
                          onClick={() => setEditingViewing(v)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold"
                        >
                          Edit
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

      {/* TAB 3: GROUPED BY PROPERTY ("WHO VIEWED EACH LISTING") */}
      {tab === 'by-property' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {propertyGroupsList.map((group) => {
            const attended = group.items.filter((i) => i.status === 'Attended').length;
            const hot = group.items.filter((i) => i.interest_level === 'Hot').length;
            return (
              <div key={group.title} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-emerald-600" />
                      {group.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {group.subtitle}
                      {group.rent ? ` • ${formatZAR(group.rent)}/mo` : ''}
                    </p>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <p className="font-extrabold text-slate-900">{attended} Shown</p>
                    <p className="text-emerald-700 font-bold">{hot} Hot Interest</p>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.items.map((v) => (
                    <div key={v.id} className="p-4 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900">{v.lead_name}</span>
                          <span className="text-slate-400">({v.lead_phone})</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge value={v.status} />
                          <StatusBadge value={v.interest_level} />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {v.viewing_date} • Source: {v.lead_source}
                        </span>
                        {(v.linked_application_id || v.application_id) ? (
                          <button
                            onClick={() => onNavigate && onNavigate('applications')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold"
                          >
                            <FileCheck2 className="w-3 h-3" /> App: {v.application_stage || 'Linked'}
                          </button>
                        ) : v.status === 'Attended' ? (
                          <button
                            onClick={() => handleStartApplicationFromViewing(v)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            <FileCheck2 className="w-3 h-3" /> Start App
                          </button>
                        ) : null}
                      </p>
                      {v.feedback && <p className="text-slate-700 bg-slate-50 rounded-lg px-3 py-1.5 border border-slate-100">"{v.feedback}"</p>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LEAD 360° SLIDE-OVER DRAWER */}
      <SlideOverDrawer
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.full_name || ''}
        subtitle={selectedLead ? `${selectedLead.source} • ${selectedLead.phone} • ${selectedLead.email}` : ''}
      >
        {selectedLead && (
          <div className="space-y-6 text-sm">
            <form onSubmit={handleSaveLeadEdits} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Lead Rating</label>
                  <select
                    value={editLeadForm.temperature}
                    onChange={(e) => setEditLeadForm({ ...editLeadForm, temperature: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  >
                    <option value="Hot">Hot Lead</option>
                    <option value="Warm">Warm Lead</option>
                    <option value="Cold">Cold Lead</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Lead Status</label>
                  <select
                    value={editLeadForm.status}
                    onChange={(e) => setEditLeadForm({ ...editLeadForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  >
                    {LEAD_STATUSES.filter((s) => s !== 'All').map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={editLeadForm.next_follow_up}
                    onChange={(e) => setEditLeadForm({ ...editLeadForm, next_follow_up: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Min Budget (R)</label>
                  <input type="number" value={editLeadForm.budget_min} onChange={(e) => setEditLeadForm({ ...editLeadForm, budget_min: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Max Budget (R)</label>
                  <input type="number" value={editLeadForm.budget_max} onChange={(e) => setEditLeadForm({ ...editLeadForm, budget_max: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Preferred Area</label>
                  <input value={editLeadForm.preferred_area} onChange={(e) => setEditLeadForm({ ...editLeadForm, preferred_area: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Agent Notes</label>
                <textarea rows={3} value={editLeadForm.notes} onChange={(e) => setEditLeadForm({ ...editLeadForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                {selectedLead.status !== 'Converted' && (
                  <button
                    type="button"
                    onClick={() => handleConvertLead(selectedLead)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Promote to Formal Application →
                  </button>
                )}
                <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">
                  Save Lead Details
                </button>
              </div>
            </form>

            {/* Lead's Complete Showing History */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-slate-900">Properties Shown to {selectedLead.full_name}</h4>
                <button
                  onClick={() => openLogViewingForLead(selectedLead)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200"
                >
                  + Log Showing
                </button>
              </div>
              {viewings.filter((v) => v.lead_id === selectedLead.id).length === 0 ? (
                <p className="text-xs text-slate-400 italic">No viewings logged for this lead yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {viewings
                    .filter((v) => v.lead_id === selectedLead.id)
                    .map((v) => (
                      <div key={v.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{v.property_name}{v.unit_number ? ` — ${v.unit_number}` : ''}</span>
                          <div className="flex gap-1.5">
                            <StatusBadge value={v.status} />
                            <StatusBadge value={v.interest_level} />
                          </div>
                        </div>
                        <p className="text-slate-500">{v.viewing_date} • Shown by {v.agent_name}</p>
                        {v.feedback && <p className="text-slate-700 pt-1">Feedback: "{v.feedback}"</p>}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* ADD LEAD MODAL */}
      <Modal open={showAddLead} onClose={() => setShowAddLead(false)} title="Add Rental Lead / Inquiry">
        <form onSubmit={handleAddLead} className="space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
              <input required value={leadForm.full_name} onChange={(e) => setLeadForm({ ...leadForm, full_name: e.target.value })} placeholder="e.g. Lerato Molefe" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Rating</label>
              <select value={leadForm.temperature} onChange={(e) => setLeadForm({ ...leadForm, temperature: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold">
                <option value="Hot">Hot Lead</option>
                <option value="Warm">Warm Lead</option>
                <option value="Cold">Cold Lead</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Source</label>
              <select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                {SOURCES.filter((s) => s !== 'All').map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Phone</label>
              <input value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} placeholder="+27 82 ..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
              <input type="email" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Min Budget (R)</label>
              <input type="number" value={leadForm.budget_min} onChange={(e) => setLeadForm({ ...leadForm, budget_min: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Max Budget (R)</label>
              <input type="number" value={leadForm.budget_max} onChange={(e) => setLeadForm({ ...leadForm, budget_max: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Preferred Area</label>
              <input value={leadForm.preferred_area} onChange={(e) => setLeadForm({ ...leadForm, preferred_area: e.target.value })} placeholder="Sea Point / Sandton" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Property / Unit of Interest</label>
            <select value={leadForm.preferred_unit_id} onChange={(e) => setLeadForm({ ...leadForm, preferred_unit_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              {allUnits.map((u) => (
                <option key={u.id} value={u.id}>{u.property_name} — {u.unit_number} ({formatZAR(u.market_rent)} • {u.status})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
            <textarea rows={2} value={leadForm.notes} onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
            <label className="flex items-center gap-2 text-xs font-bold text-emerald-950 cursor-pointer">
              <input
                type="checkbox"
                checked={leadForm.log_initial_viewing}
                onChange={(e) => setLeadForm({ ...leadForm, log_initial_viewing: e.target.checked })}
              />
              Also log / schedule a property viewing for this lead right now
            </label>
            {leadForm.log_initial_viewing && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Viewing Date & Time</label>
                  <input value={leadForm.initial_viewing_date} onChange={(e) => setLeadForm({ ...leadForm, initial_viewing_date: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Viewing Status</label>
                  <select value={leadForm.initial_viewing_status} onChange={(e) => setLeadForm({ ...leadForm, initial_viewing_status: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs">
                    <option value="Attended">Already Shown (Attended)</option>
                    <option value="Scheduled">Upcoming (Scheduled)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setShowAddLead(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save Lead</button>
          </div>
        </form>
      </Modal>

      {/* LOG / SCHEDULE VIEWING MODAL */}
      <Modal open={showLogViewing} onClose={() => setShowLogViewing(false)} title="Log or Schedule Property Showing">
        <form onSubmit={handleLogViewing} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Lead / Prospect *</label>
            <select required value={viewingForm.lead_id} onChange={(e) => setViewingForm({ ...viewingForm, lead_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              {leads.map((l) => (
                <option key={l.id} value={l.id}>{l.full_name} ({l.phone || l.email})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Property & Unit Shown *</label>
            <select required value={viewingForm.unit_id} onChange={(e) => setViewingForm({ ...viewingForm, unit_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              {allUnits.map((u) => (
                <option key={u.id} value={u.id}>{u.property_name} — {u.unit_number} ({formatZAR(u.market_rent)} • {u.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Date & Time *</label>
              <input required value={viewingForm.viewing_date} onChange={(e) => setViewingForm({ ...viewingForm, viewing_date: e.target.value })} placeholder="2026-12-06 14:30" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Attendance</label>
              <select value={viewingForm.status} onChange={(e) => setViewingForm({ ...viewingForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option value="Attended">Attended (Shown)</option>
                <option value="Scheduled">Scheduled</option>
                <option value="No-Show">No-Show</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Interest Level</label>
              <select value={viewingForm.interest_level} onChange={(e) => setViewingForm({ ...viewingForm, interest_level: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Hot</option>
                <option>Warm</option>
                <option>Lukewarm</option>
                <option>Not Interested</option>
                <option>Pending</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Prospect Feedback</label>
            <textarea rows={2} value={viewingForm.feedback} onChange={(e) => setViewingForm({ ...viewingForm, feedback: e.target.value })} placeholder="What did they like or object to?" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Follow-Up Action</label>
            <input value={viewingForm.follow_up_action} onChange={(e) => setViewingForm({ ...viewingForm, follow_up_action: e.target.value })} placeholder="e.g. Send FICA checklist via WhatsApp" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowLogViewing(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Save Showing</button>
          </div>
        </form>
      </Modal>

      {/* EDIT VIEWING OUTCOME MODAL */}
      <Modal open={Boolean(editingViewing)} onClose={() => setEditingViewing(null)} title={`Update Showing — ${editingViewing?.lead_name || ''}`}>
        {editingViewing && (
          <form onSubmit={handleUpdateViewing} className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Date & Time</label>
                <input value={editingViewing.viewing_date} onChange={(e) => setEditingViewing({ ...editingViewing, viewing_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Attendance</label>
                <select value={editingViewing.status} onChange={(e) => setEditingViewing({ ...editingViewing, status: e.target.value as PropertyViewing['status'] })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                  <option>Scheduled</option>
                  <option>Attended</option>
                  <option>No-Show</option>
                  <option>Cancelled</option>
                  <option>Rescheduled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Interest Level</label>
                <select value={editingViewing.interest_level} onChange={(e) => setEditingViewing({ ...editingViewing, interest_level: e.target.value as PropertyViewing['interest_level'] })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                  <option>Hot</option>
                  <option>Warm</option>
                  <option>Lukewarm</option>
                  <option>Not Interested</option>
                  <option>Pending</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Prospect Feedback</label>
              <textarea rows={3} value={editingViewing.feedback} onChange={(e) => setEditingViewing({ ...editingViewing, feedback: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Follow-Up Action</label>
              <input value={editingViewing.follow_up_action} onChange={(e) => setEditingViewing({ ...editingViewing, follow_up_action: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingViewing(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save Outcome</button>
            </div>
          </form>
        )}
      </Modal>

      {/* PRINTABLE LANDLORD SHOWING FEEDBACK REPORT */}
      <PrintableModal
        open={showPrintReport}
        onClose={() => setShowPrintReport(false)}
        title="Property Viewing & Prospect Feedback Register"
        docRef={propertyFilter === 'All' ? 'ALL-PORTFOLIO-SHOWINGS' : `PROP-${propertyFilter}-SHOWINGS`}
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">
            Summary of all logged property viewings, prospect attendance, interest levels, and feedback for landlord marketing review.
          </p>
          <table className="w-full border border-slate-200">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Prospect</th>
                <th className="p-2.5 text-left">Property / Unit</th>
                <th className="p-2.5 text-left">Status / Interest</th>
                <th className="p-2.5 text-left">Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredViewings.map((v) => (
                <tr key={v.id}>
                  <td className="p-2.5 whitespace-nowrap">{v.viewing_date}</td>
                  <td className="p-2.5 font-bold">{v.lead_name}</td>
                  <td className="p-2.5">{v.property_name}{v.unit_number ? ` — ${v.unit_number}` : ''}</td>
                  <td className="p-2.5">{v.status} ({v.interest_level})</td>
                  <td className="p-2.5">{v.feedback || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintableModal>

      <SendPropertyLinkModal
        open={showSendLinkModal}
        onClose={() => setShowSendLinkModal(false)}
        properties={properties}
      />
    </div>
  );
}
