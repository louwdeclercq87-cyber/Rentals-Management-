import React, { useEffect, useState, useCallback } from 'react';
import {
  Building2, Lock, Unlock, ShieldCheck, CheckCircle2, Upload, MapPin, BedDouble, Bath,
  Car, Maximize2, UserPlus, FileCheck2, CalendarDays, ArrowLeft, Phone, Mail, Sparkles,
} from 'lucide-react';
import { formatZAR } from '../../api.ts';

interface ShareLinkPublicPayload {
  link: {
    id: number;
    token: string;
    property_id: number;
    unit_id: number | null;
    created_by_name: string;
    agent_phone: string;
    agent_email: string;
    recipient_name: string;
    recipient_email: string;
    recipient_phone: string;
    custom_message: string;
    required_docs: string[];
  };
  preview: {
    property_name: string;
    category: string;
    suburb: string;
    city: string;
    province: string;
    featured_unit: {
      id: number;
      unit_number: string;
      unit_type: string;
      bedrooms: number;
      bathrooms: number;
      parking_bays: number;
      size_sqm: number;
      market_rent: number;
      status: string;
      listing_headline: string;
    } | null;
    unit_count: number;
  };
  account: {
    id: number;
    name: string;
    email: string;
    phone: string;
    role: string;
  } | null;
  leadId: number | null;
  submissions: Array<{
    id: number;
    doc_name: string;
    file_name: string;
    notes: string;
    status: string;
    submitted_at: string;
  }>;
  checklistProgress: {
    submittedCount: number;
    totalRequired: number;
    accessGranted: boolean;
  };
  fullPropertyDetails: {
    street_address: string;
    suburb: string;
    city: string;
    province: string;
    body_corporate_name: string;
    monthly_levy_estimate: number;
    access_notes: string;
    landlord_display: string;
    units: Array<{
      id: number;
      unit_number: string;
      unit_type: string;
      bedrooms: number;
      bathrooms: number;
      parking_bays: number;
      size_sqm: number;
      market_rent: number;
      deposit_required: number;
      status: string;
      electricity_type: string;
      water_type: string;
      listing_headline: string;
    }>;
  } | null;
}

export function SharedPropertyGateView({
  token,
  onExitToPortal,
}: {
  token: string;
  onExitToPortal: () => void;
}) {
  const storageKey = `proppulse_invite_access_${token}`;
  const [accessToken, setAccessToken] = useState<string | null>(() => sessionStorage.getItem(storageKey));

  const [data, setData] = useState<ShareLinkPublicPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusBanner, setStatusBanner] = useState('');

  // Account creation form
  const [regForm, setRegForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    id_number: '',
    employer_name: '',
    monthly_net_income: '',
    desired_move_in: '2027-01-01',
  });
  const [registering, setRegistering] = useState(false);

  // Per-doc file selection state
  const [docFiles, setDocFiles] = useState<Record<string, string>>({});
  const [submittingDoc, setSubmittingDoc] = useState<string | null>(null);

  // Post-unlock viewing request
  const [viewingDate, setViewingDate] = useState('2026-12-10');
  const [viewingTime, setViewingTime] = useState('14:00');
  const [viewingNotes, setViewingNotes] = useState('');
  const [viewingBooked, setViewingBooked] = useState(false);

  const loadInvite = useCallback(async (sessionToken: string | null) => {
    setLoading(true);
    setError('');
    try {
      const qs = sessionToken ? `?accessToken=${encodeURIComponent(sessionToken)}` : '';
      const res = await fetch(`/api/share-links/public/${encodeURIComponent(token)}${qs}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Invite link not found');
      }
      const payload = json as ShareLinkPublicPayload;
      setData(payload);
      setRegForm((prev) => ({
        ...prev,
        full_name: prev.full_name || payload.link.recipient_name || '',
        email: prev.email || payload.link.recipient_email || '',
        phone: prev.phone || payload.link.recipient_phone || '',
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load property link');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInvite(accessToken);
  }, [loadInvite, accessToken]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegistering(true);
    setError('');
    try {
      const res = await fetch(`/api/share-links/public/${encodeURIComponent(token)}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Account registration failed');
      }
      const issued = String(json.accessToken || '');
      if (!issued) {
        throw new Error('Account registration did not return a session.');
      }
      sessionStorage.setItem(storageKey, issued);
      setAccessToken(issued);
      setStatusBanner(
        `Welcome, ${regForm.full_name}! Your account has been created and you have been registered with ${data?.link.created_by_name || 'your agent'}. Complete the document checklist below to unlock full property access.`
      );
      await loadInvite(issued);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setRegistering(false);
    }
  }

  async function handleSubmitDoc(docName: string) {
    if (!accessToken) return;
    setSubmittingDoc(docName);
    setError('');
    try {
      const chosenFile =
        docFiles[docName] ||
        `${docName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`;
      const res = await fetch(`/api/share-links/public/${encodeURIComponent(token)}/submit-doc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken,
          doc_name: docName,
          file_name: chosenFile,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Document submission failed');
      }
      if (json.accessGranted) {
        setStatusBanner(
          'All required verification documents received! Full property details, exact address, access notes, and direct viewing booking are now unlocked.'
        );
      }
      await loadInvite(accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload document');
    } finally {
      setSubmittingDoc(null);
    }
  }

  async function handleRequestViewing(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    try {
      const res = await fetch(`/api/share-links/public/${encodeURIComponent(token)}/request-viewing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken,
          viewing_date: `${viewingDate} ${viewingTime}`,
          notes: viewingNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to schedule viewing');
      }
      setViewingBooked(true);
      setStatusBanner(
        `Viewing requested for ${viewingDate} at ${viewingTime}! Your agent has received it on their PropPulse SA Viewing Calendar.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request viewing');
    }
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
        Loading exclusive property invite...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
          <Lock className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-extrabold text-white">Property Invite Not Found</h1>
          <p className="text-xs text-slate-400">{error || 'This link may be invalid or expired.'}</p>
          <button
            onClick={onExitToPortal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            Go to PropPulse SA Portal
          </button>
        </div>
      </div>
    );
  }

  const { link, preview, account, submissions, checklistProgress, fullPropertyDetails } = data;
  const submittedMap = new Map(submissions.map((s) => [s.doc_name, s]));
  const progressPct =
    checklistProgress.totalRequired > 0
      ? Math.round((checklistProgress.submittedCount / checklistProgress.totalRequired) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Brand Header */}
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center font-black text-slate-950 shadow-sm">
              PP
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight">PropPulse SA</p>
              <p className="text-[11px] text-emerald-400 font-semibold">Verified Residential Property Invite</p>
            </div>
          </div>
          <button
            onClick={onExitToPortal}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> PropPulse Portal
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </div>
        )}

        {statusBanner && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{statusBanner}</span>
          </div>
        )}

        {/* Property Hero Preview Card */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-emerald-300 text-[11px] font-bold">
                {checklistProgress.accessGranted ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Full Property Access Unlocked
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Account &amp; Document Verification Required
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{preview.property_name}</h1>
              <p className="text-sm text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-400" />
                {checklistProgress.accessGranted && fullPropertyDetails
                  ? `${fullPropertyDetails.street_address}, ${fullPropertyDetails.suburb}, ${fullPropertyDetails.city}`
                  : `${preview.suburb}, ${preview.city} (${preview.province}) • Exact street address unlocks after verification`}
              </p>
              {preview.featured_unit && (
                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-200 font-semibold">
                  <span className="flex items-center gap-1"><BedDouble className="w-4 h-4 text-emerald-400" /> {preview.featured_unit.bedrooms} Bed</span>
                  <span className="flex items-center gap-1"><Bath className="w-4 h-4 text-emerald-400" /> {preview.featured_unit.bathrooms} Bath</span>
                  <span className="flex items-center gap-1"><Car className="w-4 h-4 text-emerald-400" /> {preview.featured_unit.parking_bays} Parking</span>
                  <span className="flex items-center gap-1"><Maximize2 className="w-4 h-4 text-emerald-400" /> {preview.featured_unit.size_sqm} m²</span>
                </div>
              )}
            </div>

            {preview.featured_unit && (
              <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4 sm:min-w-[220px] shrink-0">
                <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-bold">Monthly Rental</p>
                <p className="text-2xl font-black text-white tabular-nums mt-0.5">
                  {formatZAR(preview.featured_unit.market_rent)}
                  <span className="text-xs font-medium text-slate-300"> /mo</span>
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {preview.featured_unit.unit_number} • {preview.featured_unit.unit_type}
                </p>
              </div>
            )}
          </div>

          {/* Agent Personal Message Bar */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-bold text-slate-900">
                Invited by {link.created_by_name} (Managing Agent)
              </p>
              {link.custom_message && <p className="text-slate-600 mt-0.5">"{link.custom_message}"</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-slate-600 shrink-0">
              <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-emerald-600" /> {link.agent_phone}</span>
              <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-emerald-600" /> {link.agent_email}</span>
            </div>
          </div>
        </section>

        {/* 3-Step Access Progress Indicator */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className={`p-4 rounded-2xl border ${account ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-emerald-500 ring-2 ring-emerald-500/20'}`}>
            <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
              {account ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <UserPlus className="w-4 h-4 text-emerald-600" />}
              Step 1: Create Account
            </p>
            <p className="text-slate-600 mt-1">
              {account ? `Signed in as ${account.name}` : 'Required to register as a verified lead.'}
            </p>
          </div>
          <div className={`p-4 rounded-2xl border ${checklistProgress.accessGranted ? 'bg-emerald-50 border-emerald-200' : account ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20' : 'bg-slate-100 border-slate-200 opacity-70'}`}>
            <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
              {checklistProgress.accessGranted ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <FileCheck2 className="w-4 h-4 text-indigo-600" />}
              Step 2: Document Checklist
            </p>
            <p className="text-slate-600 mt-1">
              {checklistProgress.submittedCount} of {checklistProgress.totalRequired} required documents submitted
            </p>
          </div>
          <div className={`p-4 rounded-2xl border ${checklistProgress.accessGranted ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-100 border-slate-200 opacity-70'}`}>
            <p className="font-extrabold flex items-center gap-1.5">
              {checklistProgress.accessGranted ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4 text-slate-400" />}
              Step 3: Full Property Access
            </p>
            <p className={`mt-1 ${checklistProgress.accessGranted ? 'text-emerald-100' : 'text-slate-500'}`}>
              {checklistProgress.accessGranted ? 'Unlocked — Address, access & viewing ready!' : 'Unlocks automatically when checklist is 100% complete.'}
            </p>
          </div>
        </div>

        {/* STEP 1: MANDATORY ACCOUNT CREATION */}
        {!account && (
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                Create Your PropPulse SA Account to Continue
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                To protect property owners and comply with South African FICA/POPIA standards, please create an account first. Once registered, you can upload your required checklist documents to unlock full property access.
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
                  <input
                    required
                    value={regForm.full_name}
                    onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                    placeholder="e.g. Bianca Kruger"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    placeholder="bianca@email.co.za"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mobile Phone *</label>
                  <input
                    required
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    placeholder="+27 82 555 0144"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Create Password *</label>
                  <input
                    required
                    type="password"
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">SA ID / Passport Number</label>
                  <input
                    value={regForm.id_number}
                    onChange={(e) => setRegForm({ ...regForm, id_number: e.target.value })}
                    placeholder="e.g. 9204155123084"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Employer / Business</label>
                  <input
                    value={regForm.employer_name}
                    onChange={(e) => setRegForm({ ...regForm, employer_name: e.target.value })}
                    placeholder="e.g. Discovery Health"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Net Monthly Income (ZAR)</label>
                  <input
                    type="number"
                    value={regForm.monthly_net_income}
                    onChange={(e) => setRegForm({ ...regForm, monthly_net_income: e.target.value })}
                    placeholder="e.g. 65000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Desired Move-In Date</label>
                  <input
                    type="date"
                    value={regForm.desired_move_in}
                    onChange={(e) => setRegForm({ ...regForm, desired_move_in: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  Your details are POPIA-protected and shared only with {link.created_by_name}.
                </p>
                <button
                  type="submit"
                  disabled={registering}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs disabled:opacity-50"
                >
                  {registering ? 'Creating Account...' : 'Create Account & Continue to Document Checklist →'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* STEP 2: REQUIRED DOCUMENT CHECKLIST GATE */}
        {account && (
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-emerald-600" />
                  Required Document Checklist to Gain Access
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Submit all {checklistProgress.totalRequired} required documents below to unlock the exact street address, access instructions, full unit specs, and direct viewing booking.
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-lg font-black text-emerald-700 tabular-nums">
                  {checklistProgress.submittedCount} / {checklistProgress.totalRequired}
                </p>
                <p className="text-[11px] font-bold text-slate-500">{progressPct}% Complete</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="space-y-3">
              {link.required_docs.map((docName, idx) => {
                const submitted = submittedMap.get(docName);
                const isSubmitting = submittingDoc === docName;
                return (
                  <div
                    key={docName}
                    className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                      submitted
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          submitted ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {submitted ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{docName}</p>
                        {submitted ? (
                          <p className="text-xs text-emerald-800 font-medium mt-0.5">
                            Submitted: <strong>{submitted.file_name}</strong>
                          </p>
                        ) : (
                          <p className="text-xs text-slate-500 mt-0.5">
                            PDF, JPG, or PNG — required before full property access is unlocked.
                          </p>
                        )}
                      </div>
                    </div>

                    {submitted ? (
                      <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold self-start md:self-center">
                        Uploaded ✓
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <label className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer">
                          {docFiles[docName] ? docFiles[docName].slice(0, 22) : 'Choose File'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setDocFiles((prev) => ({ ...prev, [docName]: file.name }));
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleSubmitDoc(docName)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {isSubmitting ? 'Uploading...' : 'Submit Document'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 3: UNLOCKED FULL PROPERTY ACCESS */}
        {checklistProgress.accessGranted && fullPropertyDetails ? (
          <section className="bg-white rounded-3xl border-2 border-emerald-500 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5" /> Access Granted
                </span>
                <h2 className="text-xl font-extrabold text-slate-900 mt-2">
                  Full Property Details &amp; Private Viewing Access
                </h2>
              </div>
              <Building2 className="w-8 h-8 text-emerald-600 shrink-0" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-400">Exact Street Address</p>
                <p className="text-sm font-extrabold text-slate-900 mt-1">
                  {fullPropertyDetails.street_address}
                </p>
                <p className="text-slate-600 mt-0.5">
                  {fullPropertyDetails.suburb}, {fullPropertyDetails.city}, {fullPropertyDetails.province}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-400">Estate / Security &amp; Access Notes</p>
                <p className="text-sm font-bold text-slate-900 mt-1">{fullPropertyDetails.body_corporate_name}</p>
                <p className="text-slate-600 mt-0.5">{fullPropertyDetails.access_notes}</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-400">Owner / Mandate</p>
                <p className="text-sm font-bold text-slate-900 mt-1">{fullPropertyDetails.landlord_display}</p>
                <p className="text-slate-600 mt-0.5">Managed by {link.created_by_name}</p>
              </div>
            </div>

            {/* Available Units Breakdown */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Property Units &amp; Rental Terms</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {fullPropertyDetails.units.map((u) => (
                  <div key={u.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="font-extrabold text-slate-900">{u.unit_number} — {u.unit_type}</p>
                      <span className="font-extrabold text-emerald-700">{formatZAR(u.market_rent)}/mo</span>
                    </div>
                    <p className="text-slate-600">
                      Deposit: <strong>{formatZAR(u.deposit_required)}</strong> • {u.electricity_type} • {u.water_type}
                    </p>
                    {u.listing_headline && <p className="text-slate-500 italic">{u.listing_headline}</p>}
                  </div>
                ))}
              </div>
            </div>

            {/* Instant Viewing Booking */}
            <div className="p-5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-4">
              <h3 className="text-sm font-extrabold text-emerald-950 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-emerald-700" />
                Book Your Private Viewing
              </h3>
              {viewingBooked ? (
                <p className="text-xs font-bold text-emerald-800">
                  Your viewing request for {viewingDate} at {viewingTime} has been added directly to {link.created_by_name}&apos;s calendar!
                </p>
              ) : (
                <form onSubmit={handleRequestViewing} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs">
                  <div>
                    <label className="block font-bold text-emerald-900 mb-1">Preferred Date</label>
                    <input
                      required
                      type="date"
                      value={viewingDate}
                      onChange={(e) => setViewingDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-emerald-900 mb-1">Preferred Time</label>
                    <input
                      required
                      type="time"
                      value={viewingTime}
                      onChange={(e) => setViewingTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-emerald-900 mb-1">Note to Agent</label>
                    <input
                      value={viewingNotes}
                      onChange={(e) => setViewingNotes(e.target.value)}
                      placeholder="e.g. Bringing partner along"
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-xs"
                  >
                    Request Viewing
                  </button>
                </form>
              )}
            </div>
          </section>
        ) : (
          <section className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 text-center space-y-2">
            <Lock className="w-7 h-7 text-slate-400 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-700">
              Full Property Address, Access Notes &amp; Viewing Booking Locked
            </h3>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">
              {!account
                ? 'Create your account above and submit the required verification documents to unlock full access to this property.'
                : `Submit the remaining ${checklistProgress.totalRequired - checklistProgress.submittedCount} required document(s) above to unlock immediate access.`}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
