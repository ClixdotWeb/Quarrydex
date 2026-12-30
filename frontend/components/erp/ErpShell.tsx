'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useErp } from '@/lib/erp/session';
import { Kbd, Loading } from './ui';

export { useVisibleActions } from './GlobalHotkeys';

/** Every /erp page: login gate. The shortcuts live in GlobalHotkeys (AppShell), so they work on every page. */
export function ErpShell({ children }: { children: React.ReactNode }) {
  const { me, loading } = useErp();
  const router = useRouter();
  const pathname = usePathname();
  const isLogin = pathname === '/erp/login';

  useEffect(() => {
    if (!loading && !me && !isLogin) router.replace('/erp/login');
  }, [loading, me, isLogin, router]);

  if (isLogin) return <>{children}</>;
  if (loading || !me) return <Loading label="Opening accounts…" />;
  return <div className="mx-auto max-w-7xl">{children}</div>;
}

export { Kbd };
