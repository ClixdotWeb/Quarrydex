'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { dateFmt, inr, num, todayIST } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Bill {
  id: string;
  voucherNumber: string;
  date: string;
  supplierInvoiceNo: string | null;
  supplierId: string | null;
  supplier: string;
  paidNow: boolean;
  total: string;
  status: 'POSTED' | 'CANCELLED';
  narration: string | null;
  lines: { item: string; unit: string; qty: string; value: string }[];
}

/** Every purchase for the period: supplier, items (in stock units), amount, credit or paid. */
export default function PurchaseBillPage() {
  const { can } = useErp();
  const [tab, setTab] = useState<'ALL' | 'CREDIT' | 'CASH' | 'CANCELLED'>('ALL');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(todayIST());
  const { data, error, loading } = useData<Bill[]>('/purchases', { from, to });

  const bills = useMemo(() => data ?? [], [data]);
  const live = bills.filter((b) => b.status === 'POSTED');
  const pick = (t: typeof tab) =>
    t === 'CANCELLED' ? bills.filter((b) => b.status === 'CANCELLED') : t === 'CREDIT' ? live.filter((b) => !b.paidNow) : t === 'CASH' ? live.filter((b) => b.paidNow) : bills;
  const shown = useMemo(
    () => pick(tab).filter((b) => matches(search, b.voucherNumber, b.supplier, b.supplierInvoiceNo, ...b.lines.map((l) => l.item))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bills, tab, search],
  );
  const sum = (list: Bill[]) => list.reduce((s, b) => s + num(b.total), 0);

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="purchaseBillTab"
        tabs={[
          { id: 'ALL', label: 'All bills', count: bills.length },
          { id: 'CREDIT', label: 'Credit', count: pick('CREDIT').length },
          { id: 'CASH', label: 'Cash / Bank', count: pick('CASH').length },
          { id: 'CANCELLED', label: 'Cancelled', count: pick('CANCELLED').length },
        ]}
        active={tab}
        onTab={(t) => setTab(t as typeof tab)}
        action={{ label: 'NEW PURCHASE (F9)', href: '/erp/purchase', hidden: !can('vouchers.write') }}
      />
      <KpiGrid>
        <Kpi label="Purchases" value={live.length} sub={`${dateFmt(from)} to ${dateFmt(to)}`} />
        <Kpi label="Total bought" value={`₹ ${inr(sum(live))}`} accent />
        <Kpi label="On credit" value={`₹ ${inr(sum(pick('CREDIT')))}`} sub="To pay suppliers" />
        <Kpi label="Paid at once" value={`₹ ${inr(sum(pick('CASH')))}`} sub="Paid from cash / bank" />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{
          name: 'purchase-bills',
          rows: () => [
            ['Voucher', 'Date', 'Supplier', 'Supplier bill', 'Items', 'Amount', 'Status'],
            ...shown.map((b) => [b.voucherNumber, dateFmt(b.date), b.supplier, b.supplierInvoiceNo ?? '', b.lines.map((l) => `${l.item} ${num(l.qty)} ${l.unit}`).join('; '), b.total, b.status]),
          ],
        }}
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
          head={['#', 'Voucher', 'Date', 'Supplier', 'Supplier bill', 'Items (stock units)', { label: 'Amount', right: true }, { label: 'Status', center: true }, { label: 'Action', center: true }]}
          empty={!shown.length && 'No purchases in this period.'}
        >
          {shown.map((b, i) => (
            <tr key={b.id} className={`hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 ${b.status === 'CANCELLED' ? 'opacity-60 line-through decoration-zinc-400' : ''}`}>
              <CTd center className="font-mono text-zinc-400 text-[11px]">{i + 1}</CTd>
              <CTd className="font-mono font-bold">{b.voucherNumber}</CTd>
              <CTd className="whitespace-nowrap">{dateFmt(b.date)}</CTd>
              <CTd className="font-bold text-zinc-950 dark:text-white">{b.supplier}</CTd>
              <CTd className="font-mono">{b.supplierInvoiceNo ?? '—'}</CTd>
              <CTd className="text-zinc-600 dark:text-zinc-400">
                {b.lines.map((l, k) => (
                  <div key={k}>
                    {l.item} · {num(l.qty).toLocaleString('en-IN', { maximumFractionDigits: 3 })} {l.unit} · ₹ {inr(l.value)}
                  </div>
                ))}
              </CTd>
              <CTd right className="font-bold">{inr(b.total)}</CTd>
              <CTd center>
                {b.status === 'CANCELLED' ? <Pill tone="red">Cancelled</Pill> : b.paidNow ? <Pill tone="green">Cash / Bank</Pill> : <Pill tone="amber">Credit</Pill>}
              </CTd>
              <CTd center>
                <div className="flex items-center justify-center gap-3">
                  <RowLink href={`/erp/vouchers/${b.id}`}>Open</RowLink>
                  {can('reports.financial') && b.supplierId && <RowLink href={`/erp/reports/ledger/${b.supplierId}`}>Supplier A/c</RowLink>}
                </div>
              </CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>
        A new purchase is entered with <b>Purchase (F9)</b>. Quarry Dust can be entered by the <b>Load</b> there; stock is added in CFT (Items → Edit sets how many CFT make a load).
      </ClassicNote>
    </div>
  );
}
