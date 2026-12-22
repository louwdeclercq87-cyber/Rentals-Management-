import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, ShieldCheck, Building, Phone, Mail, Search } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge, TabBar, Modal } from '../../components/ui.tsx';
import { LandlordVerificationQueue } from '../../components/LandlordVerificationQueue.tsx';
import { TenantVerificationQueue } from '../../components/TenantVerificationQueue.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { User } from '../../types.ts';

interface LandlordRow extends User {
  property_count: number;
  unit_count: number;
  active_rent_roll: number;
}

interface TenantRow extends User {
  current_unit: string | null;
  current_rent: number | null;
  lease_end_date: string | null;
  account_balance: number;
}

export function PeopleDirectoryView() {
  const { showToast } = useAuth();
  const [tab, setTab] = useState('landlords');
  const [landlords, setLandlords] = useState<LandlordRow[]>([]);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    role: 'landlord',
    name: '',
    email: '',
    phone: '',
    id_or_reg_number: '',
    entity_name: '',
    tax_reference: '',
    bank_name: 'FNB',
    bank_account_masked: '**** 0000',
    commission_pct: '8.5',
    maintenance_auto_approve_limit: '2500',
    employer_or_business: '',
    monthly_net_income: '60000',
  });

  const loadData = useCallback(async () => {
    const res = await apiFetch<{ landlords: LandlordRow[]; tenants: TenantRow[] }>('/api/communications/people');
    setLandlords(res.landlords);
    setTenants(res.tenants);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/communications/people', { method: 'POST', body: JSON.stringify(form) });
      showToast(`Added ${form.role} "${form.name}" (portal password: demo123)`);
      setShowAdd(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create contact', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Landlords & Tenants Directory</h2>
          <p className="text-sm text-slate-500">
            Central FICA records, SARS tax references, EFT payout mandates, and tenant affordability/balance profiles.
          </p>
        </div>
        <button
          onClick={() => {
            setForm((prev) => ({ ...prev, role: tab === 'landlords' ? 'landlord' : 'tenant' }));
            setShowAdd(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <UserPlus className="w-4 h-4" /> Add {tab === 'landlords' ? 'Landlord' : 'Tenant'}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <TabBar
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'landlords', label: 'Landlords & Trusts', count: landlords.length },
            { id: 'tenants', label: 'Tenants', count: tenants.length },
          ]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${tab}...`}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {tab === 'landlords' ? (
        <div className="space-y-5">
          <LandlordVerificationQueue />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {landlords
            .filter((l) =>
              !searchQuery.trim() ||
              `${l.name} ${l.entity_name} ${l.email} ${l.bank_name}`.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((l) => (
            <div key={l.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 font-extrabold flex items-center justify-center">
                    {l.avatar_initials}
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">{l.name}</h3>
                    <p className="text-xs font-semibold text-amber-700">{l.entity_name || 'Private Owner'}</p>
                  </div>
                </div>
                <StatusBadge value={l.fica_status} />
              </div>

              <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-xs">
                <div>
                  <p className="text-slate-500">Portfolio</p>
                  <p className="font-bold text-slate-900">{l.property_count} props / {l.unit_count} units</p>
                </div>
                <div>
                  <p className="text-slate-500">Active Rent Roll</p>
                  <p className="font-bold text-emerald-700 tabular-nums">{formatZAR(l.active_rent_roll)}/mo</p>
                </div>
                <div>
                  <p className="text-slate-500">Mandate & Limit</p>
                  <p className="font-bold text-slate-900">{l.commission_pct}% • {formatZAR(l.maintenance_auto_approve_limit)}</p>
                </div>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> {l.email} • <Phone className="w-3.5 h-3.5 text-slate-400" /> {l.phone}</p>
                <p><strong>Trust/Reg #:</strong> {l.id_or_reg_number} • <strong>SARS Tax Ref:</strong> {l.tax_reference}</p>
                <p><strong>Payout Account:</strong> {l.bank_name} ({l.bank_account_masked})</p>
              </div>
            </div>
          ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <TenantVerificationQueue />
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3.5 px-5">Tenant & FICA</th>
                <th className="py-3.5 px-4">Unit & Lease End</th>
                <th className="py-3.5 px-4">Employer & Income</th>
                <th className="py-3.5 px-4">Emergency Contact</th>
                <th className="py-3.5 px-5 text-right">Account Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenants
                .filter((t) =>
                  !searchQuery.trim() ||
                  `${t.name} ${t.email} ${t.current_unit || ''} ${t.employer_or_business}`.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-5">
                    <p className="font-bold text-slate-900">{t.name}</p>
                    <p className="text-slate-500">{t.email} • {t.phone}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 mt-0.5">
                      <ShieldCheck className="w-3 h-3" /> ID/Reg: {t.id_or_reg_number}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-800 flex items-center gap-1">
                      <Building className="w-3.5 h-3.5 text-slate-400" /> {t.current_unit || 'No active lease'}
                    </p>
                    {t.lease_end_date && <p className="text-slate-500">Ends {formatDateSA(t.lease_end_date)}</p>}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-slate-800">{t.employer_or_business || '—'}</p>
                    <p className="text-slate-500">Net: {formatZAR(t.monthly_net_income)}/mo</p>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">
                    <p>{t.emergency_contact_name || '—'}</p>
                    <p className="text-slate-400">{t.emergency_contact_phone}</p>
                  </td>
                  <td className="py-3.5 px-5 text-right tabular-nums">
                    <span className={`font-extrabold ${t.account_balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {formatZAR(t.account_balance)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={`Add New ${form.role === 'landlord' ? 'Landlord' : 'Tenant'}`}>
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option value="landlord">Landlord</option>
                <option value="tenant">Tenant</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          {form.role === 'landlord' ? (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Entity / Trust Name</label>
                <input value={form.entity_name} onChange={(e) => setForm({ ...form, entity_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Commission %</label>
                <input type="number" step="0.5" value={form.commission_pct} onChange={(e) => setForm({ ...form, commission_pct: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Auto-Approve (R)</label>
                <input type="number" value={form.maintenance_auto_approve_limit} onChange={(e) => setForm({ ...form, maintenance_auto_approve_limit: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Employer / Business</label>
                <input value={form.employer_or_business} onChange={(e) => setForm({ ...form, employer_or_business: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Net Monthly Income (R)</label>
                <input type="number" value={form.monthly_net_income} onChange={(e) => setForm({ ...form, monthly_net_income: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Create Profile</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
