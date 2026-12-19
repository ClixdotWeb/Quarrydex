'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ACTIONS, useHotkeys, useKeymap } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { Kbd, Loading } from './ui';

/** Actions this user may use in the active company. */
export function useVisibleActions() {
  const { me, can } = useErp();
  const bt = me?.activeCompany?.businessType ?? undefined;
  return ACTIONS.filter((a) => can(a.permission) && (!a.businessTypes || (bt && a.businessTypes.includes(bt))));
}

/** Every /erp page: login gate and the Tally-style shortcuts (F4–F9, Alt+F7, Alt+letters). */
export function ErpShell({ children }: { children: React.ReactNode }) {
  const { me, loading } = useErp();
  const router = useRouter();
  const pathname = usePathname();
  const keymap = useKeymap();
  const actions = useVisibleActions();
  const isLogin = pathname === '/erp/login';

  useEffect(() => {
    if (!loading && !me && !isLogin) router.replace('/erp/login');
  }, [loading, me, isLogin, router]);

  const bindings: Record<string, () => void> = {};
  for (const a of actions) {
    const combo = keymap[a.id];
    if (combo) bindings[combo] = () => router.push(a.href);
  }
  bindings['Alt+H'] = () => router.push('/erp');
  useHotkeys(bindings, !!me && !isLogin);

  if (isLogin) return <>{children}</>;
  if (loading || !me) return <Loading label="Opening accounts…" />;

  return <div className="mx-auto max-w-7xl">{children}</div>;
}

export { Kbd };
