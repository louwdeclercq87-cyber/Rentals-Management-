import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, ClipboardCheck, Landmark, Printer, Sparkles } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge, SlideOverDrawer } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Lease, Inspection } from '../../types.ts';

export function TenantLeaseInspect() {
  const { showToast, refreshBadges } = useAuth();
  const [leases, setLeases] = useState<Lease[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [signingInsp, setSigningInsp] = useState<Inspection | null>(null);
  const [roomNotes, setRoomNotes] = useState<Record<number, string>>({});
  const [overallComment, setOverallComment] = useState('');
  const [printInsp, setPrintInsp] = useState<Inspection | null>(null);

  const loadData = useCallback(async () => {
    const [lRes, iRes] = await Promise.all([
      apiFetch<{ leases: Lease[] }>('/api/leases'),
      apiFetch<{ inspections: Inspection[] }>('/api/inspections'),
    ]);
    setLeases(lRes.leases);
    setInspections(iRes.inspections);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeLease = leases[0] || null;

  async function respondRenewal(accept: boolean) {
    if (!activeLease) return;
    await apiFetch(`/api/leases/${activeLease.id}/respond-renewal`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    });
    showToast(accept ? 'Renewal accepted! Lease extended.' : 'Notice to vacate logged.');
    await loadData();
    await refreshBadges();
  }

  function openCoSign(insp: Inspection) {
    setSigningInsp(insp);
    const notes: Record<number, string> = {};
    for (const item of insp.items) notes[item.id] = item.tenant_notes || '';
    setRoomNotes(notes);
    setOverallComment(insp.tenant_overall_comment || '');
  }

  async function submitCoSign() {
    if (!signingInsp) return;
    await apiFetch(`/api/inspections/${signingInsp.id}/tenant-sign`, {
      method: 'POST',
      body: JSON.stringify({
        tenant_overall_comment: overallComment || 'Inspected and co-signed via Tenant Portal.',
        item_comments: Object.entries(roomNotes).map(([id, tenant_notes]) => ({ id: Number(id), tenant_notes })),
      }),
    });
    showToast('Inspection co-signed and locked!');
    setSigningInsp(null);
    await loadData();
    await refreshBadges();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">My Lease, Trust Deposit & Inspections</h2>
        <p className="text-sm text-slate-500">
          Review your lease terms, respond to renewal offers, track your interest-bearing deposit, and co-sign joint property inspections.
        </p>
      </div>

      {activeLease && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{activeLease.lease_code}</span>
                <StatusBadge value={activeLease.status} />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 mt-1">{activeLease.unit_number}, {activeLease.property_name}</h3>
              <p className="text-xs text-slate-500">{activeLease.lease_type} • Landlord: {activeLease.landlord_entity || activeLease.landlord_name}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-500">Current Monthly Rent</p>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{formatZAR(activeLease.monthly_rent)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="font-bold uppercase text-slate-500">Lease Period</p>
              <p className="text-sm font-bold text-slate-900 mt-1">{formatDateSA(activeLease.start_date)} → {formatDateSA(activeLease.end_date)}</p>
              <p className="text-slate-500 mt-0.5">Annual Escalation: {activeLease.escalation_pct}%</p>
            </div>
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200">
              <p className="font-bold uppercase text-indigo-700 flex items-center gap-1"><Landmark className="w-3.5 h-3.5" /> Security Deposit in Trust</p>
              <p className="text-sm font-extrabold text-indigo-950 mt-1 tabular-nums">
                {formatZAR(activeLease.deposit_principal + activeLease.deposit_interest_accrued)}
              </p>
              <p className="text-indigo-800 mt-0.5">
                {formatZAR(activeLease.deposit_principal)} + {formatZAR(activeLease.deposit_interest_accrued)} interest ({activeLease.deposit_interest_rate}%)
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="font-bold uppercase text-slate-500">Special Conditions</p>
              <p className="text-slate-700 mt-1 leading-relaxed">{activeLease.special_conditions || 'Standard lease terms apply.'}</p>
            </div>
          </div>

          {activeLease.status === 'Renewal Offered' && activeLease.renewal_proposed_rent && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-emerald-950">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  <strong>Renewal Offer:</strong> {formatZAR(activeLease.renewal_proposed_rent)}/mo until {formatDateSA(activeLease.renewal_proposed_end_date)}.
                </span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => respondRenewal(true)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Accept Renewal</button>
                <button onClick={() => respondRenewal(false)} className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold">Decline / Notice</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inspections List */}
      <div className="space-y-3">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-indigo-600" /> Property Condition Inspections ({inspections.length})
        </h3>
        {inspections.map((insp) => (
          <div key={insp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">{insp.inspection_type}</span>
                <StatusBadge value={insp.status} />
              </div>
              <p className="text-sm font-bold text-slate-900 mt-1">{insp.unit_number}, {insp.property_name} • {formatDateSA(insp.scheduled_date)}</p>
              <p className="text-xs text-slate-600 mt-0.5">{insp.overall_summary}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              {insp.status === 'Awaiting Tenant Sign-Off' && insp.tenant_signed === 0 && (
                <button
                  onClick={() => openCoSign(insp)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Review & Co-Sign
                </button>
              )}
              <button
                onClick={() => setPrintInsp(insp)}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" /> View Report
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Co-Sign Drawer */}
      <SlideOverDrawer
        open={Boolean(signingInsp)}
        onClose={() => setSigningInsp(null)}
        title={`Co-Sign ${signingInsp?.inspection_type || ''} Inspection`}
        subtitle="Add optional remarks for any room before digitally co-signing."
      >
        {signingInsp && (
          <div className="space-y-4 text-xs">
            {signingInsp.items.map((it) => (
              <div key={it.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">{it.room_area}</span>
                  <StatusBadge value={it.condition} />
                </div>
                <p className="text-slate-600"><strong>Agent Notes:</strong> {it.agent_notes || 'No defects noted.'}</p>
                <input
                  value={roomNotes[it.id] || ''}
                  onChange={(e) => setRoomNotes({ ...roomNotes, [it.id]: e.target.value })}
                  placeholder="Add your tenant remarks for this room (optional)..."
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>
            ))}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Overall Tenant Sign-Off Comment</label>
              <textarea
                rows={2}
                value={overallComment}
                onChange={(e) => setOverallComment(e.target.value)}
                placeholder="e.g. Agreed with inspector findings."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setSigningInsp(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold">Cancel</button>
              <button onClick={submitCoSign} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                Acknowledge & Co-Sign Inspection
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <PrintableModal open={Boolean(printInsp)} onClose={() => setPrintInsp(null)} title={`${printInsp?.inspection_type || ''} Inspection Report`} docRef={printInsp ? `INSP-${printInsp.id}` : ''}>
        {printInsp && (
          <table className="w-full text-xs border border-slate-200">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="p-2.5 text-left">Room</th>
                <th className="p-2.5 text-left">Condition</th>
                <th className="p-2.5 text-left">Agent Notes</th>
                <th className="p-2.5 text-left">Tenant Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {printInsp.items.map((it) => (
                <tr key={it.id}>
                  <td className="p-2.5 font-bold">{it.room_area}</td>
                  <td className="p-2.5">{it.condition}</td>
                  <td className="p-2.5">{it.agent_notes || '—'}</td>
                  <td className="p-2.5">{it.tenant_notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintableModal>
    </div>
  );
}
