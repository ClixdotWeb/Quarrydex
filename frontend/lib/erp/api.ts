'use client';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
/** Old builds kept the token here; it is removed on load (the session is now an httpOnly cookie). */
const OLD_TOKEN_KEY = 'quarrydex_erp_token';

export class ErpApiError extends Error {
  constructor(
    message: string,
    public status: number,
    /** Business warnings the user must confirm (HTTP 409 with errors.warnings). */
    public warnings?: string[],
  ) {
    super(message);
  }
}

/** Forget any token an older version left in localStorage (page scripts must not hold the session). */
export const clearOldToken = () => {
  if (typeof window !== 'undefined') localStorage.removeItem(OLD_TOKEN_KEY);
};

type Query = Record<string, string | number | boolean | undefined | null>;

async function request<T>(method: string, path: string, body?: unknown, query?: Query, extraHeaders?: Record<string, string>): Promise<T> {
  const qs = query
    ? Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  let res: Response;
  try {
    // The session is an httpOnly cookie the browser sends itself (credentials: 'include'); page scripts never see
    // it. X-Requested-With proves the request comes from this app (the backend's CSRF check).
    res = await fetch(`${API}/erp${path}${qs ? `?${qs}` : ''}`, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QuarryDex', ...(extraHeaders ?? {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ErpApiError('Cannot reach the server. Check that the backend is running.', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/erp/login')) {
        window.location.href = '/erp/login';
      }
    }
    const msg = Array.isArray(json?.message) ? json.message.join('; ') : json?.message;
    const warnings = Array.isArray(json?.errors?.warnings) ? (json.errors.warnings as string[]) : undefined;
    throw new ErpApiError(res.status === 423 ? `Locked: ${msg}` : msg || `Request failed (${res.status})`, res.status, warnings);
  }
  return (json?.data !== undefined ? json.data : json) as T;
}

export const erp = {
  get: <T,>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T,>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  /**
   * Saves an entry safely: the same Idempotency-Key is sent on every retry of one form (double click,
   * network retry → one voucher), and business warnings (negative cash, duplicate bill, production cost not
   * booked) are shown to the user; if they confirm, the entry is sent again with confirmWarnings.
   */
  save: async <T,>(path: string, body: Record<string, unknown>, idemKey: string): Promise<T> => {
    const send = (confirmWarnings: boolean) => request<T>('POST', path, confirmWarnings ? { ...body, confirmWarnings: true } : body, undefined, { 'Idempotency-Key': idemKey });
    try {
      return await send(false);
    } catch (e) {
      if (e instanceof ErpApiError && e.status === 409 && e.warnings?.length) {
        const list = e.warnings.map((w) => `• ${w}`).join('\n');
        if (typeof window !== 'undefined' && window.confirm(`Please check:\n\n${list}\n\nSave anyway?`)) return send(true);
        throw new ErpApiError('Not saved.', 409);
      }
      throw e;
    }
  },
};

/** A fresh key for one entry form (new one after each successful save). */
export const newIdemKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
