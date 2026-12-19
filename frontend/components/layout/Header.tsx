'use client';

import { Building2, ChevronDown, KeyRound, LogOut, Moon, Plus, Search, Sun } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';
import { useErp } from '@/lib/erp/session';
import { useTheme } from '@/lib/theme-provider';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  COMPANY_ADMIN: 'Company Admin',
  ACCOUNTANT: 'Accountant',
  OPERATOR: 'Operator',
};

/** Top bar: search, the real company (super admin can switch), new sale, light/dark, the logged-in user. */
export function Header({ onOpenCommand }: { onOpenCommand: () => void }) {
  const { me, can, logout, switchCompany, devUsers, loginAs } = useErp();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [companyOpen, setCompanyOpen] = React.useState(false);
  const [userOpen, setUserOpen] = React.useState(false);
  if (!me) return null;

  const company = me.activeCompany;
  const isSuper = me.user.role === 'SUPER_ADMIN';
  const dark = theme !== 'light' && theme !== 'warm';

  return (
    <header className="flex h-20 flex-shrink-0 items-center justify-between gap-3 border-b border-black/[0.05] bg-white px-4 dark:border-white/[0.06] dark:bg-[#121316] md:px-6 print:hidden">
      <button
        onClick={onOpenCommand}
        className="flex h-10 w-full max-w-xs items-center gap-2 rounded-full border border-black/[0.06] bg-[#f4f5f8] px-4 text-sm text-zinc-400 hover:bg-zinc-200/60 dark:border-white/[0.08] dark:bg-zinc-900"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Search screens…</span>
        <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:bg-zinc-800">Ctrl K</kbd>
      </button>

      <div className="flex items-center gap-2">
        {/* Company */}
        <div className="relative">
          <button
            disabled={!isSuper}
            onClick={() => setCompanyOpen((o) => !o)}
            className="flex h-10 items-center gap-2 rounded-full border border-black/[0.06] bg-[#f4f5f8] px-4 text-sm font-bold text-zinc-800 enabled:hover:bg-zinc-200/60 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
            aria-haspopup={isSuper ? 'listbox' : undefined}
            aria-expanded={companyOpen}
            title={isSuper ? 'Switch company' : undefined}
          >
            <Building2 className="h-4 w-4 text-zinc-500" />
            {company?.name}
            <span className="hidden text-[11px] font-medium text-zinc-400 lg:inline">{company?.businessType === 'WASHING_PLANT' ? 'Washing plant' : 'Quarry & plant'}</span>
            {isSuper && <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {companyOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setCompanyOpen(false)} />
              <ul role="listbox" className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-black/[0.06] bg-white p-1.5 shadow-2xl dark:border-white/[0.08] dark:bg-zinc-900">
                {me.companies.map((c) => (
                  <li key={c.id}>
                    <button
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[#f4f5f8] dark:hover:bg-zinc-800 ${c.id === company?.id ? 'font-bold' : ''}`}
                      onClick={async () => {
                        setCompanyOpen(false);
                        if (c.id !== company?.id) {
                          await switchCompany(c.id);
                          router.push('/erp');
                        }
                      }}
                    >
                      {c.name}
                      <span className="text-[10px] text-zinc-400">{c.businessType === 'WASHING_PLANT' ? 'Washing plant' : 'Quarry & plant'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {can('vouchers.write') && (
          <Link
            href="/erp/sales"
            className="flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-br from-[#FF6B4A] to-[#FF4522] px-4 text-sm font-bold text-white shadow-md shadow-[#FF5A36]/25 hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> <span className="hidden sm:inline">New Sale</span>
            <span className="hidden font-mono text-[10px] opacity-80 md:inline">F8</span>
          </Link>
        )}

        <button
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          title={dark ? 'Light mode' : 'Dark mode'}
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* User */}
        <div className="relative">
          <button
            onClick={() => setUserOpen((o) => !o)}
            className="flex h-10 items-center gap-2 rounded-full border border-black/[0.06] bg-white py-1 pl-1 pr-3 hover:bg-[#f4f5f8] dark:border-white/[0.08] dark:bg-zinc-900"
            aria-haspopup="menu"
            aria-expanded={userOpen}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white dark:bg-white dark:text-zinc-900">
              {me.user.fullName.slice(0, 1).toUpperCase()}
            </span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block text-xs font-bold text-zinc-900 dark:text-white">{me.user.fullName}</span>
              <span className="block text-[10px] text-zinc-400">{ROLE_LABEL[me.user.role]}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          </button>
          {userOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUserOpen(false)} />
              <div role="menu" className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-black/[0.06] bg-white p-1.5 shadow-2xl dark:border-white/[0.08] dark:bg-zinc-900">
                <div className="px-3 py-2 text-xs text-zinc-400">
                  Logged in as <span className="font-semibold text-zinc-700 dark:text-zinc-200">{me.user.username}</span>
                </div>
                {devUsers && devUsers.length > 0 && (
                  <div className="mb-1 border-b border-black/[0.06] pb-1 dark:border-white/[0.08]">
                    <div className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-amber-600">Switch user (development)</div>
                    <div className="max-h-80 overflow-y-auto">
                      {devUsers.map((u) => (
                        <button
                          key={u.username}
                          role="menuitem"
                          disabled={u.username === me.user.username}
                          onClick={async () => {
                            setUserOpen(false);
                            await loginAs(u.username);
                            router.push('/erp');
                          }}
                          className="flex w-full flex-col items-start rounded-xl px-3 py-1.5 text-left text-xs hover:bg-[#f4f5f8] disabled:bg-[#f4f5f8] disabled:opacity-100 dark:hover:bg-zinc-800 dark:disabled:bg-zinc-800"
                        >
                          <span className="font-semibold">
                            {u.fullName}
                            {u.username === me.user.username && <span className="ml-1.5 text-[10px] font-normal text-emerald-600">● current</span>}
                          </span>
                          <span className="text-[10px] text-zinc-400">
                            {u.role === 'SUPER_ADMIN' ? 'Both companies' : u.company} · {ROLE_LABEL[u.role]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <Link role="menuitem" href="/erp/settings" onClick={() => setUserOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-[#f4f5f8] dark:hover:bg-zinc-800">
                  <KeyRound className="h-4 w-4" /> Change password
                </Link>
                <button role="menuitem" onClick={logout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
                  <LogOut className="h-4 w-4" /> Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
