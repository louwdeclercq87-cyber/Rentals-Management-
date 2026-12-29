import React, { useEffect, useState, useCallback } from 'react';
import {
  CalendarDays, ChevronLeft, ChevronRight, Plus, CheckCircle2, Flame, Sun, Snowflake,
  Clock, MapPin, Phone, UserPlus, ArrowRight, FileCheck2, ExternalLink, Download, Copy, Check, Link2,
} from 'lucide-react';
import { apiFetch, formatZAR, getActiveUserId } from '../../api.ts';
import { Modal, StatusBadge } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Lead, PropertyViewing, Property } from '../../types.ts';

interface LeadsApiData {
  leads: Lead[];
  viewings: PropertyViewing[];
  stats: {
    totalLeads: number;
    activeLeads: number;
    totalShowingsCompleted: number;
    upcomingShowings: number;
    hotProspects: number;
    coldLeads?: number;
    conversionRate: number;
  };
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatGCalDateTime(viewingDate: string, addMinutes = 0): string {
  const cleaned = viewingDate.trim();
  const datePart = cleaned.slice(0, 10);
  const timePart = cleaned.length >= 16 ? cleaned.slice(11, 16) : '10:00';
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 12) - 1, d || 7, hh || 10, (mm || 0) + addMinutes, 0));
  return `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}00`;
}

function buildGoogleCalendarUrl(
  params: {
    lead_name: string;
    lead_phone?: string;
    lead_email?: string;
    lead_source?: string;
    property_name: string;
    unit_number?: string | null;
    street_address?: string;
    suburb?: string;
    city?: string;
    viewing_date: string;
    feedback?: string;
    follow_up_action?: string;
  },
  googleEmail?: string
): string {
  const start = formatGCalDateTime(params.viewing_date, 0);
  const end = formatGCalDateTime(params.viewing_date, 45);
  const title = `Property Viewing: ${params.property_name}${params.unit_number ? ` (${params.unit_number})` : ''} — ${params.lead_name}`;
  const location = [params.street_address, params.suburb, params.city, 'South Africa'].filter(Boolean).join(', ');
  const details = [
    `Prospect: ${params.lead_name}`,
    params.lead_phone ? `Phone: ${params.lead_phone}` : '',
    params.lead_email ? `Email: ${params.lead_email}` : '',
    params.lead_source ? `Source: ${params.lead_source}` : '',
    params.feedback ? `Notes: ${params.feedback}` : '',
    params.follow_up_action ? `Next Step: ${params.follow_up_action}` : '',
    'Managed via PropPulse SA Viewing Calendar',
  ]
    .filter(Boolean)
    .join('\n');

  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    ctz: 'Africa/Johannesburg',
    location,
    details,
  });
  if (googleEmail && googleEmail.trim()) {
    query.set('authuser', googleEmail.trim());
  }
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export function ViewingCalendarView({ onNavigate }: { onNavigate?: (view: string) => void }) {
  const { showToast, refreshBadges } = useAuth();
  const [data, setData] = useState<LeadsApiData | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);

  // Anchor default calendar to Dec 2026 (where seeded portfolio & upcoming viewings live)
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(11); // 0-indexed: 11 = December
  const [selectedDate, setSelectedDate] = useState('2026-12-07');

  // Google Calendar sync state (persisted in localStorage)
  const [showGoogleSyncModal, setShowGoogleSyncModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState(() => localStorage.getItem('proppulse_gcal_email') || '');
  const [autoOpenGCal, setAutoOpenGCal] = useState(() => localStorage.getItem('proppulse_gcal_auto_open') === '1');
  const [copiedFeedUrl, setCopiedFeedUrl] = useState(false);

  // Schedule modal state
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<'new_prospect' | 'existing_lead'>('new_prospect');
  const [scheduleForm, setScheduleForm] = useState({
    lead_id: '',
    prospect_name: '',
    prospect_phone: '',
    prospect_email: '',
    prospect_source: 'Property24',
    unit_id: '',
    date: '2026-12-07',
    time: '14:00',
    feedback: '',
    follow_up_action: '',
    open_in_google_calendar: false,
  });

  // Complete viewing -> Add to Leads & Viewings modal state
  const [completingViewing, setCompletingViewing] = useState<PropertyViewing | null>(null);
  const [completeForm, setCompleteForm] = useState({
    attendance: 'Attended' as 'Attended' | 'No-Show' | 'Cancelled',
    temperature: 'Hot' as 'Hot' | 'Warm' | 'Cold',
    feedback: '',
    follow_up_action: '',
    next_follow_up: '2026-12-10',
    create_application: false,
  });

  const loadData = useCallback(async () => {
    const [lRes, pRes] = await Promise.all([
      apiFetch<LeadsApiData>('/api/leads'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setData(lRes);
    setProperties(pRes.properties);

    const allUnits = pRes.properties.flatMap((p) => p.units);
    if (allUnits.length > 0 && !scheduleForm.unit_id) {
      const vacant = allUnits.find((u) => u.status !== 'Occupied') || allUnits[0];
      setScheduleForm((prev) => ({ ...prev, unit_id: String(vacant.id) }));
    }
    if (lRes.leads.length > 0 && !scheduleForm.lead_id) {
      setScheduleForm((prev) => ({ ...prev, lead_id: String(lRes.leads[0].id) }));
    }
  }, [scheduleForm.unit_id, scheduleForm.lead_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allUnits = properties.flatMap((p) =>
    p.units.map((u) => ({
      ...u,
      property_name: p.name,
      street_address: p.street_address,
      suburb: p.suburb,
      city: p.city,
    }))
  );

  function prevMonth() {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  function openScheduleForDate(dateStr: string) {
    setSelectedDate(dateStr);
    setScheduleForm((prev) => ({
      ...prev,
      date: dateStr,
      prospect_name: '',
      prospect_phone: '',
      prospect_email: '',
      feedback: '',
      follow_up_action: '',
      open_in_google_calendar: autoOpenGCal,
    }));
    setScheduleMode('new_prospect');
    setShowScheduleModal(true);
  }

  function handleSaveGoogleSyncPrefs(e: React.FormEvent) {
    e.preventDefault();
    localStorage.setItem('proppulse_gcal_email', googleEmail.trim());
    localStorage.setItem('proppulse_gcal_auto_open', autoOpenGCal ? '1' : '0');
    showToast(
      googleEmail.trim()
        ? `Google Calendar linked to ${googleEmail.trim()}.`
        : 'Google Calendar sync preferences saved.'
    );
    setShowGoogleSyncModal(false);
  }

  function handleCopyFeedUrl() {
    const feedUrl = `${window.location.origin}/api/leads/calendar.ics`;
    navigator.clipboard.writeText(feedUrl).then(() => {
      setCopiedFeedUrl(true);
      showToast('Live iCalendar (.ics) feed URL copied!');
      setTimeout(() => setCopiedFeedUrl(false), 2500);
    });
  }

  async function handleDownloadCalendar() {
    const userId = getActiveUserId();
    const headers = new Headers();
    if (userId !== null) headers.set('X-User-Id', String(userId));
    const res = await fetch('/api/leads/calendar.ics?download=1', { headers });
    if (!res.ok) {
      showToast('Could not download the viewing calendar.', 'error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'proppulse-viewings.ics';
    link.click();
    URL.revokeObjectURL(url);
  }

  function openCompleteModal(v: PropertyViewing) {
    setCompletingViewing(v);
    setCompleteForm({
      attendance: 'Attended',
      temperature: 'Hot',
      feedback: v.feedback || '',
      follow_up_action: v.follow_up_action || '',
      next_follow_up: '2026-12-11',
      create_application: false,
    });
  }

  async function handleStartApplicationFromViewing(v: PropertyViewing) {
    try {
      const res = await apiFetch<{ applicationId: number; alreadyLinked: boolean }>(
        `/api/leads/viewings/${v.id}/create-application`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      showToast(
        res.alreadyLinked
          ? `Opening existing linked application for ${v.lead_name}.`
          : `Linked Rental Application created for ${v.lead_name}!`
      );
      await loadData();
      await refreshBadges();
      if (onNavigate) onNavigate('applications');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to start application', 'error');
    }
  }

  async function handleScheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload =
        scheduleMode === 'existing_lead'
          ? {
              lead_id: Number(scheduleForm.lead_id),
              unit_id: Number(scheduleForm.unit_id),
              viewing_date: `${scheduleForm.date} ${scheduleForm.time}`,
              status: 'Scheduled',
              interest_level: 'Pending',
              feedback: scheduleForm.feedback,
              follow_up_action: scheduleForm.follow_up_action,
            }
          : {
              prospect_name: scheduleForm.prospect_name,
              prospect_phone: scheduleForm.prospect_phone,
              prospect_email: scheduleForm.prospect_email,
              prospect_source: scheduleForm.prospect_source,
              unit_id: Number(scheduleForm.unit_id),
              viewing_date: `${scheduleForm.date} ${scheduleForm.time}`,
              status: 'Scheduled',
              interest_level: 'Pending',
              feedback: scheduleForm.feedback,
              follow_up_action: scheduleForm.follow_up_action,
            };

      await apiFetch('/api/leads/viewings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (scheduleForm.open_in_google_calendar) {
        const selectedUnit = allUnits.find((u) => String(u.id) === String(scheduleForm.unit_id));
        const selectedLead = data?.leads.find((l) => String(l.id) === String(scheduleForm.lead_id));
        const gcalUrl = buildGoogleCalendarUrl(
          {
            lead_name:
              scheduleMode === 'existing_lead'
                ? selectedLead?.full_name || 'Prospect'
                : scheduleForm.prospect_name,
            lead_phone:
              scheduleMode === 'existing_lead' ? selectedLead?.phone : scheduleForm.prospect_phone,
            lead_email:
              scheduleMode === 'existing_lead' ? selectedLead?.email : scheduleForm.prospect_email,
            lead_source:
              scheduleMode === 'existing_lead' ? selectedLead?.source : scheduleForm.prospect_source,
            property_name: selectedUnit?.property_name || 'Residential Property',
            unit_number: selectedUnit?.unit_number || null,
            street_address: selectedUnit?.street_address,
            suburb: selectedUnit?.suburb,
            city: selectedUnit?.city,
            viewing_date: `${scheduleForm.date} ${scheduleForm.time}`,
            feedback: scheduleForm.feedback,
            follow_up_action: scheduleForm.follow_up_action,
          },
          googleEmail
        );
        window.open(gcalUrl, '_blank', 'noopener,noreferrer');
      }

      showToast(`Viewing scheduled on ${scheduleForm.date} at ${scheduleForm.time}.`);
      setShowScheduleModal(false);
      setSelectedDate(scheduleForm.date);
      await loadData();
      await refreshBadges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to schedule viewing', 'error');
    }
  }

  async function handleCompleteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!completingViewing) return;
    try {
      const res = await apiFetch<{ createdNewLead: boolean; temperature: string; applicationId?: number | null }>(
        `/api/leads/viewings/${completingViewing.id}/complete`,
        {
          method: 'POST',
          body: JSON.stringify(completeForm),
        }
      );
      if (res.applicationId && completeForm.create_application) {
        showToast(`Viewing completed & linked Rental Application created for "${completingViewing.lead_name}"!`);
      } else {
        showToast(
          res.createdNewLead
            ? `Viewing completed! "${completingViewing.lead_name}" added to Leads & Viewings as a ${res.temperature} Lead.`
            : `Viewing completed & "${completingViewing.lead_name}" updated to ${res.temperature} Lead.`
        );
      }
      setCompletingViewing(null);
      await loadData();
      await refreshBadges();
      if (res.applicationId && completeForm.create_application && onNavigate) {
        onNavigate('applications');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to complete viewing', 'error');
    }
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading viewing calendar...</div>;
  }

  const { leads, viewings, stats } = data;

  // Map viewings by YYYY-MM-DD
  const byDate = new Map<string, PropertyViewing[]>();
  for (const v of viewings) {
    const dKey = v.viewing_date.slice(0, 10);
    if (!byDate.has(dKey)) byDate.set(dKey, []);
    byDate.get(dKey)!.push(v);
  }
  for (const [, arr] of byDate) {
    arr.sort((a, b) => a.viewing_date.localeCompare(b.viewing_date));
  }

  // Build calendar grid (Monday-first)
  const firstDayOfMonth = new Date(Date.UTC(year, month, 1));
  const startOffset = (firstDayOfMonth.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const calendarCells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    if (dayNum < 1 || dayNum > daysInMonth) {
      calendarCells.push({ dateStr: null, dayNum: null });
    } else {
      calendarCells.push({
        dateStr: `${year}-${pad2(month + 1)}-${pad2(dayNum)}`,
        dayNum,
      });
    }
  }

  const selectedDayViewings = byDate.get(selectedDate) || [];
  const upcomingQueue = viewings
    .filter((v) => v.status === 'Scheduled')
    .sort((a, b) => a.viewing_date.localeCompare(b.viewing_date));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Agent Viewing Calendar</h2>
          <p className="text-sm text-slate-500">
            Schedule property viewings on any date. When a viewing finishes, mark it complete to automatically add the prospect to <strong>Leads & Viewings</strong> as a <strong>Hot</strong>, <strong>Warm</strong>, or <strong>Cold</strong> lead.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowGoogleSyncModal(true)}
            className="px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Link2 className="w-4 h-4 text-indigo-600" />
            Google Calendar
            {googleEmail.trim() && <span className="w-2 h-2 rounded-full bg-emerald-500" title={`Linked: ${googleEmail}`} />}
          </button>
          {onNavigate && (
            <button
              onClick={() => onNavigate('leads')}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5"
            >
              Leads & Viewings ({stats.totalLeads}) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => openScheduleForDate(selectedDate)}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Schedule Viewing
          </button>
        </div>
      </div>

      {/* Main Calendar + Day Agenda Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Monthly Calendar Grid */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-3">
              <CalendarDays className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-extrabold text-slate-900">
                {MONTH_NAMES[month]} {year}
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setYear(2026);
                  setMonth(11);
                  setSelectedDate('2026-12-07');
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
              >
                Today (Dec 7)
              </button>
              <button onClick={prevMonth} className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100" aria-label="Previous month">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={nextMonth} className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100" aria-label="Next month">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2.5 text-center">{d}</div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="min-h-[104px] bg-slate-50/40" />;
              }
              const items = byDate.get(cell.dateStr) || [];
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === '2026-12-07';

              return (
                <div
                  key={cell.dateStr}
                  onClick={() => setSelectedDate(cell.dateStr!)}
                  className={`min-h-[104px] p-1.5 cursor-pointer transition-colors flex flex-col ${
                    isSelected ? 'bg-emerald-50/70 ring-2 ring-inset ring-emerald-500' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1 px-1">
                    <span
                      className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? 'bg-emerald-600 text-white'
                          : isSelected
                          ? 'text-emerald-900'
                          : 'text-slate-700'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    <button
                      type="button"
                      title={`Schedule on ${cell.dateStr}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openScheduleForDate(cell.dateStr!);
                      }}
                      className="opacity-0 hover:opacity-100 focus:opacity-100 p-0.5 rounded text-slate-400 hover:text-emerald-700 hover:bg-emerald-100 transition-opacity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 overflow-hidden">
                    {items.slice(0, 3).map((v) => {
                      const pillCls =
                        v.status === 'Scheduled'
                          ? 'bg-indigo-100 text-indigo-900 border-indigo-200'
                          : v.interest_level === 'Hot'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                          : v.interest_level === 'Cold' || v.status === 'No-Show'
                          ? 'bg-sky-100 text-sky-900 border-sky-200'
                          : 'bg-amber-100 text-amber-900 border-amber-200';
                      const timePart = v.viewing_date.slice(11, 16) || '';
                      return (
                        <div
                          key={v.id}
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold truncate ${pillCls}`}
                          title={`${timePart} ${v.lead_name} — ${v.property_name} ${v.unit_number || ''} (${v.status})`}
                        >
                          {timePart && <span className="opacity-75 mr-1">{timePart}</span>}
                          {v.lead_name.split(' ')[0]}
                        </div>
                      );
                    })}
                    {items.length > 3 && (
                      <p className="text-[10px] font-bold text-slate-500 px-1">+{items.length - 3} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-indigo-400" /> Scheduled Viewing</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Completed — Hot Lead</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-amber-400" /> Completed — Warm Lead</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-sky-400" /> Completed — Cold Lead</span>
          </div>
        </div>

        {/* Right Side: Selected Day Agenda & Upcoming Queue */}
        <div className="xl:col-span-4 space-y-5">
          {/* Selected Date Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Selected Date</p>
                <h3 className="text-base font-extrabold text-slate-900">{selectedDate}</h3>
              </div>
              <button
                onClick={() => openScheduleForDate(selectedDate)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Slot
              </button>
            </div>

            {selectedDayViewings.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                <p>No viewings scheduled on {selectedDate}.</p>
                <button
                  onClick={() => openScheduleForDate(selectedDate)}
                  className="mt-2 text-emerald-700 font-bold hover:underline"
                >
                  + Schedule a viewing for this day
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayViewings.map((v) => (
                  <div key={v.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-sm text-slate-900">{v.lead_name}</p>
                        <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" /> {v.viewing_date.slice(11, 16) || 'TBD'} • {v.lead_source}
                        </p>
                      </div>
                      <StatusBadge value={v.status} />
                    </div>

                    <p className="text-slate-700 font-semibold flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {v.property_name}{v.unit_number ? ` — ${v.unit_number}` : ''}
                    </p>
                    {v.lead_phone && (
                      <p className="text-slate-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {v.lead_phone}
                      </p>
                    )}
                    {v.feedback && <p className="text-slate-600 italic">"{v.feedback}"</p>}

                    {v.status === 'Scheduled' ? (
                      <div className="space-y-1.5 pt-1">
                        <button
                          onClick={() => openCompleteModal(v)}
                          className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Complete Viewing & Rate Lead
                        </button>
                        <a
                          href={buildGoogleCalendarUrl(v, googleEmail)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold flex items-center justify-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-indigo-600" />
                          Add to Google Calendar
                        </a>
                        {(v.linked_application_id || v.application_id) && onNavigate && (
                          <button
                            onClick={() => onNavigate('applications')}
                            className="w-full py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold flex items-center justify-center gap-1.5"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Linked App: {v.application_stage || 'Active'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-slate-500">
                            {v.is_linked_lead ? 'In Leads & Viewings' : 'Logged'}
                          </span>
                          <StatusBadge value={v.interest_level} />
                        </div>
                        {(v.linked_application_id || v.application_id) ? (
                          <button
                            onClick={() => onNavigate && onNavigate('applications')}
                            className="w-full py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold flex items-center justify-center gap-1.5"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Linked Application ({v.application_stage || 'In Pipeline'})
                          </button>
                        ) : v.status === 'Attended' ? (
                          <button
                            onClick={() => handleStartApplicationFromViewing(v)}
                            className="w-full py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-1.5"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Start Rental Application
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Upcoming Scheduled Viewings Queue */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              Upcoming Scheduled Viewings ({upcomingQueue.length})
            </h3>
            {upcomingQueue.length === 0 ? (
              <p className="text-xs text-slate-500">All scheduled viewings have been completed!</p>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto">
                {upcomingQueue.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => setSelectedDate(v.viewing_date.slice(0, 10))}
                    className="p-3 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 cursor-pointer transition-colors text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{v.lead_name}</p>
                      <p className="text-slate-500 truncate">{v.unit_number ? `${v.unit_number}, ` : ''}{v.property_name}</p>
                      <p className="text-[11px] font-semibold text-indigo-700 mt-0.5">{v.viewing_date}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openCompleteModal(v);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                    >
                      Complete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SCHEDULE VIEWING MODAL */}
      <Modal
        open={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Property Viewing"
        subtitle="Book a slot on your calendar. New prospects are automatically added to Leads & Viewings once completed."
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4 text-sm">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setScheduleMode('new_prospect')}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                scheduleMode === 'new_prospect' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> New Prospect
            </button>
            <button
              type="button"
              onClick={() => setScheduleMode('existing_lead')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                scheduleMode === 'existing_lead' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Existing Lead ({leads.length})
            </button>
          </div>

          {scheduleMode === 'new_prospect' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Prospect Full Name *</label>
                  <input
                    required
                    value={scheduleForm.prospect_name}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, prospect_name: e.target.value })}
                    placeholder="e.g. Bianca Kruger"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Lead Source</label>
                  <select
                    value={scheduleForm.prospect_source}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, prospect_source: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    <option>Property24</option>
                    <option>Private Property</option>
                    <option>WhatsApp / Direct</option>
                    <option>Website</option>
                    <option>Referral</option>
                    <option>Walk-In</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Phone *</label>
                  <input
                    required
                    value={scheduleForm.prospect_phone}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, prospect_phone: e.target.value })}
                    placeholder="+27 82 ..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={scheduleForm.prospect_email}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, prospect_email: e.target.value })}
                    placeholder="name@email.co.za"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Select Existing Lead *</label>
              <select
                required
                value={scheduleForm.lead_id}
                onChange={(e) => setScheduleForm({ ...scheduleForm, lead_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              >
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name} ({l.temperature} • {l.phone || l.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Property & Unit *</label>
            <select
              required
              value={scheduleForm.unit_id}
              onChange={(e) => setScheduleForm({ ...scheduleForm, unit_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            >
              {allUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.property_name} — {u.unit_number} ({formatZAR(u.market_rent)} • {u.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Viewing Date *</label>
              <input
                required
                type="date"
                value={scheduleForm.date}
                onChange={(e) => setScheduleForm({ ...scheduleForm, date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Time *</label>
              <input
                required
                type="time"
                value={scheduleForm.time}
                onChange={(e) => setScheduleForm({ ...scheduleForm, time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Viewing Notes / Gate Access</label>
            <input
              value={scheduleForm.feedback}
              onChange={(e) => setScheduleForm({ ...scheduleForm, feedback: e.target.value })}
              placeholder="e.g. Meet at main security desk, bring spare keys..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 cursor-pointer text-xs text-indigo-950 font-semibold">
            <input
              type="checkbox"
              checked={scheduleForm.open_in_google_calendar}
              onChange={(e) => setScheduleForm({ ...scheduleForm, open_in_google_calendar: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600"
            />
            Also open &amp; save this viewing in Google Calendar
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowScheduleModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              Add to Calendar
            </button>
          </div>
        </form>
      </Modal>

      {/* COMPLETE VIEWING & RATE HOT/WARM/COLD LEAD MODAL */}
      <Modal
        open={Boolean(completingViewing)}
        onClose={() => setCompletingViewing(null)}
        title="Complete Viewing & Classify Lead"
        subtitle={
          completingViewing
            ? `${completingViewing.lead_name} • ${completingViewing.property_name}${completingViewing.unit_number ? ` — ${completingViewing.unit_number}` : ''}`
            : ''
        }
      >
        {completingViewing && (
          <form onSubmit={handleCompleteSubmit} className="space-y-4 text-sm">
            {!completingViewing.is_linked_lead && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                Saving this completed viewing will automatically add <strong>{completingViewing.lead_name}</strong> to <strong>Leads & Viewings</strong> with the lead temperature you select below.
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Lead Temperature (Hot / Warm / Cold) *</label>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCompleteForm({ ...completeForm, temperature: 'Hot' })}
                  className={`py-3 px-3 rounded-xl border-2 text-xs font-extrabold flex flex-col items-center gap-1 transition-all ${
                    completeForm.temperature === 'Hot'
                      ? 'border-rose-500 bg-rose-50 text-rose-800 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Flame className="w-5 h-5 text-rose-500" />
                  Hot Lead
                </button>
                <button
                  type="button"
                  onClick={() => setCompleteForm({ ...completeForm, temperature: 'Warm' })}
                  className={`py-3 px-3 rounded-xl border-2 text-xs font-extrabold flex flex-col items-center gap-1 transition-all ${
                    completeForm.temperature === 'Warm'
                      ? 'border-amber-500 bg-amber-50 text-amber-800 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Sun className="w-5 h-5 text-amber-500" />
                  Warm Lead
                </button>
                <button
                  type="button"
                  onClick={() => setCompleteForm({ ...completeForm, temperature: 'Cold' })}
                  className={`py-3 px-3 rounded-xl border-2 text-xs font-extrabold flex flex-col items-center gap-1 transition-all ${
                    completeForm.temperature === 'Cold'
                      ? 'border-sky-500 bg-sky-50 text-sky-800 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Snowflake className="w-5 h-5 text-sky-500" />
                  Cold Lead
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Attendance Outcome</label>
                <select
                  value={completeForm.attendance}
                  onChange={(e) =>
                    setCompleteForm({
                      ...completeForm,
                      attendance: e.target.value as 'Attended' | 'No-Show' | 'Cancelled',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  <option value="Attended">Attended (Property Shown)</option>
                  <option value="No-Show">No-Show</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Next Follow-Up Date</label>
                <input
                  type="date"
                  value={completeForm.next_follow_up}
                  onChange={(e) => setCompleteForm({ ...completeForm, next_follow_up: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Prospect Feedback After Viewing</label>
              <textarea
                rows={3}
                value={completeForm.feedback}
                onChange={(e) => setCompleteForm({ ...completeForm, feedback: e.target.value })}
                placeholder="e.g. Loved the kitchen and balcony; sending FICA docs tomorrow..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Next Action</label>
              <input
                value={completeForm.follow_up_action}
                onChange={(e) => setCompleteForm({ ...completeForm, follow_up_action: e.target.value })}
                placeholder="e.g. Send application pack & TPN consent form"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            {completeForm.attendance === 'Attended' && !(completingViewing.linked_application_id || completingViewing.application_id) && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/80 border border-indigo-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={completeForm.create_application}
                  onChange={(e) => setCompleteForm({ ...completeForm, create_application: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-indigo-950 leading-relaxed">
                  <strong>Immediately create linked Rental Application</strong> — pre-fills FICA & TPN screening with this viewer&apos;s details and links it directly to this viewing.
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCompletingViewing(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
                Complete & Save to Leads & Viewings
              </button>
            </div>
          </form>
        )}
      </Modal>
      {/* GOOGLE CALENDAR SYNC MODAL */}
      <Modal
        open={showGoogleSyncModal}
        onClose={() => setShowGoogleSyncModal(false)}
        title="Link with Google Calendar"
        subtitle="Sync your PropPulse SA property viewings to Google Calendar in one click or bulk-import via .ics."
      >
        <div className="space-y-5 text-sm">
          {/* Option 1: Connected Google Account & Auto-Open */}
          <form onSubmit={handleSaveGoogleSyncPrefs} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              1. Connect Your Google Calendar Account
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Google Account Email (Optional)</label>
              <input
                type="email"
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="e.g. annelize@gmail.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Used to target the right Google Calendar account when clicking <strong>Add to Google Calendar</strong> on any viewing.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoOpenGCal}
                onChange={(e) => setAutoOpenGCal(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Default to opening Google Calendar whenever I schedule a new viewing
            </label>
            <div className="flex justify-end">
              <button type="submit" className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">
                Save Google Calendar Settings
              </button>
            </div>
          </form>

          {/* Option 2: Bulk Import (.ics) into Google Calendar */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
              2. Import All {viewings.length} Viewings into Google Calendar (.ics)
            </p>
            <p className="text-xs text-emerald-900/80">
              Download your full Viewing Calendar file with property addresses, prospect phone numbers, and SAST times, then upload it directly in Google Calendar Settings.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => { void handleDownloadCalendar(); }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" /> Download .ics Calendar File
              </button>
              <a
                href={`https://calendar.google.com/calendar/r/settings/export${googleEmail.trim() ? `?authuser=${encodeURIComponent(googleEmail.trim())}` : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Google Calendar Import
              </a>
            </div>
          </div>

          {/* Option 3: Live iCalendar Feed URL */}
          <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-900">
              3. Live Subscription Feed URL (From URL)
            </p>
            <p className="text-xs text-indigo-900/80">
              In Google Calendar, go to <strong>Other calendars (+) → From URL</strong> and paste this feed URL (works for Apple Calendar &amp; Outlook locally, and Google Calendar once hosted on a public URL):
            </p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={`${window.location.origin}/api/leads/calendar.ics`}
                className="flex-1 px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-mono text-slate-700"
              />
              <button
                type="button"
                onClick={handleCopyFeedUrl}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedFeedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedFeedUrl ? 'Copied' : 'Copy URL'}
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
