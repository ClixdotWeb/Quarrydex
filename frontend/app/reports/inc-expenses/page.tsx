'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { dateFmt, inr, num, todayIST } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface PL {
  income: { ledgerId: string; ledger: string; amount: string }[];
  totalIncome: string;
  costOfGoodsSold: { ledgerId: string | null; amount: string };
  directExpenses: { ledgerId: string; ledger: string; incurred: string; absorbedIntoStock: string; amount: string }[];
  totalDirect: string;
  grossProfit: string;
  indirectExpenses: { ledgerId: string; ledger: string; amount: string }[];
  totalIndirect: string;
  netProfit: string;
}

type Row = { ledgerId: string | null; name: string; kind: 'Income' | 'Cost of goods sold' | 'Direct expense' | 'Indirect expense'; amount: number; note?: string };

/** Income and every expense for the period, one line per account, with the profit at the bottom. */
export default function IncExpensesPage() {
  const { can } = useErp();
  const [tab, setTab] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [search, setSearch] = useState('');
  const [division, setDivision] = useState('');
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(todayIST());
  const { data, error, loading } = useData<PL>(can('reports.financial') ? '/reports/profit-loss' : null, { from, to, ...(division ? { division } : {}) });

  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    return [
      ...data.income.map((r) => ({ ledgerId: r.ledgerId, name: r.ledger, kind: 'Income' as const, amount: num(r.amount) })),
      ...(num(data.costOfGoodsSold.amount) ? [{ ledgerId: data.costOfGoodsSold.ledgerId, name: 'Cost of goods sold', kind: 'Cost of goods sold' as const, amount: num(data.costOfGoodsSold.amount), note: 'Stock value of what was sold' }] : []),
      ...data.directExpenses.map((r) => ({
        ledgerId: r.ledgerId,
        name: r.ledger,
        kind: 'Direct expense' as const,
        amount: num(r.amount),
        note: num(r.absorbedIntoStock) ? `₹ ${inr(r.incurred)} spent, ₹ ${inr(r.absorbedIntoStock)} added to product cost` : undefined,
      })),
      ...data.indirectExpenses.map((r) => ({ ledgerId: r.ledgerId, name: r.ledger, kind: 'Indirect expense' as const, amount: num(r.amount) })),
    ].filter((r) => r.amount !== 0);
  }, [data]);
  const shown = rows.filter((r) => (tab === 'ALL' || (tab === 'INCOME') === (r.kind === 'Income')) && matches(search, r.name));
  const expenses = rows.filter((r) => r.kind !== 'Income');

  if (!can('reports.financial')) return <ErrorBox error="Income and expenses are part of the accounts. Ask an admin or accountant." />;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="incExpTab"
        tabs={[
          { id: 'ALL', label: 'All', count: rows.length },
          { id: 'INCOME', label: 'Income', count: rows.length - expenses.length },
          { id: 'EXPENSE', label: 'Expenses', count: expenses.length },
        ]}
        active={tab}
        onTab={(t) => setTab(t as typeof tab)}
        action={{ label: 'ADD EXPENSE (F5)', href: '/erp/voucher/payment', hidden: !can('vouchers.write') }}
      >
        <select
          value={division}
          onChange={(e) => setDivision(e.target.value)}
          className="h-9 px-3 rounded-full border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold"
        >
          <option value="">All divisions</option>
          <option value="QUARRY">Quarry</option>
          <option value="PLANT">Plant</option>
          <option value="VEHICLE">Vehicle</option>
          <option value="SALES">Sales</option>
          <option value="ADMIN">Admin</option>
        </select>
      </ClassicTop>
      <KpiGrid>
        <Kpi label="Income" value={`₹ ${inr(data?.totalIncome ?? 0)}`} sub={`${dateFmt(from)} to ${dateFmt(to)}`} />
        <Kpi label="Expenses" value={`₹ ${inr(expenses.reduce((s, r) => s + r.amount, 0))}`} sub="Cost of sales + direct + indirect" />
        <Kpi label="Gross profit" value={`₹ ${inr(data?.grossProfit ?? 0)}`} sub="Income − cost of sales − direct" />
        <Kpi label={num(data?.netProfit) >= 0 ? 'Net profit' : 'Net loss'} value={`₹ ${inr(Math.abs(num(data?.netProfit)))}`} sub="After indirect expenses" accent />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{ name: 'income-expenses', rows: () => [['Account', 'Kind', 'Amount', 'Note'], ...shown.map((r) => [r.name, r.kind, r.amount, r.note ?? ''])] }}
      >
        <DateInput label="From" value={from} onChange={setFrom} />
        <DateInput label="To" value={to} onChange={setTo} />
      </Toolbar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <CTable head={['#', 'Account', { label: 'Kind', center: true }, 'Detail', { label: 'Amount', right: true }, { label: 'Action', center: true }]} empty={!shown.length && 'Nothing in this period.'}>
          {shown.map((r, i) => (
            <tr key={`${r.kind}-${r.ledgerId}-${i}`} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50">
              <CTd center className="font-mono text-zinc-400 text-[11px]">{i + 1}</CTd>
              <CTd className="font-bold text-zinc-950 dark:text-white">{r.name}</CTd>
              <CTd center>
                <Pill tone={r.kind === 'Income' ? 'green' : r.kind === 'Indirect expense' ? 'amber' : 'red'}>{r.kind}</Pill>
              </CTd>
              <CTd className="text-zinc-500">{r.note ?? ''}</CTd>
              <CTd right className={`font-bold ${r.kind === 'Income' ? 'text-emerald-600' : ''}`}>{inr(r.amount)}</CTd>
              <CTd center>{r.ledgerId && <RowLink href={`/erp/reports/ledger/${r.ledgerId}?from=${from}&to=${to}`}>Entries</RowLink>}</CTd>
            </tr>
          ))}
          {tab === 'ALL' && !!shown.length && data && (
            <tr className="bg-zinc-50 dark:bg-zinc-800/40 font-black">
              <CTd colSpan={4}>{num(data.netProfit) >= 0 ? 'NET PROFIT' : 'NET LOSS'}</CTd>
              <CTd right className={num(data.netProfit) >= 0 ? 'text-emerald-600' : 'text-red-600'}>{inr(Math.abs(num(data.netProfit)))}</CTd>
              <CTd />
            </tr>
          )}
        </CTable>
      )}
      <ClassicNote>
        Direct expenses used in production (drilling, blasting labour, crusher power…) are added to the product cost; only the part not yet in stock shows as expense. Full
        Tally-style view: <RowLink href="/erp/reports/profit-loss">Profit &amp; Loss</RowLink> · month / division split: <RowLink href="/erp/reports/expenses">Expense Analysis</RowLink>.
      </ClassicNote>
    </div>
  );
}
