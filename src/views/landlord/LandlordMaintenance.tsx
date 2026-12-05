import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, XCircle, Wrench } from 'lucide-react';
import { apiFetch, formatZAR } from '../../api.ts';
import { StatusBadge } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { MaintenanceTicket } from '../../types.ts';

export function LandlordMaintenance() {
  const { showToast, refreshBadges } = useAuth();
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [notesById, setNotesById] = useState<Record<number, string>>({});

  const loadData = useCallback(async () => {
    const res = await apiFetch<{ tickets: MaintenanceTicket[] }>('/api/maintenance');
    setTickets(res.tickets);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function decide(ticketId: number, decision: 'Approved' | 'Declined') {
    await apiFetch(`/api/maintenance/${ticketId}/landlord-decision`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        landlord_notes: notesById[ticketId] || (decision === 'Approved' ? 'Approved via Landlord Portal.' : 'Please source alternative quote.'),
      }),
    });
    showToast(`Quote ${decision.toLowerCase()} and Managing Agent notified.`);
    await loadData();
    await refreshBadges();
  }

  const pending = tickets.filter((t) => t.landlord_approval_status === 'Pending');
  const history = tickets.filter((t) => t.landlord_approval_status !== 'Pending');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Maintenance & Quote Approvals</h2>
        <p className="text-sm text-slate-500">
          Review and authorise contractor quotes exceeding your agency mandate threshold, and track repair history across your units.
        </p>
      </div>

      {pending.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-800">
            Pending Your Approval ({pending.length})
          </h3>
          {pending.map((t) => (
            <div key={t.id} className="bg-white rounded-2xl border-2 border-amber-300 p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">{t.ticket_code}</span>
                    <StatusBadge value={t.priority} />
                  </div>
                  <h4 className="text-lg font-extrabold text-slate-900 mt-1.5">{t.title}</h4>
                  <p className="text-xs text-slate-600 mt-0.5">{t.unit_number}, {t.property_name} • Contractor: <strong>{t.contractor_name}</strong></p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-slate-500">Quoted Amount</p>
                  <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{formatZAR(t.quoted_amount)}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p><strong>Issue:</strong> {t.description}</p>
                <p><strong>Quote Scope:</strong> {t.quote_description}</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  value={notesById[t.id] || ''}
                  onChange={(e) => setNotesById({ ...notesById, [t.id]: e.target.value })}
                  placeholder="Optional instruction or comment for the Managing Agent..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => decide(t.id, 'Approved')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve Quote
                  </button>
                  <button
                    onClick={() => decide(t.id, 'Declined')}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" /> Decline
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Wrench className="w-4 h-4" /> All Property Maintenance History ({history.length})
        </h3>
        {history.map((t) => (
          <div key={t.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-700">{t.ticket_code}</span>
                <StatusBadge value={t.status} />
                <span className="text-slate-400">{t.unit_number}, {t.property_name}</span>
              </div>
              <p className="text-sm font-bold text-slate-900 mt-1">{t.title}</p>
              <p className="text-slate-500">{t.contractor_name ? `Vendor: ${t.contractor_name}` : 'Awaiting vendor assignment'}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-extrabold text-slate-900 tabular-nums">
                {t.final_cost !== null ? formatZAR(t.final_cost) : t.quoted_amount !== null ? `${formatZAR(t.quoted_amount)} (Est.)` : 'Quote Pending'}
              </p>
              <p className="text-slate-500">Responsibility: {t.cost_responsibility}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
