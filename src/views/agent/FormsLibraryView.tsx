import React, { useEffect, useState, useCallback } from 'react';
import {
  Lock, Building2, Plus, Search, FileText, Download, Trash2, Upload, Copy, Eye,
  ShieldCheck, Users, CheckCircle2,
} from 'lucide-react';
import { apiFetch, formatDateSA } from '../../api.ts';
import { StatCard, TabBar, Modal, EmptyState } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AgentPersonalForm, AgencyForm } from '../../types.ts';

interface PersonOption {
  id: number;
  name: string;
  email: string;
  phone: string;
  entity_name?: string;
}

const PERSONAL_CATEGORIES = [
  'Mandate Addendum',
  'Tenant Intake Form',
  'FICA / Vetting Sheet',
  'Handover Checklist',
  'Private Agreement',
  'Personal Form',
];

const AGENCY_CATEGORIES = [
  'All',
  'Lease & Mandate',
  'FICA & Vetting',
  'Inspections',
  'Legal & Notices',
  'Financial & Trust',
  'Marketing & Viewings',
];

export function FormsLibraryView() {
  const { user, showToast } = useAuth();
  const isPrincipal = user?.role === 'agency';

  const [tab, setTab] = useState<'personal' | 'agency'>(isPrincipal ? 'agency' : 'personal');
  const [personalForms, setPersonalForms] = useState<AgentPersonalForm[]>([]);
  const [agencyForms, setAgencyForms] = useState<AgencyForm[]>([]);
  const [landlords, setLandlords] = useState<PersonOption[]>([]);
  const [tenants, setTenants] = useState<PersonOption[]>([]);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'landlord' | 'tenant'>('all');
  const [personFilter, setPersonFilter] = useState('All');
  const [agencyCategoryFilter, setAgencyCategoryFilter] = useState('All');

  // Modals
  const [showAddPersonal, setShowAddPersonal] = useState(false);
  const [showUploadAgency, setShowUploadAgency] = useState(false);
  const [copyingAgencyForm, setCopyingAgencyForm] = useState<AgencyForm | null>(null);
  const [previewForm, setPreviewForm] = useState<{
    title: string;
    subtitle: string;
    fileName: string;
    content: string;
  } | null>(null);

  // Add Personal Form state
  const [personalForm, setPersonalForm] = useState({
    target_role: 'landlord' as 'landlord' | 'tenant',
    target_user_id: '',
    title: '',
    category: 'Mandate Addendum',
    file_name: '',
    file_size: '125 KB',
    form_content: '',
    tags: '',
  });

  // Upload Agency Form state (Principal only)
  const [agencyForm, setAgencyForm] = useState({
    title: '',
    category: 'Lease & Mandate',
    audience: 'All Agents',
    version: 'v1.0',
    file_name: '',
    file_size: '210 KB',
    description: '',
    form_content: '',
    is_mandatory: false,
  });

  // Copy Agency Form -> Personal Vault state
  const [copyTargetRole, setCopyTargetRole] = useState<'landlord' | 'tenant'>('tenant');
  const [copyTargetUserId, setCopyTargetUserId] = useState('');
  const [copyCustomTitle, setCopyCustomTitle] = useState('');

  const loadData = useCallback(async () => {
    const [pRes, aRes] = await Promise.all([
      apiFetch<{ forms: AgentPersonalForm[]; landlords: PersonOption[]; tenants: PersonOption[] }>('/api/forms/personal'),
      apiFetch<{ forms: AgencyForm[] }>('/api/forms/agency'),
    ]);
    setPersonalForms(pRes.forms || []);
    setLandlords(pRes.landlords || []);
    setTenants(pRes.tenants || []);
    setAgencyForms(aRes.forms || []);

    if (!personalForm.target_user_id && pRes.landlords.length > 0) {
      setPersonalForm((prev) => ({ ...prev, target_user_id: String(pRes.landlords[0].id) }));
    }
    if (!copyTargetUserId && pRes.tenants.length > 0) {
      setCopyTargetUserId(String(pRes.tenants[0].id));
    }
  }, [personalForm.target_user_id, copyTargetUserId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handlePersonalRoleChange(nextRole: 'landlord' | 'tenant') {
    const list = nextRole === 'landlord' ? landlords : tenants;
    setPersonalForm((prev) => ({
      ...prev,
      target_role: nextRole,
      target_user_id: list[0] ? String(list[0].id) : '',
    }));
  }

  function handleCopyRoleChange(nextRole: 'landlord' | 'tenant') {
    setCopyTargetRole(nextRole);
    const list = nextRole === 'landlord' ? landlords : tenants;
    setCopyTargetUserId(list[0] ? String(list[0].id) : '');
  }

  async function handleCreatePersonalForm(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/forms/personal', {
        method: 'POST',
        body: JSON.stringify({
          target_user_id: Number(personalForm.target_user_id),
          title: personalForm.title,
          category: personalForm.category,
          file_name: personalForm.file_name,
          file_size: personalForm.file_size,
          form_content: personalForm.form_content,
          tags: personalForm.tags,
        }),
      });
      showToast(`Private form "${personalForm.title}" saved to your personal vault.`);
      setShowAddPersonal(false);
      setPersonalForm((prev) => ({ ...prev, title: '', file_name: '', form_content: '', tags: '' }));
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save personal form', 'error');
    }
  }

  async function handleDeletePersonalForm(form: AgentPersonalForm) {
    if (!confirm(`Delete your private form "${form.title}"?`)) return;
    try {
      await apiFetch(`/api/forms/personal/${form.id}`, { method: 'DELETE' });
      showToast('Personal form deleted.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete form', 'error');
    }
  }

  async function handleUploadAgencyForm(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/forms/agency', {
        method: 'POST',
        body: JSON.stringify(agencyForm),
      });
      showToast(`Official agency form "${agencyForm.title}" uploaded for all agents.`);
      setShowUploadAgency(false);
      setAgencyForm({
        title: '',
        category: 'Lease & Mandate',
        audience: 'All Agents',
        version: 'v1.0',
        file_name: '',
        file_size: '210 KB',
        description: '',
        form_content: '',
        is_mandatory: false,
      });
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload agency form', 'error');
    }
  }

  async function handleDeleteAgencyForm(form: AgencyForm) {
    if (!confirm(`Remove "${form.title}" from the official Agency Forms Database?`)) return;
    try {
      await apiFetch(`/api/forms/agency/${form.id}`, { method: 'DELETE' });
      showToast('Agency form removed.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove agency form', 'error');
    }
  }

  function triggerDownloadFile(fileName: string, title: string, content: string) {
    const body = `${title}\n${'='.repeat(title.length)}\nFile: ${fileName}\n\n${content || 'Standard PropPulse SA form document.'}\n`;
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.txt') ? fileName : `${fileName.replace(/\.[^.]+$/, '')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function handleDownloadAgencyForm(form: AgencyForm) {
    try {
      await apiFetch(`/api/forms/agency/${form.id}/download`, { method: 'POST' });
      triggerDownloadFile(form.file_name, form.title, form.form_content || form.description);
      showToast(`Downloaded "${form.title}"`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download failed', 'error');
    }
  }

  async function handleCopyAgencyToPersonal(e: React.FormEvent) {
    e.preventDefault();
    if (!copyingAgencyForm || !copyTargetUserId) return;
    try {
      await apiFetch(`/api/forms/agency/${copyingAgencyForm.id}/copy-to-personal`, {
        method: 'POST',
        body: JSON.stringify({
          target_user_id: Number(copyTargetUserId),
          custom_title: copyCustomTitle,
        }),
      });
      showToast('Copied into your private Personal Forms Vault!');
      setCopyingAgencyForm(null);
      setCopyCustomTitle('');
      await loadData();
      setTab('personal');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Copy failed', 'error');
    }
  }

  const filteredPersonal = personalForms.filter((f) => {
    if (roleFilter !== 'all' && f.target_role !== roleFilter) return false;
    if (personFilter !== 'All' && String(f.target_user_id) !== personFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hit =
        f.title.toLowerCase().includes(q) ||
        f.target_user_name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.file_name.toLowerCase().includes(q) ||
        f.tags.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const filteredAgency = agencyForms.filter((f) => {
    if (agencyCategoryFilter !== 'All' && f.category !== agencyCategoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hit =
        f.title.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.file_name.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const allPeopleOptions = [
    ...landlords.map((l) => ({ ...l, roleLabel: 'Landlord' })),
    ...tenants.map((t) => ({ ...t, roleLabel: 'Tenant' })),
  ];

  const landlordFormsCount = personalForms.filter((f) => f.target_role === 'landlord').length;
  const tenantFormsCount = personalForms.filter((f) => f.target_role === 'tenant').length;
  const mandatoryAgencyCount = agencyForms.filter((f) => f.is_mandatory === 1).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            {isPrincipal ? 'Agency Forms Database & Personal Vault' : 'Personal Forms Vault & Agency Library'}
          </h2>
          <p className="text-sm text-slate-500">
            Attach private personal forms to specific tenants or landlords (visible only to you), and access official agency-wide forms uploaded by the Principal.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAddPersonal(true)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Lock className="w-3.5 h-3.5 text-emerald-400" /> Add Personal Form
          </button>
          {isPrincipal && (
            <button
              onClick={() => setShowUploadAgency(true)}
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Agency Form
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="My Private Forms"
          value={personalForms.length}
          subtext={`Only visible to ${user?.name || 'you'}`}
          icon={<Lock className="w-5 h-5" />}
          tone="emerald"
          onClick={() => setTab('personal')}
        />
        <StatCard
          label="Landlord / Tenant Forms"
          value={`${landlordFormsCount} / ${tenantFormsCount}`}
          subtext="Personal landlord & tenant forms"
          icon={<Users className="w-5 h-5" />}
          tone="indigo"
          onClick={() => setTab('personal')}
        />
        <StatCard
          label="Agency Forms Library"
          value={agencyForms.length}
          subtext="Official templates for all agents"
          icon={<Building2 className="w-5 h-5" />}
          tone="slate"
          onClick={() => setTab('agency')}
        />
        <StatCard
          label="Mandatory Agency Forms"
          value={mandatoryAgencyCount}
          subtext="PPRA / CPA compliance templates"
          icon={<ShieldCheck className="w-5 h-5" />}
          tone="amber"
          onClick={() => setTab('agency')}
        />
      </div>

      <TabBar
        active={tab}
        onChange={(id) => setTab(id as 'personal' | 'agency')}
        tabs={[
          { id: 'personal', label: 'My Personal Forms (Private)', count: personalForms.length },
          { id: 'agency', label: 'Agency Forms Database', count: agencyForms.length },
        ]}
      />

      {/* TAB 1: AGENT PERSONAL FORMS VAULT (STRICTLY PRIVATE TO CREATOR) */}
      {tab === 'personal' && (
        <div className="space-y-4">
          {/* Privacy Assurance Banner */}
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-semibold">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Private Agent Vault:</strong> Forms added here are linked to your account (<strong>{user?.name}</strong>). Other agents, the agency principal, landlords, and tenants cannot see them.
              </span>
            </div>
            <button
              onClick={() => setShowAddPersonal(true)}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 self-start sm:self-auto shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Form
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your personal forms by title, tenant/landlord, category, or tag..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="flex gap-1.5">
              {(['all', 'landlord', 'tenant'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setRoleFilter(r);
                    setPersonFilter('All');
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border capitalize ${
                    roleFilter === r
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {r === 'all' ? 'All People' : `${r}s`}
                </button>
              ))}
            </div>
            <select
              value={personFilter}
              onChange={(e) => setPersonFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="All">All Landlords &amp; Tenants</option>
              {allPeopleOptions
                .filter((p) => roleFilter === 'all' || p.roleLabel.toLowerCase() === roleFilter)
                .map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} ({p.roleLabel})
                  </option>
                ))}
            </select>
          </div>

          {filteredPersonal.length === 0 ? (
            <EmptyState
              title="No personal forms in your private vault yet"
              description="Attach personal forms, addendums, or checklists to any landlord or tenant — only you will be able to see them."
              action={
                <button
                  onClick={() => setShowAddPersonal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  + Add Your First Personal Form
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredPersonal.map((f) => (
                <div
                  key={f.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            f.target_role === 'landlord'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                          }`}
                        >
                          {f.target_role === 'landlord' ? 'Landlord' : 'Tenant'}: {f.target_user_name}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                          {f.category}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold shrink-0">
                        <Lock className="w-3 h-3" /> Only You
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900">{f.title}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono">{f.file_name}</span> ({f.file_size}) • Added {formatDateSA(f.created_at)}
                    </p>
                    {f.form_content && (
                      <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl p-3 line-clamp-3 whitespace-pre-line">
                        {f.form_content}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] text-slate-400 truncate">
                      {f.target_entity_name || f.target_user_email}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() =>
                          setPreviewForm({
                            title: f.title,
                            subtitle: `Private Form for ${f.target_role === 'landlord' ? 'Landlord' : 'Tenant'}: ${f.target_user_name}`,
                            fileName: f.file_name,
                            content: f.form_content,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button
                        onClick={() => {
                          triggerDownloadFile(f.file_name, f.title, f.form_content);
                          showToast(`Downloaded "${f.title}"`);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                      <button
                        onClick={() => handleDeletePersonalForm(f)}
                        title="Delete personal form"
                        className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AGENCY FORMS DATABASE (PRINCIPAL UPLOADS, WHOLE AGENCY USES) */}
      {tab === 'agency' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-violet-950">
            <div className="flex items-center gap-2 font-semibold">
              <Building2 className="w-4 h-4 text-violet-600 shrink-0" />
              <span>
                <strong>Agency Forms Database:</strong> Official PropPulse SA templates uploaded by the Agency Principal for all managing agents to download and use.
              </span>
            </div>
            {isPrincipal && (
              <button
                onClick={() => setShowUploadAgency(true)}
                className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold inline-flex items-center gap-1 self-start sm:self-auto shrink-0"
              >
                <Upload className="w-3.5 h-3.5" /> Upload New Agency Form
              </button>
            )}
          </div>

          {/* Search & Category Filters */}
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search official agency forms..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AGENCY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setAgencyCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    agencyCategoryFilter === cat
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredAgency.length === 0 ? (
            <EmptyState
              title="No matching agency forms"
              description={isPrincipal ? 'Upload official templates for your agency team.' : 'Try clearing your search or category filter.'}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredAgency.map((f) => (
                <div
                  key={f.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-800 border border-violet-200 text-[11px] font-bold">
                          {f.category}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                          {f.audience}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-mono font-bold">
                          {f.version}
                        </span>
                      </div>
                      {f.is_mandatory === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-extrabold shrink-0">
                          <CheckCircle2 className="w-3 h-3" /> Mandatory
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900">{f.title}</h3>
                    {f.description && <p className="text-xs text-slate-600">{f.description}</p>}
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono">{f.file_name}</span> ({f.file_size}) • {f.download_count} uses
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] text-slate-400">
                      Uploaded by {f.uploaded_by_name}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() =>
                          setPreviewForm({
                            title: `${f.title} (${f.version})`,
                            subtitle: `Official Agency Form • ${f.category} • Uploaded by ${f.uploaded_by_name}`,
                            fileName: f.file_name,
                            content: f.form_content || f.description,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button
                        onClick={() => {
                          setCopyingAgencyForm(f);
                          setCopyCustomTitle('');
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold inline-flex items-center gap-1"
                        title="Save a private copy for a specific tenant or landlord"
                      >
                        <Copy className="w-3.5 h-3.5" /> Use for Client
                      </button>
                      <button
                        onClick={() => handleDownloadAgencyForm(f)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                      {isPrincipal && (
                        <button
                          onClick={() => handleDeleteAgencyForm(f)}
                          title="Delete agency form"
                          className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: ADD AGENT PERSONAL FORM */}
      <Modal
        open={showAddPersonal}
        onClose={() => setShowAddPersonal(false)}
        title="Add Private Personal Form"
        subtitle={`Saved strictly to ${user?.name || 'your'} personal vault — no other agent, principal, landlord, or tenant can view it.`}
      >
        <form onSubmit={handleCreatePersonalForm} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => handlePersonalRoleChange('landlord')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                personalForm.target_role === 'landlord' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Attach to Landlord ({landlords.length})
            </button>
            <button
              type="button"
              onClick={() => handlePersonalRoleChange('tenant')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                personalForm.target_role === 'tenant' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Attach to Tenant ({tenants.length})
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Select {personalForm.target_role === 'landlord' ? 'Landlord' : 'Tenant'} *
              </label>
              <select
                required
                value={personalForm.target_user_id}
                onChange={(e) => setPersonalForm({ ...personalForm, target_user_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {(personalForm.target_role === 'landlord' ? landlords : tenants).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.entity_name ? ` (${p.entity_name})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
              <select
                value={personalForm.category}
                onChange={(e) => setPersonalForm({ ...personalForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {PERSONAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Form Title *</label>
            <input
              required
              value={personalForm.title}
              onChange={(e) => setPersonalForm({ ...personalForm, title: e.target.value })}
              placeholder="e.g. Custom Renewal Addendum or Private Key Handover Sheet"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Attach File (Optional)</label>
              <input
                type="file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPersonalForm((prev) => ({
                      ...prev,
                      file_name: f.name,
                      file_size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                    }));
                  }
                }}
                className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold file:text-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tags (Optional)</label>
              <input
                value={personalForm.tags}
                onChange={(e) => setPersonalForm({ ...personalForm, tags: e.target.value })}
                placeholder="e.g. handover, keys, special-terms"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Form Content / Private Notes</label>
            <textarea
              rows={4}
              value={personalForm.form_content}
              onChange={(e) => setPersonalForm({ ...personalForm, form_content: e.target.value })}
              placeholder="Paste form clauses, checklist details, or private client notes..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddPersonal(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              Save to Private Vault
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: UPLOAD OFFICIAL AGENCY FORM (PRINCIPAL ONLY) */}
      <Modal
        open={showUploadAgency}
        onClose={() => setShowUploadAgency(false)}
        title="Upload Official Agency Form"
        subtitle="Published to the Agency Forms Database for all managing agents across the agency to download and use."
      >
        <form onSubmit={handleUploadAgencyForm} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Form Title *</label>
            <input
              required
              value={agencyForm.title}
              onChange={(e) => setAgencyForm({ ...agencyForm, title: e.target.value })}
              placeholder="e.g. Standard Residential Lease Addendum (Solar & Inverter)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
              <select
                value={agencyForm.category}
                onChange={(e) => setAgencyForm({ ...agencyForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {AGENCY_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Audience</label>
              <select
                value={agencyForm.audience}
                onChange={(e) => setAgencyForm({ ...agencyForm, audience: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                <option>All Agents</option>
                <option>Landlord Facing</option>
                <option>Tenant Facing</option>
                <option>Internal Compliance</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Version</label>
              <input
                value={agencyForm.version}
                onChange={(e) => setAgencyForm({ ...agencyForm, version: e.target.value })}
                placeholder="v1.0"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Upload Form File (PDF / DOCX)</label>
            <input
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setAgencyForm((prev) => ({
                    ...prev,
                    file_name: f.name,
                    file_size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                  }));
                }
              }}
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-violet-50 file:font-bold file:text-violet-700"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Short Description</label>
            <input
              value={agencyForm.description}
              onChange={(e) => setAgencyForm({ ...agencyForm, description: e.target.value })}
              placeholder="When should agents use this form?"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Form Clauses / Preview Text</label>
            <textarea
              rows={4}
              value={agencyForm.form_content}
              onChange={(e) => setAgencyForm({ ...agencyForm, form_content: e.target.value })}
              placeholder="Paste the official form clauses or instructions for agents..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={agencyForm.is_mandatory}
              onChange={(e) => setAgencyForm({ ...agencyForm, is_mandatory: e.target.checked })}
            />
            Mark as Mandatory Agency Compliance Form
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowUploadAgency(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold">
              Publish to Agency Database
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: COPY AGENCY FORM INTO AGENT PERSONAL VAULT */}
      <Modal
        open={Boolean(copyingAgencyForm)}
        onClose={() => setCopyingAgencyForm(null)}
        title="Use Agency Form for a Specific Client"
        subtitle={copyingAgencyForm ? `Creates a private copy of "${copyingAgencyForm.title}" in your Personal Forms Vault.` : ''}
      >
        {copyingAgencyForm && (
          <form onSubmit={handleCopyAgencyToPersonal} className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => handleCopyRoleChange('tenant')}
                className={`py-2 rounded-lg text-xs font-bold ${copyTargetRole === 'tenant' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
              >
                Tenant ({tenants.length})
              </button>
              <button
                type="button"
                onClick={() => handleCopyRoleChange('landlord')}
                className={`py-2 rounded-lg text-xs font-bold ${copyTargetRole === 'landlord' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
              >
                Landlord ({landlords.length})
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Attach to {copyTargetRole === 'tenant' ? 'Tenant' : 'Landlord'} *
              </label>
              <select
                required
                value={copyTargetUserId}
                onChange={(e) => setCopyTargetUserId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {(copyTargetRole === 'tenant' ? tenants : landlords).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Custom Title (Optional)</label>
              <input
                value={copyCustomTitle}
                onChange={(e) => setCopyCustomTitle(e.target.value)}
                placeholder={`${copyingAgencyForm.title} — Client Copy`}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCopyingAgencyForm(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
                Save to My Personal Forms
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* PRINTABLE / PREVIEW MODAL */}
      <PrintableModal
        open={Boolean(previewForm)}
        onClose={() => setPreviewForm(null)}
        title={previewForm?.title || 'Form Preview'}
        docRef={previewForm?.fileName || ''}
      >
        {previewForm && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 font-semibold">{previewForm.subtitle}</p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 whitespace-pre-line leading-relaxed text-slate-800">
              {previewForm.content || 'No preview text provided for this form.'}
            </div>
          </div>
        )}
      </PrintableModal>
    </div>
  );
}
