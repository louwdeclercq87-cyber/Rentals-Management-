import React, { useEffect, useState, useCallback } from 'react';
import { Printer, Eye, Send } from 'lucide-react';
import { apiFetch, formatDateSA } from '../../api.ts';
import { TabBar, StatusBadge } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Inspection, VaultDocument, Message, AgentWorkLog } from '../../types.ts';

export function LandlordDocsComms() {
  const { user, showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('work');
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [workLogs, setWorkLogs] = useState<AgentWorkLog[]>([]);
  const [printInsp, setPrintInsp] = useState<Inspection | null>(null);
  const [viewDoc, setViewDoc] = useState<VaultDocument | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [newSubject, setNewSubject] = useState('Portfolio Enquiry');

  const loadData = useCallback(async () => {
    const [iRes, cRes, wRes] = await Promise.all([
      apiFetch<{ inspections: Inspection[] }>('/api/inspections'),
      apiFetch<{ documents: VaultDocument[]; messages: Message[] }>('/api/communications'),
      apiFetch<{ logs: AgentWorkLog[] }>('/api/work'),
    ]);
    setInspections(iRes.inspections);
    setDocuments(cRes.documents);
    setMessages(cRes.messages);
    setWorkLogs(wRes.logs);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    const latestSubject = messages[messages.length - 1]?.thread_subject || newSubject;
    await apiFetch('/api/communications/messages', {
      method: 'POST',
      body: JSON.stringify({ thread_subject: latestSubject, body: replyBody.trim() }),
    });
    setReplyBody('');
    showToast('Message sent to your Managing Agent.');
    await loadData();
    await refreshBadges();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Inspections, Owner Vault & Agent Chat</h2>
        <p className="text-sm text-slate-500">
          Review joint condition inspection reports, signed mandates & vetted packs, and message PropPulse SA directly.
        </p>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'work', label: 'Agent Work Updates', count: workLogs.length },
          { id: 'inspections', label: 'Inspection Reports', count: inspections.length },
          { id: 'documents', label: 'Owner Document Vault', count: documents.length },
          { id: 'messages', label: 'Direct Agent Messages', count: messages.length },
        ]}
      />

      {tab === 'work' && (
        <div className="space-y-3">
          {workLogs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Your managing agent’s shared activity & progress updates on your properties will appear here.
            </div>
          ) : (
            workLogs.map((w) => (
              <div key={w.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge value={w.work_type} />
                    <span className="text-xs font-bold text-slate-700">{w.property_name}</span>
                  </div>
                  <span className="text-xs text-slate-500">{formatDateSA(w.work_date)} • By {w.agent_name}</span>
                </div>
                <h4 className="text-base font-extrabold text-slate-900">{w.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{w.description}</p>
                {w.outcome && (
                  <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 inline-block">
                    Outcome: {w.outcome}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'inspections' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {inspections.map((insp) => (
            <div key={insp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-900 text-white">{insp.inspection_type}</span>
                  <h4 className="text-base font-extrabold text-slate-900 mt-1.5">{insp.unit_number}, {insp.property_name}</h4>
                  <p className="text-xs text-slate-500">Tenant: {insp.tenant_name || 'Vacant'} • {formatDateSA(insp.scheduled_date)}</p>
                </div>
                <StatusBadge value={insp.status} />
              </div>
              <p className="text-xs text-slate-600">{insp.overall_summary}</p>
              <button
                onClick={() => setPrintInsp(insp)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" /> View / Print Room Checklist
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'documents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {documents.map((d) => (
            <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-800">{d.category}</span>
                <h4 className="text-sm font-extrabold text-slate-900 mt-2">{d.title}</h4>
                <p className="text-[11px] font-mono text-slate-500 mt-1">{d.file_name}</p>
              </div>
              <button
                onClick={() => setViewDoc(d)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> Open Document
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'messages' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="space-y-3 max-h-[380px] overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500">No messages yet. Start a thread with your Managing Agent below.</p>
            ) : (
              messages.map((m) => {
                const mine = m.sender_user_id === user?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs ${mine ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-900'}`}>
                      <p className="font-bold opacity-80 mb-0.5">{m.sender_name} • {m.thread_subject}</p>
                      <p>{m.body}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1">{m.created_at}</span>
                  </div>
                );
              })
            )}
          </div>
          <form onSubmit={sendMessage} className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
            {messages.length === 0 && (
              <input value={newSubject} onChange={(e) => setNewSubject(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:w-48" />
            )}
            <input
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Write a message to Annelize (Managing Agent)..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      )}

      <PrintableModal open={Boolean(printInsp)} onClose={() => setPrintInsp(null)} title={`${printInsp?.inspection_type || ''} Inspection Report`} docRef={printInsp ? `INSP-${printInsp.id}` : ''}>
        {printInsp && (
          <table className="w-full text-xs border border-slate-200">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="p-2.5 text-left">Room</th>
                <th className="p-2.5 text-left">Condition</th>
                <th className="p-2.5 text-left">Agent Notes</th>
                <th className="p-2.5 text-left">Tenant Notes</th>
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

      <PrintableModal open={Boolean(viewDoc)} onClose={() => setViewDoc(null)} title={viewDoc?.title || 'Document'} docRef={viewDoc?.file_name}>
        {viewDoc && (
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800 bg-slate-50 p-5 rounded-xl border border-slate-200">
            {viewDoc.summary_content}
          </pre>
        )}
      </PrintableModal>
    </div>
  );
}
