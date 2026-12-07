import React, { useEffect, useState, useCallback } from 'react';
import {
  Share2, Copy, Check, ExternalLink, Plus, X, FileCheck2, MessageCircle, Link2, Users,
} from 'lucide-react';
import { apiFetch, formatZAR } from '../api.ts';
import { Modal } from './ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { Property, PropertyShareLink } from '../types.ts';

const PRESET_CHECKLIST_DOCS = [
  'Certified South African ID / Passport',
  '3 Months Latest Bank Statements',
  '3 Months Latest Payslips / Proof of Income',
  'Proof of Current Residential Address (FICA)',
  'Signed TPN Credit Check Consent Form',
  'Current Landlord / Rental Reference Letter',
  'Company Registration / CK Docs (Self-Employed)',
];

interface SendPropertyLinkModalProps {
  open: boolean;
  onClose: () => void;
  properties: Property[];
  defaultPropertyId?: number | null;
  defaultRecipientName?: string;
  defaultRecipientEmail?: string;
  defaultRecipientPhone?: string;
}

export function SendPropertyLinkModal({
  open,
  onClose,
  properties,
  defaultPropertyId,
  defaultRecipientName = '',
  defaultRecipientEmail = '',
  defaultRecipientPhone = '',
}: SendPropertyLinkModalProps) {
  const { showToast } = useAuth();
  const [propertyId, setPropertyId] = useState<string>('');
  const [unitId, setUnitId] = useState<string>('');
  const [recipientName, setRecipientName] = useState(defaultRecipientName);
  const [recipientEmail, setRecipientEmail] = useState(defaultRecipientEmail);
  const [recipientPhone, setRecipientPhone] = useState(defaultRecipientPhone);
  const [customMessage, setCustomMessage] = useState(
    'Please create your PropPulse SA account and submit the required verification documents below to unlock full property details, access info, and viewing booking.'
  );
  const [selectedDocs, setSelectedDocs] = useState<string[]>(PRESET_CHECKLIST_DOCS.slice(0, 5));
  const [customDocInput, setCustomDocInput] = useState('');

  const [generatedUrl, setGeneratedUrl] = useState('');
  const [copiedUrl, setCopiedUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [recentLinks, setRecentLinks] = useState<PropertyShareLink[]>([]);

  const loadLinks = useCallback(async () => {
    try {
      const res = await apiFetch<{ links: PropertyShareLink[] }>('/api/share-links');
      setRecentLinks(res.links || []);
    } catch {
      // ignore on initial open if needed
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    loadLinks();
    setGeneratedUrl('');
    setRecipientName(defaultRecipientName);
    setRecipientEmail(defaultRecipientEmail);
    setRecipientPhone(defaultRecipientPhone);

    const targetProp =
      properties.find((p) => p.id === defaultPropertyId) || properties[0];
    if (targetProp) {
      setPropertyId(String(targetProp.id));
      const firstVacant = targetProp.units.find((u) => u.status !== 'Occupied') || targetProp.units[0];
      setUnitId(firstVacant ? String(firstVacant.id) : '');
    }
  }, [open, defaultPropertyId, defaultRecipientName, defaultRecipientEmail, defaultRecipientPhone, properties, loadLinks]);

  const currentProperty = properties.find((p) => String(p.id) === propertyId) || null;

  function handlePropertyChange(newPropId: string) {
    setPropertyId(newPropId);
    const found = properties.find((p) => String(p.id) === newPropId);
    const firstVacant = found?.units.find((u) => u.status !== 'Occupied') || found?.units[0];
    setUnitId(firstVacant ? String(firstVacant.id) : '');
  }

  function toggleDoc(doc: string) {
    setSelectedDocs((prev) =>
      prev.includes(doc) ? prev.filter((d) => d !== doc) : [...prev, doc]
    );
  }

  function handleAddCustomDoc() {
    const trimmed = customDocInput.trim();
    if (!trimmed) return;
    if (!selectedDocs.includes(trimmed)) {
      setSelectedDocs((prev) => [...prev, trimmed]);
    }
    setCustomDocInput('');
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!propertyId) return;
    if (selectedDocs.length === 0) {
      showToast('Select at least one required document for the access checklist.', 'error');
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch<{ token: string; invitePath: string }>('/api/share-links', {
        method: 'POST',
        body: JSON.stringify({
          property_id: Number(propertyId),
          unit_id: unitId ? Number(unitId) : null,
          recipient_name: recipientName,
          recipient_email: recipientEmail,
          recipient_phone: recipientPhone,
          custom_message: customMessage,
          required_docs: selectedDocs,
        }),
      });
      const fullUrl = `${window.location.origin}${res.invitePath}`;
      setGeneratedUrl(fullUrl);
      showToast('Property invite link created! Share it with your lead.');
      await loadLinks();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to generate link', 'error');
    } finally {
      setCreating(false);
    }
  }

  function copyLink(url: string) {
    navigator.clipboard.writeText(url).then(() => {
      setCopiedUrl(url);
      showToast('Property invite link copied to clipboard!');
      setTimeout(() => setCopiedUrl(''), 2500);
    });
  }

  function buildWhatsAppUrl(url: string) {
    const propLabel = currentProperty ? currentProperty.name : 'a residential property';
    const greeting = recipientName.trim() ? `Hi ${recipientName.trim()}, ` : 'Hi, ';
    const text = `${greeting}here is your exclusive PropPulse SA link for ${propLabel}. Create your account and upload the required verification documents to unlock full property details and book a viewing: ${url}`;
    const phoneDigits = recipientPhone.replace(/[^\d]/g, '');
    return phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Send Property Invite Link to Lead"
      subtitle="Prospects must create an account (automatically added to Leads) and submit your required document checklist to unlock full property access."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5 text-sm">
        {/* Generated Link Success Banner */}
        {generatedUrl && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-emerald-600" /> Ready to Send to Prospect
              </p>
              <span className="text-[11px] font-bold text-emerald-700">
                {selectedDocs.length} Docs Required
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={generatedUrl}
                className="flex-1 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-mono text-slate-800"
              />
              <button
                type="button"
                onClick={() => copyLink(generatedUrl)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedUrl === generatedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl === generatedUrl ? 'Copied' : 'Copy Link'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={generatedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open &amp; Test Prospect Link
              </a>
              <a
                href={buildWhatsAppUrl(generatedUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" /> Send via WhatsApp
              </a>
            </div>
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Property *</label>
              <select
                required
                value={propertyId}
                onChange={(e) => handlePropertyChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.suburb}, {p.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Specific Unit (Optional)</label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                <option value="">All units in property</option>
                {(currentProperty?.units || []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.unit_number} — {u.unit_type} ({formatZAR(u.market_rent)}/mo • {u.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Name (Optional)</label>
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Bianca Kruger"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Email (Optional)</label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="name@email.co.za"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Phone (Optional)</label>
              <input
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                placeholder="+27 82 ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Personal Message to Lead</label>
            <textarea
              rows={2}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          {/* Required Documents Checklist Builder */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-emerald-600" />
                Required Document Checklist to Gain Access ({selectedDocs.length})
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRESET_CHECKLIST_DOCS.map((doc) => {
                const active = selectedDocs.includes(doc);
                return (
                  <label
                    key={doc}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleDoc(doc)}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>{doc}</span>
                  </label>
                );
              })}
            </div>

            {/* Any custom added docs */}
            {selectedDocs.filter((d) => !PRESET_CHECKLIST_DOCS.includes(d)).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedDocs
                  .filter((d) => !PRESET_CHECKLIST_DOCS.includes(d))
                  .map((customDoc) => (
                    <span
                      key={customDoc}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold"
                    >
                      {customDoc}
                      <button type="button" onClick={() => toggleDoc(customDoc)} className="hover:text-rose-600">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                value={customDocInput}
                onChange={(e) => setCustomDocInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomDoc();
                  }
                }}
                placeholder="Add custom document requirement (e.g. Pet Reference Letter)..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomDoc}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
              Close
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5" />
              {creating ? 'Generating...' : 'Generate Property Invite Link'}
            </button>
          </div>
        </form>

        {/* Previously Generated Links */}
        {recentLinks.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Recent Sent Property Links ({recentLinks.length})
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {recentLinks.slice(0, 6).map((lnk) => {
                const url = `${window.location.origin}/?invite=${lnk.token}`;
                return (
                  <div
                    key={lnk.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {lnk.property_name}{lnk.unit_number ? ` — ${lnk.unit_number}` : ''}
                        {lnk.recipient_name ? ` (for ${lnk.recipient_name})` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{lnk.required_docs.length} docs required</span>
                        <span>•</span>
                        <span>{lnk.clicks_count} views</span>
                        <span>•</span>
                        <span className="text-emerald-700 font-bold inline-flex items-center gap-0.5">
                          <Users className="w-3 h-3" /> {lnk.registrations_count} registered
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyLink(url)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold"
                      >
                        {copiedUrl === url ? 'Copied' : 'Copy'}
                      </button>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Open
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
