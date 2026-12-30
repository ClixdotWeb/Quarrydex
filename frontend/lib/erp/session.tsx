'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearOldToken, erp } from './api';

export type ErpRole = 'SUPER_ADMIN' | 'COMPANY_ADMIN' | 'ACCOUNTANT' | 'OPERATOR';
export type Permission =
  | 'masters.read'
  | 'masters.write'
  | 'production.write'
  | 'production.read'
  | 'vouchers.read'
  | 'vouchers.write'
  | 'reports.financial'
  | 'users.manage'
  | 'accounts.admin'
  | 'audit.read';

export interface Company {
  id: string;
  name: string;
  code: string;
  businessType: 'QUARRY_PLANT' | 'WASHING_PLANT' | null;
}

export interface Me {
  user: { id: string; username: string; fullName: string; role: ErpRole };
  permissions: Permission[];
  activeCompany: Company | null;
  companies: Company[];
}

interface Ctx {
  me: Me | null;
  loading: boolean;
  can: (p: Permission) => boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  switchCompany: (companyId: string) => Promise<void>;
  /** Bumps whenever the active company changes, so pages refetch. */
  companyVersion: number;
  /** Development login (backend ERP_DEV_LOGIN=1): users to pick from; null when switched off. */
  devUsers: DevUser[] | null;
  loginAs: (username: string) => Promise<void>;
}

export interface DevUser {
  username: string;
  fullName: string;
  role: ErpRole;
  company: string;
}

const SessionCtx = createContext<Ctx | null>(null);

export function ErpSessionProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [companyVersion, setCompanyVersion] = useState(0);
  const [devUsers, setDevUsers] = useState<DevUser[] | null>(null);

  // The user list only exists while the backend runs with ERP_DEV_LOGIN=1 (404 otherwise).
  useEffect(() => {
    erp
      .get<DevUser[]>('/auth/dev-users')
      .then(setDevUsers)
      .catch(() => setDevUsers(null));
  }, []);

  useEffect(() => {
    // The session cookie is httpOnly, so ask the server who is logged in (401 = nobody).
    clearOldToken();
    erp
      .get<Me>('/auth/me')
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const r = await erp.post<Me & { accessToken: string }>('/auth/login', { username, password });
    setMe({ user: r.user, permissions: r.permissions, activeCompany: r.activeCompany, companies: r.companies });
  }, []);

  const loginAs = useCallback(async (username: string) => {
    const r = await erp.post<Me & { accessToken: string }>('/auth/dev-login', { username });
    setMe({ user: r.user, permissions: r.permissions, activeCompany: r.activeCompany, companies: r.companies });
    setCompanyVersion((v) => v + 1);
  }, []);

  const logout = useCallback(() => {
    // Clear the httpOnly cookie on the server, then go to the login page.
    erp
      .post('/auth/logout')
      .catch(() => undefined)
      .finally(() => {
        setMe(null);
        window.location.href = '/erp/login';
      });
  }, []);

  const switchCompany = useCallback(async (companyId: string) => {
    const r = await erp.post<Me & { accessToken: string }>('/auth/switch-company', { companyId });
    setMe({ user: r.user, permissions: r.permissions, activeCompany: r.activeCompany, companies: r.companies });
    setCompanyVersion((v) => v + 1);
  }, []);

  const can = useCallback((p: Permission) => !!me?.permissions.includes(p), [me]);

  return (
    <SessionCtx.Provider value={{ me, loading, can, login, logout, switchCompany, companyVersion, devUsers, loginAs }}>
      {children}
    </SessionCtx.Provider>
  );
}

export function useErp() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useErp outside ErpSessionProvider');
  return c;
}
