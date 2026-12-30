'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowLink, Toolbar } from '@/components/erp/classic';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { dateFmt, inr, todayIST } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

interface V {
  id: string;
  voucherType: string;
  voucherNumber: string;
  date: string;
  narration: string | null;
  referenceNo: string | null;
  totalAmount: string;
  status: 'POSTED' | 'CANCELLED';
  cancelReason: string | null;
  createdAt: string;
  division: { code: string };
  salesInvoice: { id: string; invoiceNumber: string } | null;
  batch: { id: string; batchNumber: string } | null;
  createdBy: { fullName: string; username: string } | null;
}

const TYPE: Record<string, { label: string; tone: 'green' | 'red' | 'blue' | 'amber' | 'zinc' | 'orange' }> = {
  SALES: { label: 'Sale', tone: 'green' },
  PURCHASE: { label: 'Purchase', tone: 'amber' },
  RECEIPT: { label: 'Receipt', tone: 'green' },
  PAYMENT: { label: 'Payment', tone: 'red' },
  JOURNAL: { label: 'Journal', tone: 'blue' },
  CONTRA: { label: 'Contra', tone: 'zinc' },
  PRODUCTION: { label: 'Production', tone: 'orange' },
  CREDIT_NOTE: { label: 'Credit note', tone: 'blue' },
  DEBIT_NOTE: { label: 'Debit note', tone: 'blue' },
  STOCK_ADJUSTMENT: { label: 'Stock adj.', tone: 'orange' },
  YEAR_CLOSE: { label: 'Year close', tone: 'zinc' },
};

/** Who entered what and when: every voucher of the period, newest first, including cancelled ones. */
export default function ActivitiesPage() {
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(todayIST());
  // The whole period (the server refuses an over-large period rather than cutting it short).
  const { data, error, loading } = useData<V[]>('/vouchers', { from, to });

  const list = useMemo(() => data ?? [], [data]);
  const types = Array.from(new Set(list.map((v) => v.voucherType)));
  const shown = useMemo(
    () =>
      list.filter(
        (v) =>
          (tab === 'ALL' || (tab === 'CANCELLED' ? v.status === 'CANCELLED' : v.voucherType === tab)) &&
          matches(search, v.voucherNumber, v.narration, v.referenceNo, v.createdBy?.fullName, TYPE[v.voucherType]?.label),
      ),
    [list, tab, search],
  );
  const href = (v: V) => (v.salesInvoice ? `/erp/sales/${v.salesInvoice.id}` : v.batch ? `/erp/production/${v.batch.id}` : `/erp/vouchers/${v.id}`);
  const people = new Set(list.map((v) => v.createdBy?.fullName).filter(Boolean));
  const time = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="activityTab"
        tabs={[
          { id: 'ALL', label: 'All', count: list.length },
          ...types.map((t) => ({ id: t, label: TYPE[t]?.label ?? t, count: list.filter((v) => v.voucherType === t).length })),
          { id: 'CANCELLED', label: 'Cancelled', count: list.filter((v) => v.status === 'CANCELLED').length },
        ]}
        active={tab}
        onTab={setTab}
      />
      <KpiGrid>
        <Kpi label="Entries" value={list.length} sub={`${dateFmt(from)} to ${dateFmt(to)}`} />
        <Kpi label="Today" value={list.filter((v) => v.date.slice(0, 10) === todayIST()).length} sub="Vouchers dated today" />
        <Kpi label="Cancelled" value={list.filter((v) => v.status === 'CANCELLED').length} sub="Kept for audit, not in accounts" accent />
        <Kpi label="Entered by" value={people.size} sub={Array.from(people).slice(0, 3).join(', ') || '—'} />
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{
          name: 'activities',
          rows: () => [
            ['Date', 'Type', 'Number', 'Narration', 'Amount', 'Division', 'Status', 'Entered by', 'Entered at'],
            ...shown.map((v) => [dateFmt(v.date), v.voucherType, v.voucherNumber, v.narration ?? '', v.totalAmount, v.division.code, v.status, v.createdBy?.fullName ?? '', time(v.createdAt)]),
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
          head={['Date', { label: 'Type', center: true }, 'Number', 'Narration', { label: 'Division', center: true }, { label: 'Amount', right: true }, 'Entered by', { label: 'Status', center: true }]}
          empty={!shown.length && 'No entries in this period.'}
        >
          {shown.map((v) => (
            <tr key={v.id} className={`hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 ${v.status === 'CANCELLED' ? 'opacity-60' : ''}`}>
              <CTd className="whitespace-nowrap">{dateFmt(v.date)}</CTd>
              <CTd center>
                <Pill tone={TYPE[v.voucherType]?.tone ?? 'zinc'}>{TYPE[v.voucherType]?.label ?? v.voucherType}</Pill>
              </CTd>
              <CTd>
                <RowLink href={href(v)}>{v.salesInvoice?.invoiceNumber ?? v.batch?.batchNumber ?? v.voucherNumber}</RowLink>
              </CTd>
              <CTd className="text-zinc-600 dark:text-zinc-400">
                {v.narration ?? '—'}
                {v.status === 'CANCELLED' && v.cancelReason && <div className="text-[10px] text-red-500">Cancelled: {v.cancelReason}</div>}
              </CTd>
              <CTd center>
                <Pill tone="orange">{v.division.code}</Pill>
              </CTd>
              <CTd right className="font-bold">{inr(v.totalAmount)}</CTd>
              <CTd>
                <div className="font-semibold">{v.createdBy?.fullName ?? '—'}</div>
                <div className="text-[10px] text-zinc-400">{time(v.createdAt)}</div>
              </CTd>
              <CTd center>{v.status === 'CANCELLED' ? <Pill tone="red">Cancelled</Pill> : <Pill tone="green">Posted</Pill>}</CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>Every sale, purchase, receipt, payment, journal and production entry, with who entered it. For one day in Tally style, use the Day Book (Alt+D).</ClassicNote>
    </div>
  );
}
