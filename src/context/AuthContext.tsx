import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, setActiveUserId } from '../api.ts';
import type { User, PersonaSummary, PortalBadges } from '../types.ts';

interface ToastItem {
  id: number;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  user: User | null;
  personas: PersonaSummary[];
  badges: PortalBadges;
  loading: boolean;
  agencySupervisor: { id: number; name: string } | null;
  login: (email: string, password: string) => Promise<void>;
  switchPersona: (userId: number) => Promise<void>;
  inspectAgent: (agentId: number) => Promise<void>;
  returnToAgency: () => Promise<void>;
  logout: () => void;
  refreshBadges: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  showToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

const EMPTY_BADGES: PortalBadges = {
  unreadMessages: 0,
  pendingMaintenanceApprovals: 0,
  unpaidInvoices: 0,
  unsignedInspections: 0,
  pendingApplications: 0,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [personas, setPersonas] = useState<PersonaSummary[]>([]);
  const [badges, setBadges] = useState<PortalBadges>(EMPTY_BADGES);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [agencySupervisor, setAgencySupervisor] = useState<{ id: number; name: string } | null>(() => {
    try {
      const raw = sessionStorage.getItem('proppulse_agency_supervisor');
      return raw ? (JSON.parse(raw) as { id: number; name: string }) : null;
    } catch {
      return null;
    }
  });

  const showToast = useCallback((message: string, variant: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const loadPersonas = useCallback(async () => {
    const res = await apiFetch<{ personas: PersonaSummary[] }>('/api/auth/personas');
    setPersonas(res.personas);
  }, []);

  const refreshBadges = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ user: User; badges: PortalBadges }>('/api/auth/me');
      setUser(res.user);
      setBadges(res.badges);
    } catch {
      // ignore background refresh error
    }
  }, [user]);

  const switchPersona = useCallback(async (userId: number) => {
    sessionStorage.removeItem('proppulse_agency_supervisor');
    setAgencySupervisor(null);
    setActiveUserId(userId);
    localStorage.setItem('proppulse_user_id', String(userId));
    const res = await apiFetch<{ user: User; badges: PortalBadges }>('/api/auth/me');
    setUser(res.user);
    setBadges(res.badges);
  }, []);

  const inspectAgent = useCallback(async (agentId: number) => {
    const supervisor =
      user && user.role === 'agency'
        ? { id: user.id, name: user.name }
        : agencySupervisor;
    if (!supervisor) return;
    sessionStorage.setItem('proppulse_agency_supervisor', JSON.stringify(supervisor));
    setAgencySupervisor(supervisor);
    setActiveUserId(agentId);
    localStorage.setItem('proppulse_user_id', String(agentId));
    const res = await apiFetch<{ user: User; badges: PortalBadges }>('/api/auth/me');
    setUser(res.user);
    setBadges(res.badges);
    showToast(`Opened ${res.user.name}'s Agent Dashboard (Agency Oversight)`, 'info');
  }, [user, agencySupervisor, showToast]);

  const returnToAgency = useCallback(async () => {
    if (!agencySupervisor) return;
    const agencyId = agencySupervisor.id;
    sessionStorage.removeItem('proppulse_agency_supervisor');
    setAgencySupervisor(null);
    setActiveUserId(agencyId);
    localStorage.setItem('proppulse_user_id', String(agencyId));
    const res = await apiFetch<{ user: User; badges: PortalBadges }>('/api/auth/me');
    setUser(res.user);
    setBadges(res.badges);
    showToast('Returned to Agency Principal Dashboard', 'info');
  }, [agencySupervisor, showToast]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await switchPersona(res.user.id);
    showToast(`Signed in as ${res.user.name}`, 'success');
  }, [switchPersona, showToast]);

  const logout = useCallback(() => {
    if (user) {
      sessionStorage.removeItem(`proppulse_seen_badges_${user.id}`);
    }
    sessionStorage.removeItem('proppulse_agency_supervisor');
    setAgencySupervisor(null);
    setActiveUserId(null);
    localStorage.removeItem('proppulse_user_id');
    setUser(null);
    setBadges(EMPTY_BADGES);
  }, [user]);

  const resetDemoData = useCallback(async () => {
    await apiFetch('/api/auth/reset-demo', { method: 'POST' });
    await loadPersonas();
    await switchPersona(1);
    showToast('Demo database reset to clean South African portfolio.', 'info');
  }, [loadPersonas, switchPersona, showToast]);

  useEffect(() => {
    (async () => {
      try {
        await loadPersonas();
        const savedId = localStorage.getItem('proppulse_user_id');
        if (savedId) {
          setActiveUserId(Number(savedId));
          const res = await apiFetch<{ user: User; badges: PortalBadges }>('/api/auth/me');
          setUser(res.user);
          setBadges(res.badges);
        }
      } catch {
        localStorage.removeItem('proppulse_user_id');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadPersonas, switchPersona]);

  return (
    <AuthContext.Provider
      value={{
        user,
        personas,
        badges,
        loading,
        agencySupervisor,
        login,
        switchPersona,
        inspectAgent,
        returnToAgency,
        logout,
        refreshBadges,
        resetDemoData,
        showToast,
      }}
    >
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 no-print pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-lg border text-sm font-medium flex items-center gap-2 transition-all ${
              t.variant === 'error'
                ? 'bg-rose-950 text-rose-50 border-rose-800'
                : t.variant === 'info'
                ? 'bg-slate-900 text-slate-50 border-slate-700'
                : 'bg-emerald-950 text-emerald-50 border-emerald-800'
            }`}
          >
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
