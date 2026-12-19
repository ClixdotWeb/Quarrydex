'use client';

import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Calendar,
  ChevronRight,
  Factory,
  HandCoins,
  Layers,
  Receipt,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { formatCurrency } from '@/lib/formatters';
import { inr, num, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Dashboard {
  today: string;
  sales?: {
    today: string;
    todayBills: number;
    yesterday: string;
    changePct: string | null;
    monthToDate: string;
    trend: { day: string; amount: string; count: number }[];
    topProducts: { name: string; unit: string; qty: string; amount: string; sharePercent: number }[];
    recent: { id: string; invoiceNumber: string; customerName: string; date: string; amount: string; paidBy: string; status: string }[];
    todayBillsList: {
      id: string;
      invoiceNumber: string;
      customerName: string;
      paidBy: string;
      vehicleNo: string | null;
      amount: string;
      lines: { item: string; unit: string; qty: string; rate: string; amount: string }[];
    }[];
  };
  cash?: Money;
  bank?: Money;
  receivables?: { ledgerId: string; name: string; amount: string }[];
  production?: {
    batchType: string;
    todayBatches: number;
    todayOutput: string;
    monthBatches: number;
    monthOutput: string;
    monthCost: string;
    monthAvgCostPerUnit: string;
    costParts: { label: string; kind: 'material' | 'direct'; qty: string | null; unit: string | null; value: string; perUnit: string }[];
  }[];
}

interface Money {
  balance: string;
  ledgers: number;
  accounts: { ledgerId: string; ledger: string; openingToday: string; inToday: string; outToday: string; balance: string }[];
  today: { voucherId: string; voucherNumber: string; voucherType: string; ledger: string; against: string; narration: string | null; in: string; out: string }[];
}

type Open = 'sales' | 'cash' | 'bank' | null;

const BATCH_LABEL: Record<string, string> = { WASHING: 'Washing', BLASTING: 'Blasting', PLANT_PROCESSING: 'Crusher / Plant' };
const card = 'p-6 bg-white dark:bg-[#151518] border border-black/[0.06] dark:border-white/[0.07] rounded-3xl shadow-sm';
const shortDay = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });

export default function DashboardPage() {
  const { me, can } = useErp();
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [open, setOpen] = useState<Open>(null);
  const [openProd, setOpenProd] = useState<string | null>(null);
  const toggle = (k: Open) => setOpen((o) => (o === k ? null : k));
  const { data, loading, reload } = useData<Dashboard>('/dashboard', { days });
  const financial = can('reports.financial');
  const todayFormatted = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  const s = data?.sales;
  const change = s?.changePct === null || s?.changePct === undefined ? null : num(s.changePct);
  const unitOf = () => (me?.activeCompany?.businessType === 'WASHING_PLANT' ? 'CFT' : 'Load');

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 pb-12">
      {/* 1. Welcome */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white p-4 shadow-sm dark:border-white/[0.07] dark:bg-[#151518] sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-zinc-950 text-sm font-black text-white shadow-sm dark:bg-white dark:text-zinc-950">
            {me?.activeCompany?.name.slice(0, 1)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">Welcome back, {me?.user.fullName.split(' ')[0]}</h1>
              <span className="hidden text-zinc-300 dark:text-zinc-700 sm:inline">•</span>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {me?.activeCompany?.name} · {me?.activeCompany?.businessType === 'WASHING_PLANT' ? 'Washing plant' : 'Quarry & crusher plant'}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              <Calendar className="h-3 w-3" />
              <span>{todayFormatted}</span>
            </div>
          </div>
        </div>
        <button
          onClick={reload}
          disabled={loading}
          className="flex h-9 w-9 items-center justify-center self-start rounded-full border border-black/[0.08] bg-white shadow-sm hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-zinc-900 sm:self-auto"
          title="Refresh"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* 2. Money cards */}
      {financial && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className={`${card} flex flex-col justify-between`}>
            <div>
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Today&apos;s sales</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FFF0EB] text-[#FF5A36] shadow-sm dark:bg-[#FF5A36]/20">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 font-mono text-3xl font-black tracking-tight text-zinc-900 dark:text-white">{formatCurrency(s?.today ?? 0)}</div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {change !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      change >= 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                    }`}
                  >
                    {change >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {change >= 0 ? '+' : ''}
                    {change.toFixed(1)}% vs yesterday
                  </span>
                )}
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{s?.todayBills ?? 0} bills today</span>
              </div>
              <DetailsToggle open={open === 'sales'} onClick={() => toggle('sales')} label="See each bill" />
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-black/[0.05] pt-3 text-xs text-zinc-400 dark:border-white/[0.06] dark:text-zinc-500">
              <span>
                This month: <strong className="font-mono font-bold text-zinc-800 dark:text-zinc-200">{formatCurrency(s?.monthToDate ?? 0)}</strong>
              </span>
              <Link href="/erp/sales" className="group flex items-center gap-0.5 font-semibold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
                New sale <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className={`${card} flex flex-col justify-between`}>
            <div>
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Cash in hand</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800 shadow-sm dark:bg-zinc-800 dark:text-zinc-200">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 font-mono text-3xl font-black tracking-tight text-zinc-900 dark:text-white">{formatCurrency(data?.cash?.balance ?? 0)}</div>
              <div className="mt-2.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">Balance of the Cash ledger as of today</div>
              <DetailsToggle open={open === 'cash'} onClick={() => toggle('cash')} label="How we got this figure" />
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-black/[0.05] pt-3 text-xs text-zinc-400 dark:border-white/[0.06] dark:text-zinc-500">
              <span>Payments &amp; receipts</span>
              <Link href="/erp/daybook" className="group flex items-center gap-0.5 font-semibold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
                Day Book <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-black/20 bg-gradient-to-br from-[#1b1c20] via-[#141517] to-[#0c0d0e] p-6 text-white shadow-md dark:border-white/[0.08]">
            <div className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-full bg-[#FF6B4A]/10 blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Bank accounts</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-white/10">
                  <Building2 className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 font-mono text-3xl font-black tracking-tight">{formatCurrency(data?.bank?.balance ?? 0)}</div>
              <div className="mt-2.5 text-xs font-medium text-zinc-300">
                {data?.bank?.ledgers ?? 0} bank account{data?.bank?.ledgers === 1 ? '' : 's'}
              </div>
              <DetailsToggle open={open === 'bank'} onClick={() => toggle('bank')} label="Each account" dark />
            </div>
            <div className="relative z-10 mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-zinc-400">
              <span className="text-zinc-300">Cash ↔ bank: Contra (F4)</span>
              <Link href="/erp/masters/ledgers" className="flex items-center gap-0.5 font-semibold text-zinc-200 hover:text-white">
                Ledgers <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {financial && open && data && <MoneyDetail kind={open} data={data} onClose={() => setOpen(null)} />}

      {/* 3. Production (washing / blasting / plant) */}
      {can('production.read') && (
        <div className={card}>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Factory className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Production</h3>
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">Today&apos;s output and this month&apos;s average cost per unit (wastage included)</p>
            </div>
            {can('production.write') && (
              <Link href="/erp/production" className="group flex items-center gap-1 text-xs font-bold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
                New batch <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
          {!data?.production?.length ? (
            <p className="py-6 text-center text-xs text-zinc-400">No production entered this month yet.</p>
          ) : (
            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-3">
              {data.production.map((p) => (
                <div key={p.batchType} className="rounded-2xl border border-black/[0.04] bg-[#f8f9fa] p-4 dark:border-white/[0.06] dark:bg-zinc-800/30">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{BATCH_LABEL[p.batchType] ?? p.batchType}</div>
                  <div className="mt-1 font-mono text-2xl font-black text-zinc-900 dark:text-white">{qtyFmt(p.todayOutput, unitOf())}</div>
                  <div className="text-[11px] text-zinc-500">
                    today · {p.todayBatches} batch{p.todayBatches === 1 ? '' : 'es'}
                  </div>
                  <div className="mt-3 flex justify-between border-t border-black/[0.05] pt-2 text-[11px] text-zinc-500 dark:border-white/[0.06]">
                    <span>Month: {qtyFmt(p.monthOutput)}</span>
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">₹ {rateFmt(p.monthAvgCostPerUnit)} / unit</span>
                  </div>
                  <DetailsToggle open={openProd === p.batchType} onClick={() => setOpenProd((o) => (o === p.batchType ? null : p.batchType))} label="What the cost is made of" />
                </div>
              ))}
            </div>
          )}
          {openProd && data?.production?.find((p) => p.batchType === openProd) && (
            <CostBreakdown p={data.production.find((p) => p.batchType === openProd)!} unit={unitOf()} />
          )}
        </div>
      )}

      {/* 4. Trend + top products */}
      {financial && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className={`${card} lg:col-span-8`}>
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#FF5A36]" />
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Sales trend</h3>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">Daily billing and number of bills</p>
              </div>
              <SegmentedTabs
                activeTab={days}
                onChange={(v) => setDays(v as 7 | 14 | 30)}
                layoutId="homeTrendDaysTabs"
                tabs={[
                  { label: '7 Days', val: 7 },
                  { label: '14 Days', val: 14 },
                  { label: '30 Days', val: 30 },
                ]}
              />
            </div>
            <div className="mt-2 h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={(s?.trend ?? []).map((t) => ({ label: shortDay(t.day), amount: num(t.amount), count: t.count }))} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF5A36" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#FF5A36" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-zinc-200/50 dark:text-zinc-800/40" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#888' }} dy={5} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#888' }} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <div className="space-y-1 rounded-2xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-xs text-white shadow-xl">
                          <div className="text-[10px] text-zinc-400">{payload[0].payload.label}</div>
                          <div className="text-base font-black">{formatCurrency(payload[0].payload.amount)}</div>
                          <div className="text-[10px] text-zinc-400">{payload[0].payload.count} bills</div>
                        </div>
                      ) : null
                    }
                  />
                  <Area type="monotone" dataKey="amount" stroke="#FF5A36" strokeWidth={2.5} fill="url(#trendGradient)" dot={{ r: 3.5, fill: '#FF5A36', stroke: '#fff', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`${card} flex flex-col lg:col-span-4`}>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Top selling (this month)</h3>
            </div>
            <p className="mb-4 mt-0.5 text-xs text-zinc-400">Sales value by product</p>
            {!s?.topProducts.length ? (
              <p className="py-8 text-center text-xs text-zinc-400">No sales this month yet.</p>
            ) : (
              <div className="space-y-3">
                {s.topProducts.map((p, i) => (
                  <div key={p.name} className="rounded-2xl border border-black/[0.04] bg-[#f8f9fa] p-3.5 dark:border-white/[0.06] dark:bg-zinc-800/30">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-black text-white dark:bg-white dark:text-zinc-950">{i + 1}</span>
                        <span className="truncate text-xs font-bold text-zinc-900 dark:text-white">{p.name}</span>
                      </div>
                      <span className="flex-shrink-0 font-mono text-xs font-black text-zinc-900 dark:text-white">{formatCurrency(p.amount)}</span>
                    </div>
                    <div className="mb-2 text-[11px] font-medium text-zinc-500">Qty {qtyFmt(p.qty, p.unit)}</div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800">
                      <div className="h-full rounded-full bg-gradient-to-r from-zinc-900 to-[#FF5A36] dark:from-white" style={{ width: `${p.sharePercent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Recent bills + to collect */}
      {financial && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className={`${card} lg:col-span-8`}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Recent sales bills</h3>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">Click a bill to open and print it</p>
              </div>
              <Link href="/erp/daybook" className="group flex items-center gap-1 text-xs font-bold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
                All bills <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
            {!s?.recent.length ? (
              <p className="py-8 text-center text-xs text-zinc-400">No bills yet. Press F8 to make the first one.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-black/[0.04] dark:border-white/[0.06]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.04] bg-[#f8f9fa] text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:border-white/[0.06] dark:bg-zinc-800/40">
                      <th className="px-4 py-3">Bill no</th>
                      <th className="px-4 py-3">Party</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.03] dark:divide-white/[0.04]">
                    {s.recent.map((b) => (
                      <tr key={b.id} className={`group hover:bg-[#f8f9fa] dark:hover:bg-zinc-800/50 ${b.status === 'CANCELLED' ? 'opacity-50' : ''}`}>
                        <td className="px-4 py-3.5 font-mono font-bold text-zinc-900 group-hover:text-[#FF5A36] dark:text-white">
                          <Link href={`/erp/sales/${b.id}`}>{b.invoiceNumber}</Link>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-zinc-700 dark:text-zinc-300">{b.customerName}</td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-zinc-500">{b.date.split('-').reverse().join('-')}</td>
                        <td className="px-4 py-3.5">
                          {b.status === 'CANCELLED' ? (
                            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-bold text-red-700">CANCELLED</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              {b.paidBy}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-black text-zinc-900 dark:text-white">{formatCurrency(b.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className={`${card} flex flex-col lg:col-span-4`}>
            <div className="flex items-center gap-2">
              <HandCoins className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">To collect</h3>
            </div>
            <p className="mb-4 mt-0.5 text-xs text-zinc-400">Customers with the biggest balance due</p>
            {!data?.receivables?.length ? (
              <p className="py-8 text-center text-xs text-zinc-400">Nothing due from customers.</p>
            ) : (
              <ul className="space-y-2">
                {data.receivables.map((r) => (
                  <li key={r.ledgerId}>
                    <Link href={`/erp/reports/ledger/${r.ledgerId}`} className="flex items-center justify-between rounded-2xl border border-black/[0.04] bg-[#f8f9fa] px-3.5 py-2.5 text-xs hover:bg-[#f2f3f7] dark:border-white/[0.06] dark:bg-zinc-800/30">
                      <span className="truncate font-semibold text-zinc-800 dark:text-zinc-200">{r.name}</span>
                      <span className="font-mono font-black text-zinc-900 dark:text-white">{formatCurrency(r.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-auto pt-4 text-right">
              <Link href="/erp/voucher/receipt" className="text-xs font-bold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
                Record a receipt (F6) →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailsToggle({ open, onClick, label, dark }: { open: boolean; onClick: () => void; label: string; dark?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-expanded={open}
      className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold print:hidden ${
        dark ? 'bg-white/10 text-zinc-200 hover:bg-white/20' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200'
      }`}
    >
      {open ? 'Hide details ▲' : `${label} ▼`}
    </button>
  );
}

function CostBreakdown({ p, unit }: { p: NonNullable<Dashboard['production']>[number]; unit: string }) {
  return (
    <div className="mt-4 rounded-2xl border border-black/[0.05] bg-[#f8f9fa] p-4 text-xs dark:border-white/[0.06] dark:bg-zinc-800/30">
      <div className="mb-1 text-sm font-bold">{BATCH_LABEL[p.batchType] ?? p.batchType} — what the cost is made of</div>
      <div className="mb-2 text-zinc-500">
        This month: {p.monthBatches} batch{p.monthBatches === 1 ? '' : 'es'}, {qtyFmt(p.monthOutput, unit)} out, total cost ₹ {inr(p.monthCost)}
      </div>
      <table className="w-full">
        <thead>
          <tr className="text-[10px] uppercase tracking-wide text-zinc-400">
            <th className="pb-1 text-left">Cost item</th>
            <th className="pb-1 text-right">Used</th>
            <th className="pb-1 text-right">₹ total</th>
            <th className="pb-1 text-right">₹ / {unit}</th>
          </tr>
        </thead>
        <tbody>
          {p.costParts.map((c) => (
            <tr key={c.label} className="border-t border-black/[0.04] dark:border-white/[0.05]">
              <td className="py-1">
                {c.label} <span className="text-zinc-400">{c.kind === 'direct' ? '(labour / service)' : ''}</span>
              </td>
              <td className="py-1 text-right font-mono">{c.qty !== null ? qtyFmt(c.qty, c.unit ?? undefined) : '—'}</td>
              <td className="py-1 text-right font-mono">{inr(c.value)}</td>
              <td className="py-1 text-right font-mono">{rateFmt(c.perUnit)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-black/10 font-bold dark:border-white/10">
            <td className="py-1">Total</td>
            <td />
            <td className="py-1 text-right font-mono">{inr(p.monthCost)}</td>
            <td className="py-1 text-right font-mono">{rateFmt(p.monthAvgCostPerUnit)}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-2 text-zinc-400">Wastage is not a separate cost line: its cost is spread over the output, which is why ₹ / {unit} is higher than raw material alone.</div>
    </div>
  );
}

function MoneyDetail({ kind, data, onClose }: { kind: Exclude<Open, null>; data: Dashboard; onClose: () => void }) {
  const box = 'rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm dark:border-white/[0.07] dark:bg-[#151518]';
  const th = 'pb-2 text-left text-[10px] font-bold uppercase tracking-wider text-zinc-400';
  const close = (
    <button onClick={onClose} className="text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
      Close ✕
    </button>
  );
  if (kind === 'sales') {
    const bills = data.sales?.todayBillsList ?? [];
    return (
      <div className={box}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold">Today&apos;s sales — each bill</h3>
          {close}
        </div>
        {!bills.length ? (
          <p className="text-xs text-zinc-400">No bills today.</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className={th}>Bill</th>
                <th className={th}>Customer</th>
                <th className={th}>Items</th>
                <th className={th}>Paid by</th>
                <th className={`${th} text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((b) => (
                <tr key={b.id} className="border-t border-black/[0.04] align-top dark:border-white/[0.05]">
                  <td className="py-2 font-mono font-bold">
                    <Link className="hover:text-[#FF5A36]" href={`/erp/sales/${b.id}`}>
                      {b.invoiceNumber}
                    </Link>
                    {b.vehicleNo && <div className="font-sans text-[11px] font-normal text-zinc-400">{b.vehicleNo}</div>}
                  </td>
                  <td className="py-2 font-semibold">{b.customerName}</td>
                  <td className="py-2">
                    {b.lines.map((l, i) => (
                      <div key={i}>
                        {l.item}: {qtyFmt(l.qty, l.unit)} × ₹{inr(l.rate)} = ₹{inr(l.amount)}
                      </div>
                    ))}
                  </td>
                  <td className="py-2">{b.paidBy === 'CREDIT' ? 'Credit (to collect)' : b.paidBy === 'CASH' ? 'Cash' : 'Bank'}</td>
                  <td className="py-2 text-right font-mono font-black">{formatCurrency(b.amount)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-black/10 font-bold dark:border-white/10">
                <td className="py-2" colSpan={4}>
                  Total today
                </td>
                <td className="py-2 text-right font-mono">{formatCurrency(data.sales?.today ?? 0)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    );
  }
  const m = kind === 'cash' ? data.cash! : data.bank!;
  const name = kind === 'cash' ? 'Cash in hand' : 'Bank accounts';
  return (
    <div className={box}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold">{name} — how the figure is made up</h3>
        {close}
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr>
            <th className={th}>Account</th>
            <th className={`${th} text-right`}>Up to yesterday</th>
            <th className={`${th} text-right`}>+ Came in today</th>
            <th className={`${th} text-right`}>− Went out today</th>
            <th className={`${th} text-right`}>= Now</th>
          </tr>
        </thead>
        <tbody>
          {m.accounts.map((a) => (
            <tr key={a.ledgerId} className="border-t border-black/[0.04] dark:border-white/[0.05]">
              <td className="py-2 font-semibold">
                <Link className="hover:text-[#FF5A36]" href={`/erp/reports/ledger/${a.ledgerId}`}>
                  {a.ledger}
                </Link>
              </td>
              <td className="py-2 text-right font-mono">{inr(a.openingToday)}</td>
              <td className="py-2 text-right font-mono text-emerald-700">{inr(a.inToday)}</td>
              <td className="py-2 text-right font-mono text-red-600">{inr(a.outToday)}</td>
              <td className="py-2 text-right font-mono font-black">{inr(a.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4 className="mb-1 mt-5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">Today&apos;s entries</h4>
      {!m.today.length ? (
        <p className="text-xs text-zinc-400">Nothing came in or went out today.</p>
      ) : (
        <table className="w-full text-xs">
          <tbody>
            {m.today.map((e, i) => (
              <tr key={i} className="border-t border-black/[0.04] dark:border-white/[0.05]">
                <td className="py-1.5 font-mono font-bold">
                  <Link className="hover:text-[#FF5A36]" href={`/erp/vouchers/${e.voucherId}`}>
                    {e.voucherNumber}
                  </Link>
                </td>
                <td className="py-1.5">
                  {Number(e.in) > 0 ? 'Received from' : 'Paid for'} <strong>{e.against}</strong>
                  {e.narration && <span className="text-zinc-400"> — {e.narration}</span>}
                </td>
                <td className="py-1.5 text-right font-mono text-emerald-700">{Number(e.in) > 0 ? `+ ${inr(e.in)}` : ''}</td>
                <td className="py-1.5 text-right font-mono text-red-600">{Number(e.out) > 0 ? `− ${inr(e.out)}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
