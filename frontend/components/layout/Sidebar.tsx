'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Building2,
  Truck,
  Cog,
  Landmark,
  ShieldCheck,
  Package,
  Boxes,
  FileSpreadsheet,
  Receipt,
  ShoppingCart,
  FileCheck2,
  FileBarChart,
  Wallet,
  TrendingUp,
  BookOpen,
  Activity,
  Scale,
  ChevronRight,
  ChevronLeft,
  ArrowLeftRight,
  HandCoins,
  ReceiptText,
  ShoppingBag,
  Factory,
  ClipboardList,
  Gauge,
  PieChart,
  ListTree,
  Settings2,
  CalendarDays,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useErp } from '@/lib/erp/session';
import type { Permission } from '@/lib/erp/session';
import { useTheme } from '@/lib/theme-provider';
import { motion } from 'framer-motion';

export interface NavSubItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  /** ERP permission needed to see this link (hidden once logged in without it). */
  perm?: Permission;
  /** Shortcut shown next to the link. */
  keys?: string;
}

export interface NavGroup {
  id: string;
  num: number;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultHref: string;
  items: NavSubItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'dashboard',
    num: 1,
    name: 'Dashboard',
    icon: LayoutDashboard,
    defaultHref: '/erp',
    items: [{ name: 'Dashboard', href: '/erp', icon: LayoutDashboard, keys: 'Alt+H' }],
  },
  {
    id: 'members',
    num: 2,
    name: 'Members',
    icon: Users,
    defaultHref: '/members/parties',
    items: [
      { name: 'Employees', href: '/members/employees', icon: UserCheck, perm: 'masters.read' },
      { name: 'Parties', href: '/members/parties', icon: Building2, perm: 'reports.financial' },
      { name: 'Vehicles', href: '/members/vehicles', icon: Truck, perm: 'masters.read' },
      { name: 'Machineries', href: '/members/machineries', icon: Cog, perm: 'masters.read' },
      { name: 'Bank', href: '/members/bank', icon: Landmark, perm: 'reports.financial' },
      { name: 'Ledgers', href: '/erp/masters/ledgers', icon: ListTree, perm: 'masters.read', keys: 'Alt+L' },
    ],
  },
  {
    id: 'office',
    num: 3,
    name: 'Office',
    icon: Building2,
    defaultHref: '/erp/users',
    items: [
      { name: 'Users', href: '/erp/users', icon: ShieldCheck, perm: 'users.manage', keys: 'Alt+U' },
      { name: 'Settings', href: '/erp/settings', icon: Settings2, perm: 'production.read', keys: 'Alt+G' },
    ],
  },
  {
    id: 'particulars',
    num: 4,
    name: 'Particulars',
    icon: Package,
    defaultHref: '/erp/masters/items',
    items: [
      { name: 'Products & Stock Items', href: '/erp/masters/items', icon: Boxes, perm: 'masters.read', keys: 'Alt+I' },
      { name: 'Products (rate & units)', href: '/particulars/products', icon: Package, perm: 'masters.read' },
    ],
  },
  {
    id: 'sale',
    num: 5,
    name: 'Sale',
    icon: FileSpreadsheet,
    defaultHref: '/erp/sales',
    items: [
      { name: 'Sales Invoice', href: '/erp/sales', icon: ReceiptText, perm: 'vouchers.write', keys: 'F8' },
      { name: 'Sale Bill', href: '/sale/bill', icon: Receipt, perm: 'vouchers.read' },
    ],
  },
  {
    id: 'purchase',
    num: 6,
    name: 'Purchase',
    icon: ShoppingCart,
    defaultHref: '/erp/purchase',
    items: [
      { name: 'Purchase', href: '/erp/purchase', icon: ShoppingBag, perm: 'vouchers.write', keys: 'F9' },
      { name: 'Purchase Bill', href: '/purchase/bill', icon: FileCheck2, perm: 'vouchers.read' },
    ],
  },
  {
    id: 'production',
    num: 7,
    name: 'Production',
    icon: Factory,
    defaultHref: '/erp/production',
    items: [
      { name: 'Production Batch', href: '/erp/production', icon: Factory, perm: 'production.write', keys: 'Alt+F7' },
      { name: 'Production Register', href: '/erp/production/register', icon: ClipboardList, perm: 'production.read', keys: 'Alt+R' },
      { name: 'Yield Report', href: '/erp/reports/yield', icon: Gauge, perm: 'production.read', keys: 'Alt+Y' },
      { name: 'Stock Summary', href: '/erp/reports/stock-summary', icon: Boxes, perm: 'production.read', keys: 'Alt+S' },
    ],
  },
  {
    id: 'accounts',
    num: 8,
    name: 'Accounts',
    icon: Wallet,
    defaultHref: '/erp/voucher/payment',
    items: [
      { name: 'Payment', href: '/erp/voucher/payment', icon: HandCoins, perm: 'vouchers.write', keys: 'F5' },
      { name: 'Receipt', href: '/erp/voucher/receipt', icon: Wallet, perm: 'vouchers.write', keys: 'F6' },
      { name: 'Journal', href: '/erp/voucher/journal', icon: BookOpen, perm: 'vouchers.write', keys: 'F7' },
      { name: 'Contra', href: '/erp/voucher/contra', icon: ArrowLeftRight, perm: 'vouchers.write', keys: 'F4' },
      { name: 'Day Book', href: '/erp/daybook', icon: CalendarDays, perm: 'vouchers.read', keys: 'Alt+D' },
      { name: 'Credit Note', href: '/erp/notes/credit', icon: Undo2, perm: 'vouchers.write', keys: 'Ctrl+F8' },
      { name: 'Debit Note', href: '/erp/notes/debit', icon: Redo2, perm: 'vouchers.write', keys: 'Ctrl+F9' },
      { name: 'Notes Register', href: '/erp/notes', icon: ClipboardList, perm: 'vouchers.read' },
      { name: 'Stock Adjustment', href: '/erp/stock-adjustment', icon: Boxes, perm: 'vouchers.write', keys: 'Alt+F8' },
      { name: 'Bank Reconciliation', href: '/erp/bank-reco', icon: Landmark, perm: 'vouchers.read', keys: 'Alt+K' },
      { name: 'Accounts Setup', href: '/erp/accounts', icon: Settings2, perm: 'vouchers.read', keys: 'Alt+F12' },
    ],
  },
  {
    id: 'reports',
    num: 9,
    name: 'Reports',
    icon: FileBarChart,
    defaultHref: '/erp/reports/trial-balance',
    items: [
      { name: 'Cash', href: '/reports/cash', icon: Wallet, perm: 'reports.financial' },
      { name: 'Inc-expenses', href: '/reports/inc-expenses', icon: TrendingUp, perm: 'reports.financial' },
      { name: 'Accounts', href: '/reports/accounts', icon: BookOpen, perm: 'reports.financial' },
      { name: 'Activities', href: '/reports/activities', icon: Activity, perm: 'vouchers.read' },
      { name: 'Trial Balance', href: '/erp/reports/trial-balance', icon: Scale, perm: 'reports.financial', keys: 'Alt+T' },
      { name: 'Balance Sheet', href: '/erp/reports/balance-sheet', icon: Landmark, perm: 'reports.financial', keys: 'Alt+B' },
      { name: 'Profit & Loss', href: '/erp/reports/profit-loss', icon: TrendingUp, perm: 'reports.financial', keys: 'Alt+O' },
      { name: 'Expense Analysis', href: '/erp/reports/expenses', icon: PieChart, perm: 'reports.financial', keys: 'Alt+E' },
      { name: 'Division P&L', href: '/erp/reports/division-pl', icon: PieChart, perm: 'reports.financial', keys: 'Alt+P' },
      { name: 'Outstanding', href: '/erp/reports/outstanding', icon: Receipt, perm: 'reports.financial', keys: 'Alt+Q' },
      { name: 'Cash Flow', href: '/erp/reports/cash-flow', icon: Wallet, perm: 'reports.financial' },
      { name: 'GST Summary', href: '/erp/reports/gst', icon: FileCheck2, perm: 'reports.financial' },
      { name: 'Cost Centre P&L', href: '/erp/reports/cost-centres', icon: Truck, perm: 'reports.financial' },
      { name: 'Production Cost Check', href: '/erp/reports/production-cost', icon: Factory, perm: 'reports.financial' },
      { name: 'Books Health', href: '/erp/reports/books-health', icon: ShieldCheck, perm: 'reports.financial' },
      { name: 'Audit Trail', href: '/erp/reports/audit', icon: Activity, perm: 'audit.read' },
    ],
  },
];


/** The nav href that best matches the path (longest prefix wins, so /erp/production/register ≠ /erp/production). */
export function activeNavHref(pathname: string): string | null {
  let best: string | null = null;
  for (const g of NAV_GROUPS) {
    for (const it of g.items) {
      const match = pathname === it.href || (it.href !== '/' && pathname.startsWith(it.href + '/'));
      if (match && (!best || it.href.length > best.length)) best = it.href;
    }
  }
  return best;
}

/** Groups and links this user may see (ERP links are filtered by ERP permissions once logged in). */
export function useNavGroups(): NavGroup[] {
  const { me, can } = useErp();
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((it) => !it.perm || !me || can(it.perm)) })).filter((g) => g.items.length > 0);
}

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useTheme();
  const groups = useNavGroups();
  const activeHref = activeNavHref(pathname);

  return (
    <aside
      className={`relative flex flex-col border-r border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#121316] transition-all duration-300 select-none z-20 ${
        sidebarCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* 1. BRAND LOGO */}
      <div className="flex h-20 items-center justify-between px-5 border-b border-black/[0.05] dark:border-white/[0.06] flex-shrink-0">
        <Link href="/erp" className="flex items-center gap-3 overflow-hidden group">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF6B4A] to-[#FF4522] text-white shadow-md shadow-[#FF5A36]/25 flex-shrink-0 font-black text-base transition-transform group-hover:scale-105">
            Q
          </div>
          {!sidebarCollapsed && (
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg tracking-tight text-zinc-900 dark:text-white leading-none">
                  QUARRY<span className="text-[#FF5A36] font-bold">DEX</span>
                </span>
              </div>
              <span className="text-[10px] text-zinc-400 font-semibold mt-1 tracking-wider uppercase flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Quarry OS
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* 2. ALL LINKS DIRECTLY VISIBLE - GROUPED IN DEDICATED BLOCKS */}
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-3.5 no-scrollbar">
        {groups.map((group) => {
          return (
            <div key={group.id} className="space-y-1">
              {/* Small Section Header */}
              {!sidebarCollapsed ? (
                <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                  {group.name}
                </div>
              ) : (
                <div className="w-full flex justify-center py-1">
                  <div className="h-0.5 w-5 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                </div>
              )}

              {/* Dedicated Group Container Box */}
              <div
                className={`space-y-0.5 ${
                  !sidebarCollapsed
                    ? 'p-1.5 rounded-2xl bg-[#f8f9fb] dark:bg-zinc-900/40 border border-black/[0.03] dark:border-white/[0.04]'
                    : ''
                }`}
              >
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === activeHref;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={sidebarCollapsed ? `${group.name} → ${item.name}` : undefined}
                      className={`group relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold select-none transition-colors ${
                        isActive
                          ? 'text-white dark:text-zinc-950 font-bold'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                      } ${sidebarCollapsed ? 'justify-center px-0 py-2.5' : ''}`}
                    >
                      {/* Smooth Gliding Active Pill Effect */}
                      {isActive && (
                        <motion.div
                          layoutId="sidebarActivePill"
                          className="absolute inset-0 rounded-xl bg-zinc-950 dark:bg-white shadow-sm"
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 30,
                            mass: 0.8,
                          }}
                        />
                      )}

                      <Icon
                        className={`relative z-10 h-4 w-4 flex-shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                          isActive
                            ? 'text-white dark:text-zinc-950'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <span className="relative z-10 truncate tracking-tight flex-1">
                          {item.name}
                        </span>
                      )}
                      {!sidebarCollapsed && item.keys && (
                        <span className={`relative z-10 font-mono text-[9px] ${isActive ? 'text-zinc-400' : 'text-zinc-400/80'}`}>{item.keys}</span>
                      )}
                      {!sidebarCollapsed && isActive && (
                        <span className="relative z-10 h-1.5 w-1.5 rounded-full bg-[#FF5A36] shadow-sm flex-shrink-0" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. COLLAPSE TOGGLE FOOTER */}
      <div className="px-4 py-3 flex items-center justify-between border-t border-black/[0.05] dark:border-white/[0.06]">
        {!sidebarCollapsed && (
          <div className="text-[10px] text-zinc-400 font-medium">
            Quarry Operating System
          </div>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ml-auto"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>
    </aside>
  );
}
