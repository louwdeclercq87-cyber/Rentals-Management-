import { useEffect, useState, useCallback } from 'react';
import { MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Property, Application } from '../../types.ts';

export function LandlordProperties() {
  const { showToast, refreshBadges } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);

  const loadData = useCallback(async () => {
    const [pRes, aRes] = await Promise.all([
      apiFetch<{ properties: Property[] }>('/api/properties'),
      apiFetch<{ applications: Application[] }>('/api/applications'),
    ]);
    setProperties(pRes.properties);
    setApplications(aRes.applications);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function decideApplicant(appId: number, approve: boolean) {
    await apiFetch(`/api/applications/${appId}`, {
      method: 'PUT',
      body: JSON.stringify({
        stage: approve ? 'Approved' : 'Declined',
        landlord_recommendation: approve ? 'Approved by owner.' : 'Declined by owner.',
      }),
    });
    showToast(approve ? 'Applicant approved for onboarding.' : 'Applicant declined.');
    await loadData();
    await refreshBadges();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">My Properties, Units & Compliance</h2>
        <p className="text-sm text-slate-500">
          Live tenancy schedules, statutory COC status, and shortlisted tenant applications awaiting your review.
        </p>
      </div>

      {applications.filter((a) => a.stage === 'Landlord Review').length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-extrabold text-amber-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-amber-600" /> Applicants Ready for Owner Review
          </h3>
          {applications
            .filter((a) => a.stage === 'Landlord Review')
            .map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{a.applicant_name} — {a.unit_number}, {a.property_name}</p>
                  <p className="text-slate-600 mt-0.5">
                    TPN Score: <strong>{a.credit_score}</strong> • Net Income: <strong>{formatZAR(a.net_monthly_income)}/mo</strong> • {a.employer_name}
                  </p>
                  <p className="text-slate-500 mt-0.5 italic">{a.agent_notes}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => decideApplicant(a.id, true)} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold">Approve</button>
                  <button onClick={() => decideApplicant(a.id, false)} className="px-3.5 py-2 rounded-xl bg-rose-100 text-rose-800 font-bold">Decline</button>
                </div>
              </div>
            ))}
        </div>
      )}

      <div className="space-y-5">
        {properties.map((prop) => (
          <div key={prop.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-extrabold text-slate-900">{prop.name}</h3>
                  <StatusBadge value={prop.category} />
                </div>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {prop.street_address}, {prop.suburb}, {prop.city} • Municipal Ref: {prop.municipal_account_ref}
                </p>
              </div>
              <div className="text-xs text-slate-600 sm:text-right">
                <p>Management Fee: <strong>{prop.commission_pct}% excl. VAT</strong></p>
                <p>Est. Monthly Levy: <strong>{formatZAR(prop.monthly_levy_estimate)}</strong></p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {prop.units.map((u) => (
                <div key={u.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{u.unit_number} ({u.unit_type} • {u.size_sqm} m²)</p>
                    <p className="text-slate-500">
                      {u.tenant_name ? `Tenant: ${u.tenant_name} • Lease ${u.lease_code} ends ${formatDateSA(u.lease_end_date)}` : 'Currently vacant / under application'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-slate-900 tabular-nums">{formatZAR(u.lease_rent || u.market_rent)}/mo</span>
                    <StatusBadge value={u.status} />
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100">
              <p className="text-[11px] font-bold uppercase text-slate-500 mb-2 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Statutory Compliance Certificates
              </p>
              <div className="flex flex-wrap gap-2">
                {prop.compliance.map((c) => (
                  <div key={c.id} className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs flex items-center gap-2">
                    <span className="font-semibold text-slate-800">{c.cert_type}</span>
                    <span className="text-slate-400">({formatDateSA(c.expiry_date)})</span>
                    <StatusBadge value={c.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
