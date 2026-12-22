'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { CreateLedgerDialog } from '@/components/erp/masters';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { dateFmt, drCr, inr, num, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Bal {
  ledgerId: string;
  name: string;
  nature: 'CASH' | 'BANK';
  isActive: boolean;
  opening: string;
  debit: string;
  credit: string;
  closing: string;
}

/** Cash in hand and bank accounts: money in (Dr), money out (Cr) and the balance for any period. */
export default function BankPage() {
  const { can } = useErp();
  const [tab, setTab] = useState<'ALL' | 'CASH' | 'BANK'>('ALL');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(todayIST());
  const [adding, setAdding] = useState(false);
  const { data, error, loading, reload } = useData<{ rows: Bal[] }>(can('reports.financial') ? '/reports/balances' : null, { nature: 'CASH,BANK', from, to });
  useHotkeys({ 'Alt+C': () => can('masters.write') && setAdding(true) });

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const cash = rows.filter((r) => r.nature === 'CASH');
  const banks = rows.filter((r) => r.nature === 'BANK');
  const total = (list: Bal[], k: 'debit' | 'credit' | 'closing') => list.reduce((s, r) => s + num(r[k]), 0);
  const shown = useMemo(() => rows.filter((r) => (tab === 'ALL' || r.nature === tab) && matches(search, r.name)), [rows, tab, search]);

  if (!can('reports.financial')) return <ErrorBox error="Cash and bank balances are part of the accounts. Ask an admin or accountant." />;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="bankTab"
        tabs={[
          { id: 'ALL', label: 'All', count: rows.length },
          { id: 'CASH', label: 'Cash', count: cash.length },
          { id: 'BANK', label: 'Banks', count: banks.length },
        ]}
        active={tab}
        onTab={(t) => setTab(t as typeof tab)}
        action={{ label: 'ADD BANK', onClick: () => setAdding(true), hidden: !can('masters.write') }}
      />
      <KpiGrid>
        <Kpi label="Cash in hand" value={`₹ ${inr(total(cash, 'closing'))}`} sub={`As on ${dateFmt(to)}`} accent />
        <Kpi label="Bank balance" value={`₹ ${inr(total(banks, 'closing'))}`} sub={`${banks.length} account(s)`} />
        <Kpi label="Money in (period)" value={`₹ ${inr(total(rows, 'debit'))}`} sub="Receipts, cash sales, transfers in" />
        <Kpi label="Money out (period)" value={`₹ ${inr(total(rows, 'credit'))}`} sub="Payments, purchases, transfers out" />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{ name: 'cash-bank', rows: () => [['Account', 'Type', 'Opening', 'In', 'Out', 'Closing'], ...shown.map((r) => [r.name, r.nature, r.opening, r.debit, r.credit, r.closing])] }}
      >
        <DateInput label="From" value={from} onChange={setFrom} />
        <DateInput label="To" value={to} onChange={setTo} />
      </Toolbar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <CTable
          head={['#', 'Account', { label: 'Type', center: true }, { label: 'Opening', right: true }, { label: 'Money in', right: true }, { label: 'Money out', right: true }, { label: 'Closing', right: true }, { label: 'Action', center: true }]}
          empty={!shown.length && 'No cash or bank accounts.'}
        >
          {shown.map((r, i) => (
            <tr key={r.ledgerId} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50">
              <CTd center className="font-mono text-zinc-400 text-[11px]">{i + 1}</CTd>
              <CTd className="font-bold text-zinc-950 dark:text-white">{r.name}</CTd>
              <CTd center>
                <Pill tone={r.nature === 'CASH' ? 'green' : 'blue'}>{r.nature === 'CASH' ? 'Cash' : 'Bank'}</Pill>
              </CTd>
              <CTd right className="text-zinc-500">{drCr(r.opening)}</CTd>
              <CTd right className="text-emerald-600">{inr(r.debit, { blankZero: true })}</CTd>
              <CTd right className="text-red-600">{inr(r.credit, { blankZero: true })}</CTd>
              <CTd right className="font-bold">{drCr(r.closing)}</CTd>
              <CTd center>
                <RowLink href={`/reports/cash?ledger=${r.ledgerId}&from=${from}&to=${to}`}>Cash / bank book</RowLink>
              </CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>
        Moving money between cash and bank (deposit / withdrawal) is a <b>Contra (F4)</b>. Every receipt and payment updates these balances by itself.
      </ClassicNote>
      {adding && (
        <CreateLedgerDialog
          defaultNature="BANK"
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
