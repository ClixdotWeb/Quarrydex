'use client';

import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useErp } from '@/lib/erp/session';
import { CommandPalette } from './CommandPalette';
import { Header } from './Header';
import { InsideNav } from './InsideNav';
import { GlobalHotkeys } from '@/components/erp/GlobalHotkeys';
import { Sidebar, useNavGroups } from './Sidebar';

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
  // Groups and links this user may open: Alt+n goes to the group's first link the user is allowed to see (QD-028).
  const groups = useNavGroups();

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
      // Alt+1 … Alt+9: jump to a sidebar group (its first link this user may open)
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const target = groups.find((g) => g.num === Number(e.key));
        const href = target && (target.items.some((i) => i.href === target.defaultHref) ? target.defaultHref : target.items[0]?.href);
        if (href) {
          e.preventDefault();
          router.push(href);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router, me, groups]);

  if (isLogin) return <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11]">{children}</div>;
  if (!me) return <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11]" />;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground antialiased">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#f4f5f8] dark:bg-[#0e0e11]">
        <Header onOpenCommand={() => setCommandOpen(true)} />
        <InsideNav />
        <main className="flex-1 overflow-y-auto p-4 transition-all md:p-6 lg:p-8 print:overflow-visible print:p-0">{children}</main>
      </div>
      <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
      <GlobalHotkeys />
    </div>
  );
}
