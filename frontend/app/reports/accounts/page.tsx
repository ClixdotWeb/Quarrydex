'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { GROUP_LABEL, NATURE_LABEL, type Ledger } from '@/components/erp/masters';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { dateFmt, drCr, inr, num, todayIST } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Bal {
  ledgerId: string;
  name: string;
  group: Ledger['group'];
  nature: Ledger['nature'];
  isActive: boolean;
  opening: string;
  debit: string;
  credit: string;
  closing: string;
}

const TABS: { id: string; label: string; groups: Ledger['group'][] }[] = [
  { id: 'ALL', label: 'All', groups: [] },
  { id: 'ASSET', label: 'Assets', groups: ['ASSET'] },
  { id: 'LIAB', label: 'Liabilities & Capital', groups: ['LIABILITY', 'EQUITY'] },
  { id: 'INCOME', label: 'Income', groups: ['INCOME'] },
  { id: 'EXP', label: 'Expenses', groups: ['DIRECT_EXPENSE', 'INDIRECT_EXPENSE'] },
];

/** Every account (ledger) with opening, debit, credit and closing for the period. */
export default function AccountsPage() {
  const { can } = useErp();
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [hideZero, setHideZero] = useState(true);
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(todayIST());
  const { data, error, loading } = useData<{ rows: Bal[] }>(can('reports.financial') ? '/reports/balances' : null, { from, to });

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const inTab = (r: Bal, id: string) => {
    const t = TABS.find((x) => x.id === id)!;
    return !t.groups.length || t.groups.includes(r.group);
  };
  const isZero = (r: Bal) => !num(r.opening) && !num(r.debit) && !num(r.credit);
  const shown = useMemo(
    () => rows.filter((r) => inTab(r, tab) && (!hideZero || !isZero(r)) && matches(search, r.name, GROUP_LABEL[r.group], NATURE_LABEL[r.nature])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, tab, search, hideZero],
  );
  const dr = rows.reduce((s, r) => s + num(r.debit), 0);
  const cr = rows.reduce((s, r) => s + num(r.credit), 0);

  if (!can('reports.financial')) return <ErrorBox error="Account balances are part of the accounts. Ask an admin or accountant." />;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="accountsTab"
        tabs={TABS.map((t) => ({ id: t.id, label: t.label, count: rows.filter((r) => inTab(r, t.id) && (!hideZero || !isZero(r))).length }))}
        active={tab}
        onTab={setTab}
        action={{ label: 'ADD LEDGER', href: '/erp/masters/ledgers', hidden: !can('masters.write') }}
      />
      <KpiGrid>
        <Kpi label="Accounts" value={rows.length} sub={`${rows.filter((r) => !isZero(r)).length} with entries or balance`} />
        <Kpi label="Total debits (period)" value={`₹ ${inr(dr)}`} sub={`${dateFmt(from)} to ${dateFmt(to)}`} />
        <Kpi label="Total credits (period)" value={`₹ ${inr(cr)}`} sub="Always equal to debits" />
        <Kpi label="Books" value={Math.round(dr * 100) === Math.round(cr * 100) ? 'Balanced ✓' : 'Check'} sub="Double entry" accent />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{ name: 'accounts', rows: () => [['Account', 'Group', 'Opening', 'Debit', 'Credit', 'Closing'], ...shown.map((r) => [r.name, GROUP_LABEL[r.group], drCr(r.opening), r.debit, r.credit, drCr(r.closing)])] }}
      >
        <DateInput label="From" value={from} onChange={setFrom} />
        <DateInput label="To" value={to} onChange={setTo} />
        <label className="flex items-center gap-1.5 font-semibold text-zinc-500">
          <input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} /> Hide empty
        </label>
      </Toolbar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <CTable
          head={['#', 'Account', { label: 'Group', center: true }, { label: 'Opening', right: true }, { label: 'Debit', right: true }, { label: 'Credit', right: true }, { label: 'Closing', right: true }, { label: 'Action', center: true }]}
          empty={!shown.length && 'No accounts with entries in this period.'}
        >
          {shown.map((r, i) => (
            <tr key={r.ledgerId} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50">
              <CTd center className="font-mono text-zinc-400 text-[11px]">{i + 1}</CTd>
              <CTd>
                <span className="font-bold text-zinc-950 dark:text-white">{r.name}</span>
                {NATURE_LABEL[r.nature] && <span className="ml-2 text-[10px] text-zinc-400">{NATURE_LABEL[r.nature]}</span>}
              </CTd>
              <CTd center>
                <Pill tone={r.group === 'INCOME' ? 'green' : r.group.endsWith('EXPENSE') ? 'red' : r.group === 'ASSET' ? 'blue' : 'amber'}>{GROUP_LABEL[r.group]}</Pill>
              </CTd>
              <CTd right className="text-zinc-500">{drCr(r.opening)}</CTd>
              <CTd right>{inr(r.debit, { blankZero: true })}</CTd>
              <CTd right>{inr(r.credit, { blankZero: true })}</CTd>
              <CTd right className="font-bold">{drCr(r.closing)}</CTd>
              <CTd center>
                <RowLink href={`/erp/reports/ledger/${r.ledgerId}?from=${from}&to=${to}`}>Statement</RowLink>
              </CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>
        Same figures as the <RowLink href="/erp/reports/trial-balance">Trial Balance</RowLink>, listed account by account. Click Statement for every entry of an account.
      </ClassicNote>
    </div>
  );
}
