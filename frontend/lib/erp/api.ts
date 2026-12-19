'use client';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
const TOKEN_KEY = 'quarrydex_erp_token';

export class ErpApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const erpToken = {
  get: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

type Query = Record<string, string | number | boolean | undefined | null>;

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const qs = query
    ? Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const token = erpToken.get();
  let res: Response;
  try {
    res = await fetch(`${API}/erp${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ErpApiError('Cannot reach the server. Check that the backend is running.', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      erpToken.clear();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/erp/login')) {
        window.location.href = '/erp/login';
      }
    }
    const msg = Array.isArray(json?.message) ? json.message.join('; ') : json?.message;
    throw new ErpApiError(msg || `Request failed (${res.status})`, res.status);
  }
  return (json?.data !== undefined ? json.data : json) as T;
}

export const erp = {
  get: <T,>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T,>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
};

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
