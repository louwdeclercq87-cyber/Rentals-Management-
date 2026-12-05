import React, { useState } from 'react';
import {
  Building2, LayoutDashboard, Home, UserPlus, FileText, Wallet, Wrench,
  ClipboardCheck, Users, MessageSquare, LogOut, RotateCcw, Menu, X, ChevronDown,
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
  const { user, personas, badges, switchPersona, logout, resetDemoData } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  if (!user) return null;

  const roleTheme =
    user.role === 'agent'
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
    user.role === 'agent'
      ? [
          { id: 'dashboard', label: 'Command Center', icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'properties', label: 'Properties & COCs', icon: <Home className="w-4 h-4" /> },
          { id: 'applications', label: 'Applications', icon: <UserPlus className="w-4 h-4" />, badge: badges.pendingApplications },
          { id: 'leases', label: 'Leases & Trust', icon: <FileText className="w-4 h-4" /> },
          { id: 'financials', label: 'Financials & Payouts', icon: <Wallet className="w-4 h-4" />, badge: badges.unpaidInvoices },
          { id: 'maintenance', label: 'Maintenance & Vendors', icon: <Wrench className="w-4 h-4" />, badge: badges.pendingMaintenanceApprovals },
          { id: 'inspections', label: 'Inspections', icon: <ClipboardCheck className="w-4 h-4" />, badge: badges.unsignedInspections },
          { id: 'people', label: 'Landlords & Tenants', icon: <Users className="w-4 h-4" /> },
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

  async function handleReset() {
    if (!confirm('Reset all demo data back to the initial seeded South African portfolio?')) return;
    setResetting(true);
    try {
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
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active ? roleTheme.activeNav : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                      active ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {item.badge}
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
            {user.role === 'agent' && (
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

          {/* Instant Portal Persona Switcher */}
          <div className="flex items-center gap-3">
            <div className="relative flex items-center">
              <label htmlFor="persona-switcher" className="text-xs font-semibold text-slate-500 mr-2 hidden md:inline">
                Switch Portal View:
              </label>
              <div className="relative">
                <select
                  id="persona-switcher"
                  value={user.id}
                  onChange={async (e) => {
                    await switchPersona(Number(e.target.value));
                    onNavigate('dashboard');
                  }}
                  className="appearance-none pl-3.5 pr-9 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <optgroup label="Managing Agent">
                    {personas.filter((p) => p.role === 'agent').map((p) => (
                      <option key={p.id} value={p.id}>
                        Agent: {p.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Landlords (Owners)">
                    {personas.filter((p) => p.role === 'landlord').map((p) => (
                      <option key={p.id} value={p.id}>
                        Landlord: {p.name} ({p.entity_name})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Tenants">
                    {personas.filter((p) => p.role === 'tenant').map((p) => (
                      <option key={p.id} value={p.id}>
                        Tenant: {p.name} {p.active_unit_label ? `— ${p.active_unit_label}` : ''}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
