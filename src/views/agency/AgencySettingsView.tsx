import React, { useEffect, useState, useCallback } from 'react';
import { Save, ShieldCheck, Building2, Landmark } from 'lucide-react';
import { apiFetch } from '../../api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AgencyOverviewData, AgencySettings } from '../../types.ts';

export function AgencySettingsView() {
  const { showToast } = useAuth();
  const [form, setForm] = useState<AgencySettings | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const res = await apiFetch<AgencyOverviewData>('/api/agency/overview');
    setForm(res.settings);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      await apiFetch('/api/agency/settings', { method: 'PUT', body: JSON.stringify(form) });
      showToast('Agency profile, PPRA & trust settings saved.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (!form) return <div className="p-8 text-sm text-slate-500">Loading agency configuration...</div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Agency Settings, PPRA Registration & Mandate Defaults</h2>
        <p className="text-sm text-slate-500">
          Configure official agency details, PPRA Fidelity Fund Certificate numbers, trust banking, and standard landlord mandate parameters.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-violet-600" /> Agency Identity & PPRA Registration
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Registered Legal Entity Name</label>
              <input value={form.agency_name} onChange={(e) => setForm({ ...form, agency_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Trading Name</label>
              <input value={form.trading_as} onChange={(e) => setForm({ ...form, trading_as: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">PPRA Fidelity Fund Cert (FFC) #</label>
              <input value={form.ppra_ffc_number} onChange={(e) => setForm({ ...form, ppra_ffc_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">PPRA FFC Expiry Date</label>
              <input type="date" value={form.ppra_ffc_expiry} onChange={(e) => setForm({ ...form, ppra_ffc_expiry: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">SARS VAT Registration #</label>
              <input value={form.vat_number} onChange={(e) => setForm({ ...form, vat_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Operating Regions / HQ</label>
              <input value={form.headquarters} onChange={(e) => setForm({ ...form, headquarters: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-600" /> Trust Account & Default Mandate Rules
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Trust Bank Institution</label>
              <input value={form.trust_bank_name} onChange={(e) => setForm({ ...form, trust_bank_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Section 54 Trust Account Reference</label>
              <input value={form.trust_account_number} onChange={(e) => setForm({ ...form, trust_account_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Default Commission % (Excl. VAT)</label>
              <input type="number" step="0.5" value={form.default_commission_pct} onChange={(e) => setForm({ ...form, default_commission_pct: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Default Annual Escalation %</label>
              <input type="number" step="0.5" value={form.default_escalation_pct} onChange={(e) => setForm({ ...form, default_escalation_pct: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Default Maintenance Auto-Approve (R)</label>
              <input type="number" value={form.default_auto_approve_limit} onChange={(e) => setForm({ ...form, default_auto_approve_limit: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Persisted directly to SQLite (`agency_settings`)
          </span>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-60"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Agency Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
