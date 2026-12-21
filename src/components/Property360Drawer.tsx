import React, { useEffect, useState, useCallback } from 'react';
import {
  Building2, BedDouble, Car, Maximize2, Wallet, Wrench, ClipboardCheck,
  Users, Eye, Award, FileText, Share2, Edit3, Check, X, Plus, Phone, Mail,
  ShieldCheck, Landmark, Star, CalendarDays, Copy,
} from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../api.ts';
import { SlideOverDrawer, StatusBadge } from './ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface Property360Data {
  property: {
    id: number;
    name: string;
    category: string;
    street_address: string;
    suburb: string;
    city: string;
    province: string;
    postal_code: string;
    municipal_account_ref: string;
    body_corporate_name: string;
    monthly_levy_estimate: number;
    commission_pct: number;
    access_notes: string;
    landlord_name: string;
    landlord_entity: string;
    landlord_email: string;
    landlord_phone: string;
    landlord_bank: string;
    landlord_account: string;
    landlord_auto_approve_limit: number;
    assigned_agent_name: string | null;
    assigned_agent_branch: string | null;
    assigned_agent_email: string | null;
  };
  kpis: {
    totalUnits: number;
    occupiedUnits: number;
    vacantUnits: number;
    occupancyRate: number;
    monthlyRentRoll: number;
    potentialMarketRent: number;
    decBilled: number;
    decCollected: number;
    collectionRate: number;
    totalArrears: number;
    trustDepositsPrincipal: number;
    trustDepositsInterest: number;
    monthlyCommission: number;
    openTicketsCount: number;
    activeAppsCount: number;
    upcomingViewingsCount: number;
    workLogsCount: number;
  };
  units: Array<{
    id: number;
    unit_number: string;
    unit_type: string;
    bedrooms: number;
    bathrooms: number;
    parking_bays: number;
    size_sqm: number;
    market_rent: number;
    deposit_required: number;
    status: 'Occupied' | 'Vacant' | 'Under Application' | 'Maintenance';
    electricity_type: string;
    water_type: string;
    listing_headline: string;
    lease_code: string | null;
    lease_rent: number | null;
    lease_end_date: string | null;
    lease_status: string | null;
    tenant_name: string | null;
    tenant_email: string | null;
    tenant_phone: string | null;
  }>;
  leases: Array<{
    id: number;
    lease_code: string;
    unit_number: string;
    tenant_name: string;
    tenant_email: string;
    tenant_phone: string;
    lease_type: string;
    start_date: string;
    end_date: string;
    monthly_rent: number;
    escalation_pct: number;
    deposit_principal: number;
    deposit_interest_accrued: number;
    trust_account_ref: string;
    status: string;
  }>;
  invoices: Array<{
    id: number;
    invoice_number: string;
    lease_code: string;
    unit_number: string;
    tenant_name: string;
    billing_period: string;
    due_date: string;
    total_amount: number;
    amount_paid: number;
    status: string;
    arrears_stage: string;
  }>;
  maintenance: Array<{
    id: number;
    ticket_code: string;
    unit_number: string;
    tenant_name: string | null;
    contractor_name: string | null;
    title: string;
    category: string;
    priority: string;
    status: string;
    quoted_amount: number | null;
    final_cost: number | null;
    landlord_approval_status: string;
    created_at: string;
  }>;
  inspections: Array<{
    id: number;
    unit_number: string;
    lease_code: string | null;
    tenant_name: string | null;
    inspection_type: string;
    scheduled_date: string;
    status: string;
    agent_signed: number;
    tenant_signed: number;
    estimated_deposit_deduction: number;
  }>;
  pipeline: {
    applications: Array<{
      id: number;
      applicant_name: string;
      applicant_email: string;
      unit_number: string;
      market_rent: number;
      net_monthly_income: number;
      credit_score: number;
      fica_complete: number;
      stage: string;
      viewing_date: string;
    }>;
    viewings: Array<{
      id: number;
      unit_number: string | null;
      prospect_name: string;
      prospect_phone: string;
      viewing_date: string;
      status: string;
      interest_level: string;
      feedback: string;
    }>;
    shareLinks: Array<{
      id: number;
      token: string;
      unit_number: string | null;
      recipient_name: string;
      clicks_count: number;
      registrations_count: number;
      created_at: string;
    }>;
  };
  workLogs: Array<{
    id: number;
    unit_number: string | null;
    agent_name: string;
    work_type: string;
    title: string;
    description: string;
    outcome: string;
    hours_spent: number;
    work_date: string;
    featured: number;
    visible_to_landlord: number;
  }>;
  documents: Array<{
    id: number;
    title: string;
    category: string;
    file_name: string;
    file_size: string;
    visibility: string;
    uploaded_at: string;
  }>;
}

type TabId = 'overview' | 'units' | 'financials' | 'maintenance' | 'pipeline' | 'work';

export function Property360Drawer({
  propertyId,
  onClose,
  onAddUnit,
  onSendLink,
  onPropertyUpdated,
}: {
  propertyId: number | null;
  onClose: () => void;
  onAddUnit: () => void;
  onSendLink: (propId: number) => void;
  onPropertyUpdated: () => Promise<void>;
}) {
  const { showToast } = useAuth();
  const [data, setData] = useState<Property360Data | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<TabId>('overview');

  // Inline property edit state
  const [editingProp, setEditingProp] = useState(false);
  const [propEditForm, setPropEditForm] = useState({
    street_address: '',
    municipal_account_ref: '',
    body_corporate_name: '',
    monthly_levy_estimate: '0',
    commission_pct: '8.5',
    access_notes: '',
  });

  // Inline unit edit state
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [unitEditForm, setUnitEditForm] = useState({
    status: 'Vacant',
    market_rent: '0',
    deposit_required: '0',
    listing_headline: '',
  });

  // Quick log maintenance inside 360 drawer
  const [showQuickTicket, setShowQuickTicket] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    unit_id: '',
    title: '',
    description: '',
    category: 'Plumbing',
    priority: 'Medium',
  });

  // Quick log work inside 360 drawer
  const [showQuickWork, setShowQuickWork] = useState(false);
  const [workForm, setWorkForm] = useState({
    work_type: 'Property Inspection',
    title: '',
    description: '',
    outcome: '',
    hours_spent: '1.5',
    visible_to_landlord: true,
    featured: false,
  });

  const load360 = useCallback(async (id: number) => {
    setLoading(true);
    try {
      const res = await apiFetch<Property360Data>(`/api/properties/${id}/360`);
      setData(res);
      setPropEditForm({
        street_address: res.property.street_address || '',
        municipal_account_ref: res.property.municipal_account_ref || '',
        body_corporate_name: res.property.body_corporate_name || '',
        monthly_levy_estimate: String(res.property.monthly_levy_estimate || 0),
        commission_pct: String(res.property.commission_pct || 8),
        access_notes: res.property.access_notes || '',
      });
      if (res.units.length > 0) {
        setTicketForm((prev) => ({ ...prev, unit_id: prev.unit_id || String(res.units[0].id) }));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load 360° property view', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!propertyId) {
      setData(null);
      setEditingProp(false);
      setEditingUnitId(null);
      return;
    }
    setTab('overview');
    load360(propertyId);
  }, [propertyId, load360]);

  async function handleSavePropertyEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!propertyId) return;
    try {
      await apiFetch(`/api/properties/${propertyId}`, {
        method: 'PUT',
        body: JSON.stringify(propEditForm),
      });
      showToast('Property details updated.');
      setEditingProp(false);
      await load360(propertyId);
      await onPropertyUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update property', 'error');
    }
  }

  async function handleSaveUnitEdit(unitId: number) {
    if (!propertyId) return;
    try {
      await apiFetch(`/api/properties/units/${unitId}`, {
        method: 'PUT',
        body: JSON.stringify(unitEditForm),
      });
      showToast('Unit updated.');
      setEditingUnitId(null);
      await load360(propertyId);
      await onPropertyUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update unit', 'error');
    }
  }

  async function handleQuickCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!propertyId) return;
    try {
      await apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify(ticketForm),
      });
      showToast('Maintenance ticket logged.');
      setShowQuickTicket(false);
      setTicketForm((prev) => ({ ...prev, title: '', description: '' }));
      await load360(propertyId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log maintenance ticket', 'error');
    }
  }

  async function handleQuickLogWork(e: React.FormEvent) {
    e.preventDefault();
    if (!propertyId) return;
    try {
      await apiFetch('/api/work', {
        method: 'POST',
        body: JSON.stringify({
          ...workForm,
          property_id: propertyId,
          work_date: new Date().toISOString().slice(0, 10),
        }),
      });
      showToast('Work milestone added to showcase & property history.');
      setShowQuickWork(false);
      setWorkForm({
        work_type: 'Property Inspection',
        title: '',
        description: '',
        outcome: '',
        hours_spent: '1.5',
        visible_to_landlord: true,
        featured: false,
      });
      await load360(propertyId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log work', 'error');
    }
  }

  const tabs: Array<{ id: TabId; label: string; count?: number }> = data
    ? [
        { id: 'overview', label: 'Overview & Specs' },
        { id: 'units', label: 'Units & Leases', count: data.units.length },
        { id: 'financials', label: 'Financials', count: data.invoices.length },
        { id: 'maintenance', label: 'Maint. & Insp.', count: data.kpis.openTicketsCount },
        { id: 'pipeline', label: 'Pipeline', count: data.pipeline.applications.length + data.pipeline.viewings.length },
        { id: 'work', label: 'Work Log', count: data.workLogs.length },
      ]
    : [];

  return (
    <SlideOverDrawer
      open={propertyId !== null}
      onClose={onClose}
      title={data ? `${data.property.name} — 360° Manage` : 'Property 360° Manage'}
      subtitle={
        data
          ? `${data.property.street_address}, ${data.property.suburb}, ${data.property.city} (${data.property.province})`
          : 'Loading complete property dossier...'
      }
    >
      {loading || !data ? (
        <div className="py-12 text-center text-xs text-slate-500">Loading 360° property telemetry...</div>
      ) : (
        <div className="space-y-5 text-xs">
          {/* Top Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge value={data.property.category} />
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">
                Mandate {data.property.commission_pct}%
              </span>
              {data.property.assigned_agent_name && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                  Agent: {data.property.assigned_agent_name}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onSendLink(data.property.id)}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 font-bold inline-flex items-center gap-1 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" /> Send Link
              </button>
              <button
                onClick={onAddUnit}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Unit
              </button>
            </div>
          </div>

          {/* 4 Live KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <p className="text-[10px] font-bold uppercase text-emerald-800">Occupancy</p>
              <p className="text-base font-extrabold text-emerald-950 mt-0.5">{data.kpis.occupancyRate}%</p>
              <p className="text-[11px] text-emerald-700">{data.kpis.occupiedUnits}/{data.kpis.totalUnits} units</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Monthly Rent Roll</p>
              <p className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">{formatZAR(data.kpis.monthlyRentRoll)}</p>
              <p className="text-[11px] text-slate-500">Pot: {formatZAR(data.kpis.potentialMarketRent)}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Dec Collected</p>
              <p className="text-base font-extrabold text-indigo-700 tabular-nums mt-0.5">{formatZAR(data.kpis.decCollected)}</p>
              <p className={`text-[11px] font-bold ${data.kpis.totalArrears > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {data.kpis.totalArrears > 0 ? `Arrears: ${formatZAR(data.kpis.totalArrears)}` : `${data.kpis.collectionRate}% collected`}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-500">Trust Deposits</p>
              <p className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
                {formatZAR(data.kpis.trustDepositsPrincipal + data.kpis.trustDepositsInterest)}
              </p>
              <p className="text-[11px] text-slate-500">Comm: {formatZAR(data.kpis.monthlyCommission)}/mo</p>
            </div>
          </div>

          {/* 6-Tab Navigation */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.count !== undefined && t.count > 0 && (
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'}`}>
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: OVERVIEW, LANDLORD & INLINE PROPERTY EDIT */}
          {tab === 'overview' && (
            <div className="space-y-4">
              {/* Landlord Owner Card */}
              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-700" /> Landlord / Owner Details
                  </p>
                  <span className="text-[11px] font-bold text-amber-800">
                    Auto-Approve Maint: {formatZAR(data.property.landlord_auto_approve_limit || 2500)}
                  </span>
                </div>
                <p className="text-sm font-extrabold text-slate-900">
                  {data.property.landlord_name} {data.property.landlord_entity ? `(${data.property.landlord_entity})` : ''}
                </p>
                <div className="flex flex-wrap gap-4 text-slate-700">
                  <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-amber-700" /> {data.property.landlord_email}</span>
                  <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-amber-700" /> {data.property.landlord_phone}</span>
                  {data.property.landlord_bank && (
                    <span className="flex items-center gap-1"><Landmark className="w-3.5 h-3.5 text-amber-700" /> {data.property.landlord_bank} {data.property.landlord_account}</span>
                  )}
                </div>
              </div>

              {/* Property Specifications & Inline Edit */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600" /> Property Profile, Municipal &amp; Access Info
                  </h4>
                  {!editingProp && (
                    <button
                      onClick={() => setEditingProp(true)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" /> Edit Details
                    </button>
                  )}
                </div>

                {editingProp ? (
                  <form onSubmit={handleSavePropertyEdit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Street Address</label>
                        <input
                          value={propEditForm.street_address}
                          onChange={(e) => setPropEditForm({ ...propEditForm, street_address: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Municipal Account Ref</label>
                        <input
                          value={propEditForm.municipal_account_ref}
                          onChange={(e) => setPropEditForm({ ...propEditForm, municipal_account_ref: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Body Corporate / HOA</label>
                        <input
                          value={propEditForm.body_corporate_name}
                          onChange={(e) => setPropEditForm({ ...propEditForm, body_corporate_name: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Monthly Levy (R)</label>
                          <input
                            type="number"
                            value={propEditForm.monthly_levy_estimate}
                            onChange={(e) => setPropEditForm({ ...propEditForm, monthly_levy_estimate: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Commission (%)</label>
                          <input
                            type="number"
                            step="0.5"
                            value={propEditForm.commission_pct}
                            onChange={(e) => setPropEditForm({ ...propEditForm, commission_pct: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Access, Gate &amp; Key Notes</label>
                      <textarea
                        rows={2}
                        value={propEditForm.access_notes}
                        onChange={(e) => setPropEditForm({ ...propEditForm, access_notes: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setEditingProp(false)} className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold">
                        Cancel
                      </button>
                      <button type="submit" className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Save Changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-400">Street Address</p>
                      <p className="font-bold text-slate-900 mt-0.5">{data.property.street_address}, {data.property.suburb}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Municipal Account Ref</p>
                      <p className="font-mono font-bold text-slate-900 mt-0.5">{data.property.municipal_account_ref || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Body Corporate / HOA</p>
                      <p className="font-bold text-slate-900 mt-0.5">{data.property.body_corporate_name || 'Freehold'}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Monthly Levy Estimate</p>
                      <p className="font-bold text-slate-900 mt-0.5">{formatZAR(data.property.monthly_levy_estimate)}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-slate-400">Gate, Security &amp; Key Access Notes</p>
                      <p className="text-slate-700 mt-0.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        {data.property.access_notes || 'No access notes recorded.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Property Documents */}
              <div className="space-y-2">
                <h4 className="font-extrabold text-slate-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500" /> Property Documents ({data.documents.length})
                </h4>
                {data.documents.length === 0 ? (
                  <p className="text-slate-400 italic">No documents uploaded for this property yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {data.documents.map((d) => (
                      <div key={d.id} className="p-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{d.title}</p>
                          <p className="text-[11px] text-slate-500">{d.category} • {d.file_name} ({d.file_size})</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold text-[10px] uppercase">
                          {d.visibility.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: UNITS (INLINE EDIT) & ACTIVE LEASES */}
          {tab === 'units' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-slate-900">Units &amp; Quick Pricing ({data.units.length})</h4>
                  <button onClick={onAddUnit} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px]">
                    + Add Unit
                  </button>
                </div>
                {data.units.map((u) => {
                  const isEditing = editingUnitId === u.id;
                  return (
                    <div key={u.id} className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-slate-900">{u.unit_number}</span>
                            <span className="text-slate-500">{u.unit_type}</span>
                            <StatusBadge value={u.status} />
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-slate-500 mt-1">
                            <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /> {u.bedrooms} Bed / {u.bathrooms} Bath</span>
                            <span className="flex items-center gap-1"><Car className="w-3.5 h-3.5" /> {u.parking_bays} Bays</span>
                            <span className="flex items-center gap-1"><Maximize2 className="w-3.5 h-3.5" /> {u.size_sqm} m²</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Utilities: {u.electricity_type} • {u.water_type}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-slate-900 tabular-nums">{formatZAR(u.market_rent)}/mo</p>
                          <p className="text-[11px] text-slate-500">Deposit: {formatZAR(u.deposit_required)}</p>
                          {!isEditing && (
                            <button
                              onClick={() => {
                                setEditingUnitId(u.id);
                                setUnitEditForm({
                                  status: u.status,
                                  market_rent: String(u.market_rent),
                                  deposit_required: String(u.deposit_required),
                                  listing_headline: u.listing_headline || '',
                                });
                              }}
                              className="mt-1 text-[11px] font-bold text-emerald-700 hover:underline inline-flex items-center gap-0.5"
                            >
                              <Edit3 className="w-3 h-3" /> Quick Edit
                            </button>
                          )}
                        </div>
                      </div>

                      {u.tenant_name && (
                        <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-emerald-950">
                            Tenant: {u.tenant_name} ({u.lease_code})
                          </span>
                          <span className="text-emerald-800">
                            {u.tenant_phone} • Ends {formatDateSA(u.lease_end_date)}
                          </span>
                        </div>
                      )}

                      {isEditing && (
                        <div className="pt-2 border-t border-slate-100 space-y-2.5">
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Status</label>
                              <select
                                value={unitEditForm.status}
                                onChange={(e) => setUnitEditForm({ ...unitEditForm, status: e.target.value })}
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                              >
                                {u.lease_code ? (
                                  <>
                                    <option>Occupied</option>
                                    <option>Maintenance</option>
                                  </>
                                ) : (
                                  <>
                                    <option>Vacant</option>
                                    <option>Under Application</option>
                                    <option>Maintenance</option>
                                  </>
                                )}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Market Rent (R)</label>
                              <input
                                type="number"
                                value={unitEditForm.market_rent}
                                onChange={(e) => setUnitEditForm({ ...unitEditForm, market_rent: e.target.value })}
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Deposit (R)</label>
                              <input
                                type="number"
                                value={unitEditForm.deposit_required}
                                onChange={(e) => setUnitEditForm({ ...unitEditForm, deposit_required: e.target.value })}
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                          </div>
                          <input
                            value={unitEditForm.listing_headline}
                            onChange={(e) => setUnitEditForm({ ...unitEditForm, listing_headline: e.target.value })}
                            placeholder="Marketing headline..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button onClick={() => setEditingUnitId(null)} className="px-2.5 py-1 rounded-lg border border-slate-300 font-bold inline-flex items-center gap-1">
                              <X className="w-3 h-3" /> Cancel
                            </button>
                            <button onClick={() => handleSaveUnitEdit(u.id)} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1">
                              <Check className="w-3 h-3" /> Save Unit
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Active Leases & Trust Deposits */}
              <div className="space-y-2.5">
                <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Leases &amp; Section 54 Trust Deposits ({data.leases.length})
                </h4>
                {data.leases.length === 0 ? (
                  <p className="text-slate-400 italic">No active leases on this property yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.leases.map((l) => (
                      <div key={l.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-extrabold text-slate-900">{l.unit_number} — {l.tenant_name}</p>
                          <StatusBadge value={l.status} />
                        </div>
                        <p className="text-slate-600">
                          {l.lease_code} • {formatDateSA(l.start_date)} → {formatDateSA(l.end_date)} • {l.escalation_pct}% annual esc.
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Trust Ref <span className="font-mono font-bold text-slate-700">{l.trust_account_ref}</span>: {formatZAR(l.deposit_principal)} principal + {formatZAR(l.deposit_interest_accrued)} interest
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: PROPERTY FINANCIALS & INVOICES */}
          {tab === 'financials' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-indigo-600" /> December 2026 Collection Performance
                  </span>
                  <span className="font-extrabold text-indigo-700">{data.kpis.collectionRate}%</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.min(100, data.kpis.collectionRate)}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Collected: <strong>{formatZAR(data.kpis.decCollected)}</strong></span>
                  <span>Billed: <strong>{formatZAR(data.kpis.decBilled)}</strong></span>
                  <span>Arrears: <strong className={data.kpis.totalArrears > 0 ? 'text-rose-600' : 'text-emerald-700'}>{formatZAR(data.kpis.totalArrears)}</strong></span>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-extrabold text-slate-900">Recent Property Invoices ({data.invoices.length})</h4>
                {data.invoices.length === 0 ? (
                  <p className="text-slate-400 italic">No invoices billed for this property yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    {data.invoices.map((inv) => {
                      const bal = Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid));
                      return (
                        <div key={inv.id} className="p-3 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">{inv.unit_number} — {inv.tenant_name}</p>
                            <p className="text-[11px] text-slate-500 font-mono">
                              {inv.invoice_number} • {inv.billing_period} • Due {formatDateSA(inv.due_date)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-extrabold text-slate-900 tabular-nums">{formatZAR(inv.total_amount)}</p>
                            <div className="flex items-center justify-end gap-1.5 mt-0.5">
                              {bal > 0 && <span className="text-[10px] font-bold text-rose-600">Bal {formatZAR(bal)}</span>}
                              <StatusBadge value={inv.status} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: MAINTENANCE & INSPECTIONS */}
          {tab === 'maintenance' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-amber-600" /> Maintenance Tickets ({data.maintenance.length})
                  </h4>
                  <button
                    onClick={() => setShowQuickTicket((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px] inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Log Ticket
                  </button>
                </div>

                {showQuickTicket && (
                  <form onSubmit={handleQuickCreateTicket} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={ticketForm.unit_id}
                        onChange={(e) => setTicketForm({ ...ticketForm, unit_id: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      >
                        {data.units.map((u) => (
                          <option key={u.id} value={u.id}>{u.unit_number}</option>
                        ))}
                      </select>
                      <select
                        value={ticketForm.category}
                        onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      >
                        <option>Plumbing</option>
                        <option>Electrical</option>
                        <option>Security / Gate</option>
                        <option>Appliances</option>
                        <option>General Repairs</option>
                      </select>
                      <select
                        value={ticketForm.priority}
                        onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      >
                        <option>Emergency</option>
                        <option>High</option>
                        <option>Medium</option>
                        <option>Low</option>
                      </select>
                    </div>
                    <input
                      required
                      value={ticketForm.title}
                      onChange={(e) => setTicketForm({ ...ticketForm, title: e.target.value })}
                      placeholder="Issue title (e.g. Geyser pressure valve drip)..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                    <textarea
                      required
                      rows={2}
                      value={ticketForm.description}
                      onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                      placeholder="Details & contractor access notes..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => setShowQuickTicket(false)} className="px-3 py-1 rounded-lg border border-slate-300 font-bold">Cancel</button>
                      <button type="submit" className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold">Save Ticket</button>
                    </div>
                  </form>
                )}

                {data.maintenance.length === 0 ? (
                  <p className="text-slate-400 italic">No maintenance tickets logged on this property.</p>
                ) : (
                  <div className="space-y-2">
                    {data.maintenance.map((m) => (
                      <div key={m.id} className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-slate-900">{m.ticket_code}: {m.title}</p>
                          <StatusBadge value={m.status} />
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {m.unit_number} • {m.category} ({m.priority}) • Contractor: {m.contractor_name || 'Unassigned'}
                          {m.quoted_amount ? ` • Quote ${formatZAR(m.quoted_amount)}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ClipboardCheck className="w-4 h-4 text-emerald-600" /> Inspections ({data.inspections.length})
                </h4>
                {data.inspections.length === 0 ? (
                  <p className="text-slate-400 italic">No inspections recorded for this property yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.inspections.map((insp) => (
                      <div key={insp.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{insp.inspection_type} Inspection — {insp.unit_number}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatDateSA(insp.scheduled_date)} • {insp.tenant_name || 'Vacant'} • Agent {insp.agent_signed ? '✓' : 'Pending'} / Tenant {insp.tenant_signed ? '✓' : 'Pending'}
                          </p>
                        </div>
                        <StatusBadge value={insp.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: LEASING PIPELINE (APPS, VIEWINGS, SHARE LINKS) */}
          {tab === 'pipeline' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <h4 className="font-extrabold text-slate-900">Rental Applications ({data.pipeline.applications.length})</h4>
                {data.pipeline.applications.length === 0 ? (
                  <p className="text-slate-400 italic">No rental applications on this property yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.pipeline.applications.map((a) => (
                      <div key={a.id} className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{a.applicant_name} ({a.unit_number})</p>
                          <p className="text-[11px] text-slate-500">
                            TPN {a.credit_score} • Income {formatZAR(a.net_monthly_income)}/mo • FICA {a.fica_complete ? 'Verified' : 'Pending'}
                          </p>
                        </div>
                        <StatusBadge value={a.stage} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-indigo-600" /> Property Viewings ({data.pipeline.viewings.length})
                </h4>
                {data.pipeline.viewings.length === 0 ? (
                  <p className="text-slate-400 italic">No viewings logged for this property yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.pipeline.viewings.map((v) => (
                      <div key={v.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-slate-900">{v.prospect_name} {v.unit_number ? `(${v.unit_number})` : ''}</p>
                          <div className="flex items-center gap-1">
                            <StatusBadge value={v.status} />
                            {v.interest_level !== 'Pending' && <StatusBadge value={v.interest_level} />}
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <CalendarDays className="w-3 h-3" /> {v.viewing_date} • {v.prospect_phone}
                        </p>
                        {v.feedback && <p className="text-[11px] text-slate-600 italic">"{v.feedback}"</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-slate-900">Gated Invite Links ({data.pipeline.shareLinks.length})</h4>
                  <button
                    onClick={() => onSendLink(data.property.id)}
                    className="text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    + Create Invite Link
                  </button>
                </div>
                {data.pipeline.shareLinks.length === 0 ? (
                  <p className="text-slate-400 italic">No property invite links sent yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.pipeline.shareLinks.map((lnk) => {
                      const url = `${window.location.origin}/?invite=${lnk.token}`;
                      return (
                        <div key={lnk.id} className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">
                              {lnk.recipient_name || 'Open Invite Link'} {lnk.unit_number ? `(${lnk.unit_number})` : ''}
                            </p>
                            <p className="text-[11px] text-slate-500">{lnk.clicks_count} views • {lnk.registrations_count} registered leads</p>
                          </div>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(url);
                              showToast('Invite link copied!');
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: AGENT WORK LOG */}
          {tab === 'work' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" /> Proof-of-Work History ({data.workLogs.length})
                </h4>
                <button
                  onClick={() => setShowQuickWork((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Log Work
                </button>
              </div>

              {showQuickWork && (
                <form onSubmit={handleQuickLogWork} className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={workForm.work_type}
                      onChange={(e) => setWorkForm({ ...workForm, work_type: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option>Property Inspection</option>
                      <option>Property Viewing</option>
                      <option>Tenant Placement</option>
                      <option>Marketing Campaign</option>
                      <option>Maintenance Coordination</option>
                      <option>Lease Renewal</option>
                    </select>
                    <input
                      type="number"
                      step="0.5"
                      value={workForm.hours_spent}
                      onChange={(e) => setWorkForm({ ...workForm, hours_spent: e.target.value })}
                      placeholder="Hours spent"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <input
                    required
                    value={workForm.title}
                    onChange={(e) => setWorkForm({ ...workForm, title: e.target.value })}
                    placeholder="Milestone title..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <textarea
                    required
                    rows={2}
                    value={workForm.description}
                    onChange={(e) => setWorkForm({ ...workForm, description: e.target.value })}
                    placeholder="What work was completed for this property?"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    value={workForm.outcome}
                    onChange={(e) => setWorkForm({ ...workForm, outcome: e.target.value })}
                    placeholder="Outcome / result for landlord..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={workForm.visible_to_landlord}
                        onChange={(e) => setWorkForm({ ...workForm, visible_to_landlord: e.target.checked })}
                      />
                      Share with Landlord
                    </label>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setShowQuickWork(false)} className="px-3 py-1 rounded-lg border border-slate-300 bg-white font-bold">Cancel</button>
                      <button type="submit" className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold">Save Work</button>
                    </div>
                  </div>
                </form>
              )}

              {data.workLogs.length === 0 ? (
                <p className="text-slate-400 italic">No agent work milestones logged for this property yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.workLogs.map((w) => (
                    <div key={w.id} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-extrabold text-slate-900 flex items-center gap-1">
                          {w.featured === 1 && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />}
                          {w.title}
                        </p>
                        <span className="text-[11px] text-slate-500">{w.work_date} • {w.hours_spent}h</span>
                      </div>
                      <p className="text-slate-600">{w.description}</p>
                      {w.outcome && <p className="text-[11px] font-bold text-emerald-700">Outcome: {w.outcome}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </SlideOverDrawer>
  );
}
