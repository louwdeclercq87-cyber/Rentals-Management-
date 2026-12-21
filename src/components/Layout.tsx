import React, { useState, useEffect } from 'react';
import {
  Building2, LayoutDashboard, Home, UserPlus, FileText, Wallet, Wrench,
  ClipboardCheck, Users, MessageSquare, LogOut, RotateCcw, Menu, X, ChevronDown, Eye, CalendarDays,
  Landmark, Settings, Briefcase, Megaphone, Search, ArrowLeft, ShieldCheck, Bell, CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export function Layout({
  activeView,
  onNavigate,
  children,
}: {
  activeView: string;
  onNavigate: (view: string) => void;
  children: React.ReactNode;
}) {
  const { user, personas, badges, agencySupervisor, inspectAgent, returnToAgency, logout, resetDemoData } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const seenKey = user ? `proppulse_seen_badges_${user.id}` : '';
  const [seenBadges, setSeenBadges] = useState<Record<string, number>>(() => {
    if (!user) return {};
    try {
      const raw = sessionStorage.getItem(`proppulse_seen_badges_${user.id}`);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (!seenKey) return;
    try {
      sessionStorage.setItem(seenKey, JSON.stringify(seenBadges));
    } catch {
      // ignore storage errors
    }
  }, [seenKey, seenBadges]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((prev) => !prev);
        setQuickQuery('');
      } else if (e.key === 'Escape') {
        setQuickOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!user) return null;

  const roleTheme =
    user.role === 'agency'
      ? {
          portalTitle: 'Agency Principal Portal',
          badgeCls: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
          activeNav: 'bg-violet-600 text-white shadow-sm',
          accentDot: 'bg-violet-400',
        }
      : user.role === 'agent'
      ? {
          portalTitle: 'Managing Agent Portal',
          badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          activeNav: 'bg-emerald-600 text-white shadow-sm',
          accentDot: 'bg-emerald-400',
        }
      : user.role === 'landlord'
      ? {
          portalTitle: 'Landlord Owner Portal',
          badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          activeNav: 'bg-amber-600 text-white shadow-sm',
          accentDot: 'bg-amber-400',
        }
      : {
          portalTitle: 'Tenant Portal',
          badgeCls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
          activeNav: 'bg-indigo-600 text-white shadow-sm',
          accentDot: 'bg-indigo-400',
        };

  const navItems: NavItem[] =
    user.role === 'agency'
      ? [
          { id: 'dashboard', label: 'Agency Executive Hub', icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'team', label: 'Agents & Commission Splits', icon: <Briefcase className="w-4 h-4" /> },
          { id: 'trust', label: 'Trust Audit & Revenue', icon: <Landmark className="w-4 h-4" /> },
          { id: 'settings', label: 'Agency Settings & PPRA', icon: <Settings className="w-4 h-4" /> },
          { id: 'properties', label: 'All Properties & Units', icon: <Home className="w-4 h-4" /> },
          { id: 'work', label: 'Agent Work Showcase', icon: <Briefcase className="w-4 h-4" /> },
          { id: 'financials', label: 'Rent Roll & Payouts', icon: <Wallet className="w-4 h-4" />, badge: badges.unpaidInvoices },
          { id: 'calendar', label: 'Agency Viewing Calendar', icon: <CalendarDays className="w-4 h-4" />, badge: badges.upcomingViewings },
          { id: 'leads', label: 'All Leads & Showings', icon: <Eye className="w-4 h-4" />, badge: badges.activeLeads },
          { id: 'marketing', label: 'Marketing & Socials', icon: <Megaphone className="w-4 h-4" /> },
          { id: 'forms', label: 'Agency Forms Database', icon: <FileText className="w-4 h-4" /> },
        ]
      : user.role === 'agent'
      ? [
          { id: 'dashboard', label: 'Command Center', icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'properties', label: 'Properties & Units', icon: <Home className="w-4 h-4" /> },
          { id: 'work', label: 'My Work & Showcase', icon: <Briefcase className="w-4 h-4" /> },
          { id: 'marketing', label: 'Marketing & Socials', icon: <Megaphone className="w-4 h-4" /> },
          { id: 'calendar', label: 'Viewing Calendar', icon: <CalendarDays className="w-4 h-4" />, badge: badges.upcomingViewings },
          { id: 'leads', label: 'Leads & Viewings', icon: <Eye className="w-4 h-4" />, badge: badges.activeLeads },
          { id: 'applications', label: 'Applications', icon: <UserPlus className="w-4 h-4" />, badge: badges.pendingApplications },
          { id: 'leases', label: 'Leases & Trust', icon: <FileText className="w-4 h-4" /> },
          { id: 'financials', label: 'Financials & Payouts', icon: <Wallet className="w-4 h-4" />, badge: badges.unpaidInvoices },
          { id: 'maintenance', label: 'Maintenance & Vendors', icon: <Wrench className="w-4 h-4" />, badge: badges.pendingMaintenanceApprovals },
          { id: 'inspections', label: 'Inspections', icon: <ClipboardCheck className="w-4 h-4" />, badge: badges.unsignedInspections },
          { id: 'people', label: 'Landlords & Tenants', icon: <Users className="w-4 h-4" /> },
          { id: 'forms', label: 'Forms Vault & Library', icon: <FileText className="w-4 h-4" /> },
          { id: 'comms', label: 'Messages & Vault', icon: <MessageSquare className="w-4 h-4" />, badge: badges.unreadMessages },
        ]
      : user.role === 'landlord'
      ? [
          { id: 'dashboard', label: 'Owner Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'properties', label: 'My Properties & Units', icon: <Home className="w-4 h-4" />, badge: badges.pendingApplications },
          { id: 'financials', label: 'Statements & Payouts', icon: <Wallet className="w-4 h-4" /> },
          { id: 'maintenance', label: 'Maintenance Approvals', icon: <Wrench className="w-4 h-4" />, badge: badges.pendingMaintenanceApprovals },
          { id: 'comms', label: 'Inspections, Docs & Chat', icon: <MessageSquare className="w-4 h-4" />, badge: badges.unreadMessages },
        ]
      : [
          { id: 'dashboard', label: 'My Home Hub', icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'financials', label: 'Rent & Payments', icon: <Wallet className="w-4 h-4" />, badge: badges.unpaidInvoices },
          { id: 'maintenance', label: 'Maintenance Requests', icon: <Wrench className="w-4 h-4" /> },
          { id: 'leases', label: 'My Lease & Inspections', icon: <ClipboardCheck className="w-4 h-4" />, badge: badges.unsignedInspections },
          { id: 'comms', label: 'Messages & Documents', icon: <MessageSquare className="w-4 h-4" />, badge: badges.unreadMessages },
        ];

  function getUnreadBadgeCount(item: NavItem): number {
    const total = item.badge || 0;
    const seen = seenBadges[item.id] || 0;
    return Math.max(0, total - seen);
  }

  function dismissBadge(itemId: string, currentCount?: number) {
    const count = currentCount ?? navItems.find((n) => n.id === itemId)?.badge ?? 0;
    if (count > 0) {
      setSeenBadges((prev) => ({ ...prev, [itemId]: Math.max(prev[itemId] || 0, count) }));
    }
  }

  function handleNavClick(itemId: string) {
    dismissBadge(itemId);
    onNavigate(itemId);
    setMobileOpen(false);
    setNotifOpen(false);
  }

  // Also clear badge automatically if user navigates to a section via dashboard card
  useEffect(() => {
    if (activeView === 'dashboard') return;
    const target = navItems.find((n) => n.id === activeView);
    if (target && (target.badge || 0) > (seenBadges[activeView] || 0)) {
      setSeenBadges((prev) => ({ ...prev, [activeView]: target.badge || 0 }));
    }
  }, [activeView, badges]);

  const activeNotifications = navItems
    .map((item) => ({ item, count: getUnreadBadgeCount(item) }))
    .filter((entry) => entry.count > 0);
  const totalUnreadNotifications = activeNotifications.reduce((s, e) => s + e.count, 0);

  function markAllNotificationsRead() {
    const next: Record<string, number> = { ...seenBadges };
    for (const item of navItems) {
      if (item.badge && item.badge > 0) {
        next[item.id] = item.badge;
      }
    }
    setSeenBadges(next);
    setNotifOpen(false);
  }

  async function handleReset() {
    if (!confirm('Reset all demo data back to the initial seeded South African portfolio?')) return;
    setResetting(true);
    try {
      setSeenBadges({});
      if (seenKey) sessionStorage.removeItem(seenKey);
      await resetDemoData();
      onNavigate('dashboard');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-950 text-slate-200 flex flex-col border-r border-slate-800 transform transition-transform lg:translate-x-0 lg:static no-print ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">PropPulse SA</h1>
              <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleTheme.badgeCls}`}>
                {roleTheme.portalTitle}
              </span>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeView === item.id;
            const unreadCount = getUnreadBadgeCount(item);
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active ? roleTheme.activeNav : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {unreadCount > 0 && (
                  <span
                    className="px-2 py-0.5 text-[11px] font-extrabold rounded-full bg-rose-500 text-white shadow-xs"
                    title={`${unreadCount} unread notification(s) — click to view`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {user.avatar_initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {(user.role === 'agent' || user.role === 'agency') && (
              <button
                onClick={handleReset}
                disabled={resetting}
                title="Reset demo database"
                className="flex-1 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 font-medium flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
            )}
            <button
              onClick={logout}
              className="flex-1 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-950 border border-slate-800 hover:border-rose-900 text-xs text-slate-300 hover:text-rose-200 font-medium flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Agency Principal Oversight Banner — ONLY visible when Principal drilled down into an Agent */}
        {agencySupervisor && user.role === 'agent' && (
          <div className="bg-violet-950 text-violet-50 border-b border-violet-800 px-4 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-300 shrink-0" />
              <span>
                <strong>Agency Principal Oversight ({agencySupervisor.name}):</strong> Viewing <strong>{user.name}</strong>’s Agent Dashboard
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  aria-label="Inspect another agent"
                  value={user.id}
                  onChange={async (e) => {
                    await inspectAgent(Number(e.target.value));
                    onNavigate('dashboard');
                  }}
                  className="appearance-none pl-3 pr-8 py-1.5 rounded-lg bg-violet-900 hover:bg-violet-800 border border-violet-700 text-xs font-bold text-white cursor-pointer"
                >
                  {personas.filter((p) => p.role === 'agent').map((a) => (
                    <option key={a.id} value={a.id}>
                      Agent: {a.name} ({a.property_count} props)
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-violet-300 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await returnToAgency();
                  onNavigate('dashboard');
                }}
                className="px-3 py-1.5 rounded-lg bg-white text-violet-950 hover:bg-violet-100 font-extrabold inline-flex items-center gap-1.5 shadow-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Agency Dashboard
              </button>
            </div>
          </div>
        )}

        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 lg:px-8 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${roleTheme.accentDot}`} />
              <span className="text-sm font-bold text-slate-800 hidden sm:inline">
                {navItems.find((n) => n.id === activeView)?.label || 'Dashboard'}
              </span>
            </div>
          </div>

          {/* Role-Locked Top Controls + Dismissible Red Notifications Bell */}
          <div className="flex items-center gap-3">
            {/* Notification Bell with Red Counter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {totalUnreadNotifications > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                    {totalUnreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      Notifications
                      {totalUnreadNotifications > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                          {totalUnreadNotifications}
                        </span>
                      )}
                    </span>
                    {totalUnreadNotifications > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Clear all
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {activeNotifications.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500">
                        All caught up — no unread notifications.
                      </div>
                    ) : (
                      activeNotifications.map(({ item, count }) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.id)}
                          className="w-full px-4 py-3 hover:bg-slate-50 flex items-center justify-between gap-3 text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">{item.label}</p>
                              <p className="text-[11px] text-slate-500">
                                {count} item{count === 1 ? '' : 's'} needing attention — click to open
                              </p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold shrink-0">
                            {count}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setQuickOpen(true);
                setQuickQuery('');
              }}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-500 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick jump...</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white border border-slate-200 rounded text-slate-500">Ctrl K</kbd>
            </button>
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs">
              <span className={`w-2 h-2 rounded-full ${roleTheme.accentDot}`} />
              <span className="font-bold text-slate-800">{user.name}</span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-600 font-semibold capitalize">
                {user.role === 'agency' ? 'Agency Principal' : user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Ctrl+K Quick Jump Palette */}
      {quickOpen && (
        <div
          onClick={() => setQuickOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-950/50 backdrop-blur-[2px] no-print"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={user.role === 'agency' ? 'Jump to module or open an agent dashboard...' : 'Jump to a section in your portal...'}
                className="flex-1 text-sm text-slate-900 focus:outline-none"
              />
              <button onClick={() => setQuickOpen(false)} className="text-xs text-slate-400 hover:text-slate-700 font-semibold">ESC</button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1 text-xs">
              <p className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Portal Sections</p>
              {navItems
                .filter((n) => n.label.toLowerCase().includes(quickQuery.toLowerCase()))
                .map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      handleNavClick(n.id);
                      setQuickOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-left font-semibold text-slate-800"
                  >
                    <span className="flex items-center gap-2">{n.icon} {n.label}</span>
                    {activeView === n.id && <span className="text-[10px] text-emerald-700 font-bold">Current</span>}
                  </button>
                ))}
              {(user.role === 'agency' || agencySupervisor) && (
                <>
                  <p className="px-2.5 pt-2 text-[10px] font-bold uppercase tracking-wider text-violet-500">Agency Agents (Open Agent Dashboard)</p>
                  {personas
                    .filter((p) => p.role === 'agent' && `${p.name} ${p.entity_name}`.toLowerCase().includes(quickQuery.toLowerCase()))
                    .map((p) => (
                      <button
                        key={p.id}
                        onClick={async () => {
                          await inspectAgent(p.id);
                          onNavigate('dashboard');
                          setQuickOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-violet-50 flex items-center justify-between text-left"
                      >
                        <span className="font-semibold text-slate-800">{p.name} <span className="text-slate-400 font-normal">({p.property_count} props)</span></span>
                        <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-violet-100 text-violet-700">Agent</span>
                      </button>
                    ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
