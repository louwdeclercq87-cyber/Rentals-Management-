let activeUserId: number | null = null;

export function setActiveUserId(userId: number | null): void {
  activeUserId = userId;
}

export function getActiveUserId(): number | null {
  return activeUserId;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (activeUserId !== null) {
    headers.set('X-User-Id', String(activeUserId));
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatZAR(amount: number | null | undefined): string {
  const val = Number(amount || 0);
  const formatted = Math.abs(val).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${val < 0 ? '-R ' : 'R '}${formatted}`;
}

export function formatDateSA(iso: string | null | undefined): string {
  if (!iso) return '—';
  const clean = iso.slice(0, 10);
  const dt = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatPeriod(period: string): string {
  if (!period || !period.includes('-')) return period;
  const [y, m] = period.split('-');
  const dt = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  return dt.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
