import React, { useEffect, useState, useCallback } from 'react';
import {
  Lock, Building2, Search, FileText, Download, Trash2, Upload, Copy, Eye,
  ShieldCheck, Users, CheckCircle2, HardDrive, ExternalLink, RefreshCw, Link2, Unlink,
} from 'lucide-react';
import { apiFetch, formatDateSA } from '../../api.ts';
import { StatCard, TabBar, Modal, EmptyState } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AgentPersonalForm, AgencyForm, GoogleDriveConnection } from '../../types.ts';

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
  const [personalDrive, setPersonalDrive] = useState<GoogleDriveConnection | null>(null);
  const [agencyDrive, setAgencyDrive] = useState<GoogleDriveConnection | null>(null);

  // Google Drive Modals
  const [driveModalScope, setDriveModalScope] = useState<'personal' | 'agency' | null>(null);
  const [driveForm, setDriveForm] = useState({
    account_email: '',
    folder_name: '',
    folder_url: '',
    oauth_client_id: '',
    auto_sync: true,
  });
  const [linkingForm, setLinkingForm] = useState<{
    scope: 'personal' | 'agency';
    id: number;
    title: string;
    currentUrl: string;
  } | null>(null);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [syncingScope, setSyncingScope] = useState<'personal' | 'agency' | null>(null);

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
    google_drive_url: '',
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
    google_drive_url: '',
  });

  // Copy Agency Form -> Personal Vault state
  const [copyTargetRole, setCopyTargetRole] = useState<'landlord' | 'tenant'>('tenant');
  const [copyTargetUserId, setCopyTargetUserId] = useState('');
  const [copyCustomTitle, setCopyCustomTitle] = useState('');

  const loadData = useCallback(async () => {
    const [pRes, aRes, dRes] = await Promise.all([
      apiFetch<{ forms: AgentPersonalForm[]; landlords: PersonOption[]; tenants: PersonOption[] }>('/api/forms/personal'),
      apiFetch<{ forms: AgencyForm[] }>('/api/forms/agency'),
      apiFetch<{ personalConnection: GoogleDriveConnection | null; agencyConnection: GoogleDriveConnection | null }>('/api/forms/drive-connections'),
    ]);
    setPersonalForms(pRes.forms || []);
    setLandlords(pRes.landlords || []);
    setTenants(pRes.tenants || []);
    setAgencyForms(aRes.forms || []);
    setPersonalDrive(dRes.personalConnection || null);
    setAgencyDrive(dRes.agencyConnection || null);

    if (!personalForm.target_user_id && pRes.landlords.length > 0) {
      setPersonalForm((prev) => ({ ...prev, target_user_id: String(pRes.landlords[0].id) }));
    }
    if (!copyTargetUserId && pRes.tenants.length > 0) {
      setCopyTargetUserId(String(pRes.tenants[0].id));
    }
  }, [personalForm.target_user_id, copyTargetUserId]);

  function openDriveModal(scope: 'personal' | 'agency') {
    const existing = scope === 'personal' ? personalDrive : agencyDrive;
    setDriveModalScope(scope);
    setDriveForm({
      account_email: existing?.account_email || user?.email || '',
      folder_name:
        existing?.folder_name ||
        (scope === 'personal'
          ? `${user?.name || 'Agent'} — Private Client Forms`
          : 'PropPulse SA — Official Agency Forms'),
      folder_url: existing?.folder_url || '',
      oauth_client_id: existing?.oauth_client_id || '',
      auto_sync: existing ? existing.auto_sync === 1 : true,
    });
  }

  async function handleSaveDriveConnection(e: React.FormEvent) {
    e.preventDefault();
    if (!driveModalScope) return;
    try {
      await apiFetch(`/api/forms/drive-connections/${driveModalScope}`, {
        method: 'PUT',
        body: JSON.stringify(driveForm),
      });
      showToast(
        driveModalScope === 'personal'
          ? 'Your private Google Drive is now connected!'
          : 'Agency Shared Google Drive is now connected for all agents!'
      );
      setDriveModalScope(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to connect Google Drive', 'error');
    }
  }

  async function handleDisconnectDrive(scope: 'personal' | 'agency') {
    if (!confirm(`Disconnect ${scope === 'personal' ? 'your personal' : 'the agency'} Google Drive? Existing forms remain safely stored in PropPulse SA.`)) return;
    try {
      await apiFetch(`/api/forms/drive-connections/${scope}`, { method: 'DELETE' });
      showToast('Google Drive disconnected.');
      setDriveModalScope(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to disconnect', 'error');
    }
  }

  async function handleSyncAllDrive(scope: 'personal' | 'agency') {
    setSyncingScope(scope);
    try {
      const res = await apiFetch<{ syncedCount: number }>(`/api/forms/drive-connections/${scope}/sync-all`, {
        method: 'POST',
      });
      showToast(
        res.syncedCount > 0
          ? `Synced ${res.syncedCount} form(s) to ${scope === 'personal' ? 'your Personal' : 'the Agency'} Google Drive!`
          : `All ${scope === 'personal' ? 'personal' : 'agency'} forms are already synced to Google Drive.`
      );
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed', 'error');
    } finally {
      setSyncingScope(null);
    }
  }

  async function handleSaveFormDriveLink(e: React.FormEvent) {
    e.preventDefault();
    if (!linkingForm) return;
    try {
      await apiFetch(`/api/forms/${linkingForm.scope}/${linkingForm.id}/drive-link`, {
        method: 'PUT',
        body: JSON.stringify({ google_drive_url: linkUrlInput }),
      });
      showToast(`Linked "${linkingForm.title}" to Google Drive!`);
      setLinkingForm(null);
      setLinkUrlInput('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to link form to Google Drive', 'error');
    }
  }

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
          google_drive_url: personalForm.google_drive_url,
        }),
      });
      showToast(`Private form "${personalForm.title}" saved to your personal vault.`);
      setShowAddPersonal(false);
      setPersonalForm((prev) => ({ ...prev, title: '', file_name: '', form_content: '', tags: '', google_drive_url: '' }));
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
        google_drive_url: '',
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
          {/* Privacy Assurance + Personal Google Drive Banner */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Private Agent Vault:</strong> Linked strictly to <strong>{user?.name}</strong> — other agents, the principal, landlords, and tenants cannot see these forms.
                </span>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${personalDrive ? 'bg-blue-50/80 border-blue-200 text-blue-950' : 'bg-white border-slate-200 text-slate-700'}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <HardDrive className={`w-4 h-4 shrink-0 ${personalDrive ? 'text-blue-600' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <p className="font-extrabold flex items-center gap-1.5">
                    {personalDrive ? 'Personal Google Drive Connected' : 'Connect Your Personal Google Drive'}
                    {personalDrive && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                  </p>
                  <p className="text-[11px] opacity-80 truncate">
                    {personalDrive
                      ? `${personalDrive.folder_name} (${personalDrive.account_email})`
                      : 'Sync your private client forms to your own Google Drive folder.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {personalDrive ? (
                  <>
                    <a
                      href={personalDrive.folder_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-100 border border-blue-200 text-blue-900 font-bold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Drive
                    </a>
                    <button
                      onClick={() => handleSyncAllDrive('personal')}
                      disabled={syncingScope === 'personal'}
                      className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingScope === 'personal' ? 'animate-spin' : ''}`} /> Sync All
                    </button>
                    <button
                      onClick={() => openDriveModal('personal')}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold"
                    >
                      Settings
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => openDriveModal('personal')}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <HardDrive className="w-3.5 h-3.5" /> Connect Google Drive
                  </button>
                )}
              </div>
            </div>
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
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {f.google_drive_url ? (
                        <a
                          href={f.google_drive_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-bold inline-flex items-center gap-1"
                          title="Open in Google Drive"
                        >
                          <HardDrive className="w-3.5 h-3.5" /> Drive
                        </a>
                      ) : (
                        <button
                          onClick={() => {
                            setLinkingForm({ scope: 'personal', id: f.id, title: f.title, currentUrl: '' });
                            setLinkUrlInput(personalDrive?.folder_url || '');
                          }}
                          className="px-2.5 py-1.5 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 font-bold inline-flex items-center gap-1"
                          title="Link or sync to Google Drive"
                        >
                          <Link2 className="w-3.5 h-3.5" /> Link Drive
                        </button>
                      )}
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
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-between gap-2 text-xs text-violet-950">
              <div className="flex items-center gap-2 font-semibold">
                <Building2 className="w-4 h-4 text-violet-600 shrink-0" />
                <span>
                  <strong>Agency Forms Database:</strong> Official PropPulse SA templates uploaded by the Agency Principal for all managing agents to download and use.
                </span>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${agencyDrive ? 'bg-blue-50/80 border-blue-200 text-blue-950' : 'bg-white border-slate-200 text-slate-700'}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <HardDrive className={`w-4 h-4 shrink-0 ${agencyDrive ? 'text-blue-600' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <p className="font-extrabold flex items-center gap-1.5">
                    {agencyDrive ? 'Agency Google Drive Connected' : 'Agency Shared Google Drive'}
                    {agencyDrive && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                  </p>
                  <p className="text-[11px] opacity-80 truncate">
                    {agencyDrive
                      ? `${agencyDrive.folder_name} (${agencyDrive.account_email})`
                      : isPrincipal
                      ? 'Connect a shared Google Drive folder for official agency forms.'
                      : 'Ask your Agency Principal to connect the shared Agency Google Drive.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {agencyDrive && (
                  <a
                    href={agencyDrive.folder_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-100 border border-blue-200 text-blue-900 font-bold inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Agency Drive
                  </a>
                )}
                {isPrincipal && agencyDrive && (
                  <>
                    <button
                      onClick={() => handleSyncAllDrive('agency')}
                      disabled={syncingScope === 'agency'}
                      className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingScope === 'agency' ? 'animate-spin' : ''}`} /> Sync All
                    </button>
                    <button
                      onClick={() => openDriveModal('agency')}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold"
                    >
                      Settings
                    </button>
                  </>
                )}
                {isPrincipal && !agencyDrive && (
                  <button
                    onClick={() => openDriveModal('agency')}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <HardDrive className="w-3.5 h-3.5" /> Connect Agency Drive
                  </button>
                )}
              </div>
            </div>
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
                      {f.google_drive_url ? (
                        <a
                          href={f.google_drive_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-bold inline-flex items-center gap-1"
                          title="Open official form in Google Drive"
                        >
                          <HardDrive className="w-3.5 h-3.5" /> Drive
                        </a>
                      ) : isPrincipal ? (
                        <button
                          onClick={() => {
                            setLinkingForm({ scope: 'agency', id: f.id, title: f.title, currentUrl: '' });
                            setLinkUrlInput(agencyDrive?.folder_url || '');
                          }}
                          className="px-2.5 py-1.5 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 font-bold inline-flex items-center gap-1"
                        >
                          <Link2 className="w-3.5 h-3.5" /> Link Drive
                        </button>
                      ) : null}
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
            <label className="block text-xs font-bold text-slate-600 mb-1">Google Drive / Google Docs Link (Optional)</label>
            <input
              value={personalForm.google_drive_url}
              onChange={(e) => setPersonalForm({ ...personalForm, google_drive_url: e.target.value })}
              placeholder={personalDrive ? `Auto-links to ${personalDrive.folder_name} if left blank` : 'https://drive.google.com/file/d/...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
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
            <label className="block text-xs font-bold text-slate-600 mb-1">Google Drive / Google Docs File URL (Optional)</label>
            <input
              value={agencyForm.google_drive_url}
              onChange={(e) => setAgencyForm({ ...agencyForm, google_drive_url: e.target.value })}
              placeholder={agencyDrive ? `Auto-links to ${agencyDrive.folder_name} if left blank` : 'https://drive.google.com/file/d/...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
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

      {/* MODAL 4: CONNECT / CONFIGURE GOOGLE DRIVE */}
      <Modal
        open={Boolean(driveModalScope)}
        onClose={() => setDriveModalScope(null)}
        title={
          driveModalScope === 'personal'
            ? 'Connect Your Personal Google Drive'
            : 'Connect Agency Shared Google Drive'
        }
        subtitle={
          driveModalScope === 'personal'
            ? `Private to ${user?.name || 'you'} — only you can access this Google Drive link and your personal forms.`
            : 'Shared across PropPulse SA — all agents will be able to open official agency forms directly in Google Drive.'
        }
      >
        {driveModalScope && (
          <form onSubmit={handleSaveDriveConnection} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Google Drive Account Email *</label>
              <input
                required
                type="email"
                value={driveForm.account_email}
                onChange={(e) => setDriveForm({ ...driveForm, account_email: e.target.value })}
                placeholder="e.g. annelize@gmail.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Drive Folder Name *</label>
              <input
                required
                value={driveForm.folder_name}
                onChange={(e) => setDriveForm({ ...driveForm, folder_name: e.target.value })}
                placeholder="e.g. PropPulse SA — Official Agency Forms"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Google Drive Folder URL or Folder ID *</label>
              <input
                required
                value={driveForm.folder_url}
                onChange={(e) => setDriveForm({ ...driveForm, folder_url: e.target.value })}
                placeholder="https://drive.google.com/drive/folders/1AbC..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Open your folder in Google Drive, copy the browser URL, and paste it here.
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Google Cloud OAuth Client ID (Optional)</label>
              <input
                value={driveForm.oauth_client_id}
                onChange={(e) => setDriveForm({ ...driveForm, oauth_client_id: e.target.value })}
                placeholder="xxxxxx.apps.googleusercontent.com (optional)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={driveForm.auto_sync}
                onChange={(e) => setDriveForm({ ...driveForm, auto_sync: e.target.checked })}
              />
              Automatically link newly uploaded forms to this Google Drive folder
            </label>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {(driveModalScope === 'personal' ? personalDrive : agencyDrive) ? (
                <button
                  type="button"
                  onClick={() => handleDisconnectDrive(driveModalScope)}
                  className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Unlink className="w-3.5 h-3.5" /> Disconnect
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setDriveModalScope(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5" /> Save Google Drive Link
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL 5: LINK INDIVIDUAL FORM TO GOOGLE DRIVE URL */}
      <Modal
        open={Boolean(linkingForm)}
        onClose={() => setLinkingForm(null)}
        title="Link Form to Google Drive"
        subtitle={linkingForm ? linkingForm.title : ''}
      >
        {linkingForm && (
          <form onSubmit={handleSaveFormDriveLink} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Google Drive / Google Docs File or Folder URL *</label>
              <input
                required
                value={linkUrlInput}
                onChange={(e) => setLinkUrlInput(e.target.value)}
                placeholder="https://drive.google.com/file/d/... or https://docs.google.com/document/d/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setLinkingForm(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                Save Drive Link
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
