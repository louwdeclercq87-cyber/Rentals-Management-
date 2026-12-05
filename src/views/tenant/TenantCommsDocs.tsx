import React, { useEffect, useState, useCallback } from 'react';
import { Send, Eye, Megaphone } from 'lucide-react';
import { apiFetch, formatDateSA } from '../../api.ts';
import { TabBar } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Message, Announcement, VaultDocument } from '../../types.ts';

export function TenantCommsDocs() {
  const { user, showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('messages');
  const [messages, setMessages] = useState<Message[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [newSubject, setNewSubject] = useState('General Tenancy Query');
  const [viewDoc, setViewDoc] = useState<VaultDocument | null>(null);

  const loadData = useCallback(async () => {
    const res = await apiFetch<{ messages: Message[]; announcements: Announcement[]; documents: VaultDocument[] }>('/api/communications');
    setMessages(res.messages);
    setAnnouncements(res.announcements);
    setDocuments(res.documents);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    const subject = messages[messages.length - 1]?.thread_subject || newSubject;
    await apiFetch('/api/communications/messages', {
      method: 'POST',
      body: JSON.stringify({ thread_subject: subject, body: replyBody.trim() }),
    });
    setReplyBody('');
    showToast('Message sent to your Managing Agent.');
    await loadData();
    await refreshBadges();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Messages, Complex Notices & Documents</h2>
        <p className="text-sm text-slate-500">
          Direct chat with your Managing Agent, building notices, and your signed lease & conduct rules vault.
        </p>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'messages', label: 'Agent Messages', count: messages.length },
          { id: 'notices', label: 'Complex Notices', count: announcements.length },
          { id: 'documents', label: 'My Documents', count: documents.length },
        ]}
      />

      {tab === 'messages' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="space-y-3 max-h-[380px] overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500">Start a conversation with Annelize (PropPulse SA) below.</p>
            ) : (
              messages.map((m) => {
                const mine = m.sender_user_id === user?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs ${mine ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-900'}`}>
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
              placeholder="Write a message to your Managing Agent..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      )}

      {tab === 'notices' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-bold text-indigo-700 flex items-center gap-1"><Megaphone className="w-3.5 h-3.5" /> {a.property_name || 'All Residents'}</span>
                <span>{formatDateSA(a.created_at)}</span>
              </div>
              <h4 className="text-base font-extrabold text-slate-900">{a.title}</h4>
              <p className="text-xs text-slate-600 leading-relaxed">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'documents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {documents.map((d) => (
            <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-800">{d.category}</span>
                <h4 className="text-sm font-extrabold text-slate-900 mt-2">{d.title}</h4>
                <p className="text-[11px] font-mono text-slate-500 mt-1">{d.file_name}</p>
              </div>
              <button
                onClick={() => setViewDoc(d)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> View / Print
              </button>
            </div>
          ))}
        </div>
      )}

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
