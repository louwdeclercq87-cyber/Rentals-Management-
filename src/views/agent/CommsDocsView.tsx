import React, { useEffect, useState, useCallback } from 'react';
import { Send, Megaphone, FileText, Plus, Eye } from 'lucide-react';
import { apiFetch, formatDateSA } from '../../api.ts';
import { TabBar, Modal, StatusBadge } from '../../components/ui.tsx';
import { PrintableModal } from '../../components/PrintableModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Message, Announcement, VaultDocument, PersonaSummary, Property } from '../../types.ts';

interface ThreadGroup {
  key: string;
  subject: string;
  participant_user_id: number;
  participant_name: string;
  participant_role: string;
  property_name: string | null;
  unreadCount: number;
  messages: Message[];
}

export function CommsDocsView() {
  const { personas, showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('inbox');
  const [messages, setMessages] = useState<Message[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);

  const [selectedThreadKey, setSelectedThreadKey] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  const [showNewMsg, setShowNewMsg] = useState(false);
  const [newMsgForm, setNewMsgForm] = useState({ participant_user_id: '', thread_subject: '', body: '' });

  const [showNewAnn, setShowNewAnn] = useState(false);
  const [annForm, setAnnForm] = useState({ title: '', body: '', audience: 'All', property_id: '', priority: 'Normal' });

  const [showNewDoc, setShowNewDoc] = useState(false);
  const [docForm, setDocForm] = useState({
    title: '',
    category: 'Lease Agreement',
    property_id: '',
    visibility: 'both',
    summary_content: '',
  });
  const [viewDoc, setViewDoc] = useState<VaultDocument | null>(null);

  const loadData = useCallback(async () => {
    const [cRes, pRes] = await Promise.all([
      apiFetch<{ messages: Message[]; announcements: Announcement[]; documents: VaultDocument[] }>('/api/communications'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setMessages(cRes.messages);
    setAnnouncements(cRes.announcements);
    setDocuments(cRes.documents);
    setProperties(pRes.properties);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const threads: ThreadGroup[] = [];
  const map = new Map<string, ThreadGroup>();
  for (const m of messages) {
    const key = `${m.participant_user_id}::${m.thread_subject}`;
    if (!map.has(key)) {
      const grp: ThreadGroup = {
        key,
        subject: m.thread_subject,
        participant_user_id: m.participant_user_id,
        participant_name: m.participant_name,
        participant_role: m.participant_role,
        property_name: m.property_name,
        unreadCount: 0,
        messages: [],
      };
      map.set(key, grp);
      threads.push(grp);
    }
    const g = map.get(key)!;
    g.messages.push(m);
    if (m.is_read_by_agent === 0) g.unreadCount += 1;
  }

  const activeThread = threads.find((t) => t.key === selectedThreadKey) || threads[0] || null;

  async function selectThread(t: ThreadGroup) {
    setSelectedThreadKey(t.key);
    if (t.unreadCount > 0) {
      await apiFetch('/api/communications/threads/mark-read', {
        method: 'POST',
        body: JSON.stringify({ thread_subject: t.subject, participant_user_id: t.participant_user_id }),
      });
      await loadData();
      await refreshBadges();
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    await apiFetch('/api/communications/messages', {
      method: 'POST',
      body: JSON.stringify({
        thread_subject: activeThread.subject,
        participant_user_id: activeThread.participant_user_id,
        body: replyText.trim(),
      }),
    });
    setReplyText('');
    await loadData();
  }

  async function createMessage(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/communications/messages', { method: 'POST', body: JSON.stringify(newMsgForm) });
    showToast('Message sent to recipient portal.');
    setShowNewMsg(false);
    setNewMsgForm({ participant_user_id: '', thread_subject: '', body: '' });
    await loadData();
  }

  async function createAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/communications/announcements', {
      method: 'POST',
      body: JSON.stringify({ ...annForm, property_id: annForm.property_id || null }),
    });
    showToast('Announcement published.');
    setShowNewAnn(false);
    setAnnForm({ title: '', body: '', audience: 'All', property_id: '', priority: 'Normal' });
    await loadData();
  }

  async function createDocument(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/communications/documents', {
      method: 'POST',
      body: JSON.stringify({ ...docForm, property_id: docForm.property_id || null }),
    });
    showToast('Document added to scoped vault.');
    setShowNewDoc(false);
    setDocForm({ title: '', category: 'Lease Agreement', property_id: '', visibility: 'both', summary_content: '' });
    await loadData();
  }

  const nonAgentPersonas: PersonaSummary[] = personas.filter((p) => p.role !== 'agent');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Messages, Announcements & Document Vault</h2>
          <p className="text-sm text-slate-500">
            Communicate directly with Landlords & Tenants, publish complex notices, and manage role-scoped documents.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowNewMsg(true)} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> New Message
          </button>
          <button onClick={() => setShowNewAnn(true)} className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5">
            <Megaphone className="w-4 h-4" /> Publish Notice
          </button>
          <button onClick={() => setShowNewDoc(true)} className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold flex items-center gap-1.5">
            <FileText className="w-4 h-4" /> Add Document
          </button>
        </div>
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'inbox', label: 'Message Threads', count: threads.length },
          { id: 'announcements', label: 'Complex Announcements', count: announcements.length },
          { id: 'documents', label: 'Document Vault', count: documents.length },
        ]}
      />

      {tab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden min-h-[480px]">
          <div className="lg:col-span-5 border-r border-slate-200 divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {threads.map((t) => {
              const selected = activeThread?.key === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => selectThread(t)}
                  className={`w-full text-left p-4 hover:bg-slate-50 transition-colors ${selected ? 'bg-emerald-50/70 border-l-4 border-emerald-600' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 truncate">{t.participant_name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge value={t.participant_role} />
                      {t.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">{t.unreadCount}</span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs font-bold text-slate-700 mt-1 truncate">{t.subject}</p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.messages[t.messages.length - 1]?.body}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between p-5">
            {activeThread ? (
              <>
                <div>
                  <div className="pb-3 border-b border-slate-200">
                    <h4 className="text-base font-extrabold text-slate-900">{activeThread.subject}</h4>
                    <p className="text-xs text-slate-500">With {activeThread.participant_name} ({activeThread.participant_role})</p>
                  </div>
                  <div className="py-4 space-y-3 max-h-[340px] overflow-y-auto">
                    {activeThread.messages.map((m) => {
                      const fromAgent = m.sender_role === 'agent';
                      return (
                        <div key={m.id} className={`flex flex-col ${fromAgent ? 'items-end' : 'items-start'}`}>
                          <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs ${fromAgent ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-900'}`}>
                            <p className="font-bold mb-0.5 opacity-80">{m.sender_name}</p>
                            <p className="leading-relaxed">{m.body}</p>
                          </div>
                          <span className="text-[10px] text-slate-400 mt-1 px-1">{m.created_at}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={sendReply} className="pt-3 border-t border-slate-200 flex gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${activeThread.participant_name}...`}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </>
            ) : (
              <p className="text-sm text-slate-400 m-auto">Select a conversation thread.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge value={a.audience} />
                <span className="text-[11px] text-slate-500">{a.property_name || 'All Properties'} • {formatDateSA(a.created_at)}</span>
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
            <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">{d.category}</span>
                  <StatusBadge value={d.visibility === 'both' ? 'Shared: All' : d.visibility} />
                </div>
                <h4 className="text-sm font-extrabold text-slate-900 mt-2">{d.title}</h4>
                <p className="text-[11px] font-mono text-slate-500 mt-1">{d.file_name} ({d.file_size})</p>
                <p className="text-xs text-slate-500 mt-1">{d.property_name || 'Agency-wide'}</p>
              </div>
              <button
                onClick={() => setViewDoc(d)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" /> View / Print Document
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <Modal open={showNewMsg} onClose={() => setShowNewMsg(false)} title="Send New Message">
        <form onSubmit={createMessage} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Recipient (Landlord or Tenant) *</label>
            <select required value={newMsgForm.participant_user_id} onChange={(e) => setNewMsgForm({ ...newMsgForm, participant_user_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
              <option value="">-- Select Recipient --</option>
              {nonAgentPersonas.map((p) => (
                <option key={p.id} value={p.id}>{p.role.toUpperCase()}: {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Subject *</label>
            <input required value={newMsgForm.thread_subject} onChange={(e) => setNewMsgForm({ ...newMsgForm, thread_subject: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Message *</label>
            <textarea required rows={3} value={newMsgForm.body} onChange={(e) => setNewMsgForm({ ...newMsgForm, body: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewMsg(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Send Message</button>
          </div>
        </form>
      </Modal>

      <Modal open={showNewAnn} onClose={() => setShowNewAnn(false)} title="Publish Announcement">
        <form onSubmit={createAnnouncement} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Title *</label>
            <input required value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Audience</label>
              <select value={annForm.audience} onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>All</option>
                <option>Tenants</option>
                <option>Landlords</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Property (Optional)</label>
              <select value={annForm.property_id} onChange={(e) => setAnnForm({ ...annForm, property_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option value="">All Properties</option>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Announcement Body *</label>
            <textarea required rows={3} value={annForm.body} onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewAnn(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Publish</button>
          </div>
        </form>
      </Modal>

      <Modal open={showNewDoc} onClose={() => setShowNewDoc(false)} title="Add Document to Vault">
        <form onSubmit={createDocument} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Document Title *</label>
            <input required value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
              <select value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Lease Agreement</option>
                <option>Body Corporate Rules</option>
                <option>Agency Mandate</option>
                <option>Compliance & Trust</option>
                <option>Application Vetting</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Visibility</label>
              <select value={docForm.visibility} onChange={(e) => setDocForm({ ...docForm, visibility: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option value="both">Landlord & Tenant</option>
                <option value="landlord">Landlord Only</option>
                <option value="tenant">Tenant Only</option>
                <option value="agent_only">Agent Internal Only</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Document Summary / Clauses *</label>
            <textarea required rows={4} value={docForm.summary_content} onChange={(e) => setDocForm({ ...docForm, summary_content: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewDoc(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save to Vault</button>
          </div>
        </form>
      </Modal>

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
