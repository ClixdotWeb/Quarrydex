'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useErp } from '@/lib/erp/session';
import { CommandPalette } from './CommandPalette';
import { Header } from './Header';
import { InsideNav } from './InsideNav';
import { NAV_GROUPS, NOT_CONNECTED_YET, Sidebar } from './Sidebar';

/**
 * Main layout. Only the login card is shown until the user logs in; after that:
 * sidebar + header + sub-navigation around every page.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [commandOpen, setCommandOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { me, loading } = useErp();
  const isLogin = pathname === '/erp/login';

  // Every page needs a login.
  useEffect(() => {
    if (!loading && !me && !isLogin) router.replace('/erp/login');
  }, [loading, me, isLogin, router]);

  useEffect(() => {
    if (!me) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }
      // Alt+1 … Alt+9: jump to a sidebar group
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const target = NAV_GROUPS.find((g) => g.num === Number(e.key));
        if (target) {
          e.preventDefault();
          router.push(target.defaultHref);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router, me]);

  if (isLogin) return <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11]">{children}</div>;
  if (!me) return <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11]" />;

  const pending = NOT_CONNECTED_YET[pathname];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground antialiased">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#f4f5f8] dark:bg-[#0e0e11]">
        <Header onOpenCommand={() => setCommandOpen(true)} />
        <InsideNav />
        {pending && (
          <div role="status" className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200 md:px-6 print:hidden">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
            <span>
              <strong>Not connected yet:</strong> this screen still shows sample figures and does not save. It is being connected to the real database.
            </span>
            {pending.real && (
              <Link href={pending.real.href} className="font-bold underline underline-offset-2">
                Enter real data in {pending.real.name} →
              </Link>
            )}
          </div>
        )}
        <main className="flex-1 overflow-y-auto p-4 transition-all md:p-6 lg:p-8 print:overflow-visible print:p-0">{children}</main>
      </div>
      <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}
