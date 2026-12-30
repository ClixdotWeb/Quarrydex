'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { dateFmt, drCr, inr, num, todayIST } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Acc {
  ledgerId: string;
  name: string;
  nature: 'CASH' | 'BANK';
}
interface Statement {
  ledger: { id: string; name: string };
  opening: string;
  closing: string;
  lines: { date: string; voucherId: string; voucherType: string; voucherNumber: string; narration: string | null; division: string; debit: string; credit: string; balance: string }[];
}

const TYPE: Record<string, string> = { RECEIPT: 'Receipt', PAYMENT: 'Payment', CONTRA: 'Contra', SALES: 'Sale', PURCHASE: 'Purchase', JOURNAL: 'Journal', PRODUCTION: 'Production', CREDIT_NOTE: 'Credit note', DEBIT_NOTE: 'Debit note', STOCK_ADJUSTMENT: 'Stock adj.', YEAR_CLOSE: 'Year close' };

export default function CashBookPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CashBook />
    </Suspense>
  );
}

/** Cash book / bank book: every rupee in and out of one cash or bank account, with running balance. */
function CashBook() {
  const { can } = useErp();
  const sp = useSearchParams();
  const [from, setFrom] = useState(sp.get('from') ?? todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(sp.get('to') ?? todayIST());
  const [ledgerId, setLedgerId] = useState<string | null>(sp.get('ledger'));
  const [search, setSearch] = useState('');
  const accounts = useData<{ rows: Acc[] }>(can('reports.financial') ? '/reports/balances' : null, { nature: 'CASH,BANK', to });
  const list = useMemo(() => accounts.data?.rows ?? [], [accounts.data]);
  useEffect(() => {
    if (!ledgerId && list.length) setLedgerId((list.find((a) => a.nature === 'CASH') ?? list[0]).ledgerId);
  }, [list, ledgerId]);
  const st = useData<Statement>(ledgerId ? `/reports/ledger/${ledgerId}` : null, { from, to });

  const lines = useMemo(() => st.data?.lines ?? [], [st.data]);
  const shown = useMemo(() => lines.filter((l) => matches(search, l.voucherNumber, l.narration, TYPE[l.voucherType])), [lines, search]);
  const totalIn = lines.reduce((s, l) => s + num(l.debit), 0);
  const totalOut = lines.reduce((s, l) => s + num(l.credit), 0);

  if (!can('reports.financial')) return <ErrorBox error="The cash book is part of the accounts. Ask an admin or accountant." />;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="cashTab"
        tabs={list.map((a) => ({ id: a.ledgerId, label: a.name }))}
        active={ledgerId ?? ''}
        onTab={setLedgerId}
        action={{ label: 'RECEIPT (F6)', href: '/erp/voucher/receipt', hidden: !can('vouchers.write') }}
      />
      <KpiGrid>
        <Kpi label="Opening balance" value={`₹ ${drCr(st.data?.opening ?? 0)}`} sub={`On ${dateFmt(from)}`} />
        <Kpi label="Money in" value={`₹ ${inr(totalIn)}`} sub={`${lines.filter((l) => num(l.debit)).length} entries`} />
        <Kpi label="Money out" value={`₹ ${inr(totalOut)}`} sub={`${lines.filter((l) => num(l.credit)).length} entries`} />
        <Kpi label="Closing balance" value={`₹ ${drCr(st.data?.closing ?? 0)}`} sub={`On ${dateFmt(to)}`} accent />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{
          name: `cash-book-${st.data?.ledger.name ?? ''}`,
          rows: () => [['Date', 'Type', 'Voucher', 'Narration', 'In', 'Out', 'Balance'], ...shown.map((l) => [dateFmt(l.date), TYPE[l.voucherType] ?? l.voucherType, l.voucherNumber, l.narration ?? '', l.debit, l.credit, drCr(l.balance)])],
        }}
      >
        <DateInput label="From" value={from} onChange={setFrom} />
        <DateInput label="To" value={to} onChange={setTo} />
      </Toolbar>
      {(accounts.loading && !accounts.data) || (st.loading && !st.data) ? (
        <Loading />
      ) : accounts.error || st.error ? (
        <ErrorBox error={accounts.error || st.error} />
      ) : (
        <CTable
          head={['Date', { label: 'Type', center: true }, 'Voucher', 'Narration', { label: 'In', right: true }, { label: 'Out', right: true }, { label: 'Balance', right: true }]}
          empty={!shown.length && 'No money moved in this period.'}
        >
          {shown.map((l, i) => (
            <tr key={i} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50">
              <CTd className="whitespace-nowrap">{dateFmt(l.date)}</CTd>
              <CTd center>
                <Pill tone={num(l.debit) ? 'green' : 'red'}>{TYPE[l.voucherType] ?? l.voucherType}</Pill>
              </CTd>
              <CTd>
                <RowLink href={`/erp/vouchers/${l.voucherId}`}>{l.voucherNumber}</RowLink>
              </CTd>
              <CTd className="text-zinc-600 dark:text-zinc-400">{l.narration ?? '—'}</CTd>
              <CTd right className="text-emerald-600">{inr(l.debit, { blankZero: true })}</CTd>
              <CTd right className="text-red-600">{inr(l.credit, { blankZero: true })}</CTd>
              <CTd right className="font-bold">{drCr(l.balance)}</CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>Pick the account in the tabs above. Click a voucher number to see the full entry. Tally: this is the Cash Book / Bank Book.</ClassicNote>
    </div>
  );
}
