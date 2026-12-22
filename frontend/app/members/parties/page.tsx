'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { CreateLedgerDialog } from '@/components/erp/masters';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { drCr, inr, num, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Bal {
  ledgerId: string;
  name: string;
  nature: 'CUSTOMER' | 'SUPPLIER';
  isActive: boolean;
  opening: string;
  debit: string;
  credit: string;
  closing: string;
}

/** Parties = customer and supplier ledgers. Balance > 0 (Dr) = they owe us; < 0 (Cr) = we owe them. */
export default function PartiesPage() {
  const { can } = useErp();
  const [tab, setTab] = useState<'ALL' | 'CUSTOMER' | 'SUPPLIER'>('ALL');
  const [search, setSearch] = useState('');
  const [asOf, setAsOf] = useState(todayIST());
  const [adding, setAdding] = useState<null | 'CUSTOMER' | 'SUPPLIER'>(null);
  const { data, error, loading, reload } = useData<{ rows: Bal[] }>(can('reports.financial') ? '/reports/balances' : null, { nature: 'CUSTOMER,SUPPLIER', to: asOf });
  useHotkeys({ 'Alt+C': () => can('masters.write') && setAdding(tab === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER') });

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const customers = rows.filter((r) => r.nature === 'CUSTOMER');
  const suppliers = rows.filter((r) => r.nature === 'SUPPLIER');
  const toReceive = customers.reduce((s, r) => s + Math.max(num(r.closing), 0), 0);
  const toPay = suppliers.reduce((s, r) => s + Math.max(-num(r.closing), 0), 0);
  const shown = useMemo(() => rows.filter((r) => (tab === 'ALL' || r.nature === tab) && matches(search, r.name)), [rows, tab, search]);

  if (!can('reports.financial')) return <ErrorBox error="Party balances are part of the accounts. Ask an admin or accountant." />;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="partiesTab"
        tabs={[
          { id: 'ALL', label: 'All', count: rows.length },
          { id: 'CUSTOMER', label: 'Customers', count: customers.length },
          { id: 'SUPPLIER', label: 'Suppliers', count: suppliers.length },
        ]}
        active={tab}
        onTab={(t) => setTab(t as typeof tab)}
        action={{ label: tab === 'SUPPLIER' ? 'ADD SUPPLIER' : 'ADD PARTY', onClick: () => setAdding(tab === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER'), hidden: !can('masters.write') }}
      />
      <KpiGrid>
        <Kpi label="Total parties" value={rows.length} sub="Customers + suppliers" />
        <Kpi label="Customers" value={customers.length} sub="Buyers & contractors" />
        <Kpi label="To receive (customers)" value={`₹ ${inr(toReceive)}`} sub="Customers owe us (Dr balances)" accent />
        <Kpi label="To pay (suppliers)" value={`₹ ${inr(toPay)}`} sub="We owe suppliers (Cr balances)" />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{ name: 'parties', rows: () => [['Name', 'Type', 'Opening', 'Debit', 'Credit', 'Balance'], ...shown.map((r) => [r.name, r.nature, r.opening, r.debit, r.credit, drCr(r.closing)])] }}
      >
        <DateInput label="Balance as on" value={asOf} onChange={setAsOf} />
      </Toolbar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <CTable
          head={['#', 'Name', { label: 'Type', center: true }, { label: 'Opening', right: true }, { label: 'Billed / Dr', right: true }, { label: 'Paid / Cr', right: true }, { label: 'Balance', right: true }, { label: 'Action', center: true }]}
          empty={!shown.length && 'No parties yet. Add a customer or supplier with ADD PARTY.'}
        >
          {shown.map((r, i) => (
            <tr key={r.ledgerId} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50">
              <CTd center className="font-mono text-zinc-400 text-[11px]">{i + 1}</CTd>
              <CTd>
                <span className="font-bold text-zinc-950 dark:text-white">{r.name}</span>
                {!r.isActive && <span className="ml-2 text-[10px] text-zinc-400">(inactive)</span>}
              </CTd>
              <CTd center>
                <Pill tone={r.nature === 'CUSTOMER' ? 'blue' : 'amber'}>{r.nature === 'CUSTOMER' ? 'Customer' : 'Supplier'}</Pill>
              </CTd>
              <CTd right className="text-zinc-500">{drCr(r.opening)}</CTd>
              <CTd right>{inr(r.debit, { blankZero: true })}</CTd>
              <CTd right>{inr(r.credit, { blankZero: true })}</CTd>
              <CTd right className={`font-bold ${num(r.closing) > 0 ? 'text-[#E2461F]' : num(r.closing) < 0 ? 'text-emerald-600' : 'text-zinc-400'}`}>
                {drCr(r.closing)}
              </CTd>
              <CTd center>
                <RowLink href={`/erp/reports/ledger/${r.ledgerId}`}>Statement</RowLink>
              </CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>
        <b>How to use:</b> sell on credit with <b>Sales Invoice (F8)</b>, record money received with <b>Receipt (F6)</b>, buy on credit with <b>Purchase (F9)</b>, pay a
        supplier with <b>Payment (F5)</b>. Balances here update by themselves. <b>Dr</b> = the party owes us, <b>Cr</b> = we owe the party.
      </ClassicNote>
      {adding && (
        <CreateLedgerDialog
          defaultNature={adding}
          onClose={() => setAdding(null)}
          onCreated={() => {
            setAdding(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
