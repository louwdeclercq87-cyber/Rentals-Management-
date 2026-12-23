import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, setActiveSessionToken } from '../api.ts';
import type { User, UserRole, PersonaSummary, AgencySummary, PortalBadges } from '../types.ts';

interface ToastItem {
  id: number;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  user: User | null;
  personas: PersonaSummary[];
  agencies: AgencySummary[];
  badges: PortalBadges;
  loading: boolean;
  login: (email: string, password: string, expectedRole?: UserRole, expectedAgencyId?: number) => Promise<void>;
  establishSession: (token: string) => Promise<void>;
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

const SESSION_KEY = 'proppulse_session';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [personas, setPersonas] = useState<PersonaSummary[]>([]);
  const [agencies, setAgencies] = useState<AgencySummary[]>([]);
  const [badges, setBadges] = useState<PortalBadges>(EMPTY_BADGES);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, variant: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const loadPersonas = useCallback(async () => {
    const res = await apiFetch<{ personas: PersonaSummary[]; agencies?: AgencySummary[] }>('/api/auth/personas');
    setPersonas(res.personas);
    if (res.agencies) setAgencies(res.agencies);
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

  const establishSession = useCallback(async (token: string) => {
    setActiveSessionToken(token);
    localStorage.setItem(SESSION_KEY, token);
    localStorage.removeItem('proppulse_user_id');
    const res = await apiFetch<{ user: User; badges: PortalBadges }>('/api/auth/me');
    setUser(res.user);
    setBadges(res.badges);
  }, []);

  const login = useCallback(async (email: string, password: string, expectedRole?: UserRole, expectedAgencyId?: number) => {
    const res = await apiFetch<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, expectedRole, expectedAgencyId }),
    });
    await establishSession(res.token);
    showToast(`Signed in as ${res.user.name}`, 'success');
  }, [establishSession, showToast]);

  const logout = useCallback(() => {
    if (user) {
      sessionStorage.removeItem(`proppulse_seen_badges_${user.id}`);
    }
    void apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setActiveSessionToken(null);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem('proppulse_user_id');
    setUser(null);
    setBadges(EMPTY_BADGES);
  }, [user]);

  const resetDemoData = useCallback(async () => {
    await apiFetch('/api/auth/reset-demo', { method: 'POST' });
    await loadPersonas();
    setActiveSessionToken(null);
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
    setBadges(EMPTY_BADGES);
    showToast('Demo database reset to clean South African portfolio.', 'info');
  }, [loadPersonas, showToast]);

  useEffect(() => {
    (async () => {
      try {
        await loadPersonas();
        const savedToken = localStorage.getItem(SESSION_KEY);
        localStorage.removeItem('proppulse_user_id');
        if (savedToken) {
          await establishSession(savedToken);
        }
      } catch {
        setActiveSessionToken(null);
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('proppulse_user_id');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadPersonas, establishSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        personas,
        agencies,
        badges,
        loading,
        login,
        establishSession,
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
