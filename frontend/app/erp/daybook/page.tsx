'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Btn, Empty, ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useData } from '@/lib/erp/useData';

const TYPE_TONE: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'neutral'> = {
  SALES: 'green',
  PURCHASE: 'blue',
  PAYMENT: 'red',
  RECEIPT: 'green',
  JOURNAL: 'neutral',
  CONTRA: 'neutral',
  PRODUCTION: 'amber',
  CREDIT_NOTE: 'blue',
  DEBIT_NOTE: 'blue',
  STOCK_ADJUSTMENT: 'amber',
  YEAR_CLOSE: 'neutral',
};

export default function DayBookPage() {
  // One day at a time (Tally Day Book). The date box sets that day; ← / → step a day.
  const period = usePeriod('today');
  const day = period.to;
  const [type, setType] = useState('');
  const { data, error, loading } = useData<any[]>('/vouchers', { from: day, to: day, type });
  const step = (n: number) => {
    const dt = new Date(day + 'T00:00:00Z');
    dt.setUTCDate(dt.getUTCDate() + n);
    period.setTo(dt.toISOString().slice(0, 10));
  };
  const isToday = day === todayIST();
  useHotkeys({ 'Alt+ArrowLeft': () => step(-1), 'Alt+ArrowRight': () => !isToday && step(1) });
  const totals = (data ?? [])
    .filter((v) => v.status === 'POSTED')
    .reduce<Record<string, number>>((m, v) => ({ ...m, [v.voucherType]: (m[v.voucherType] ?? 0) + Number(v.totalAmount) }), {});

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Day Book" subtitle={`Every entry made on ${dateFmt(day)}${isToday ? ' (today)' : ''}, newest first. Open one to see its entries or cancel it.`} />
      <ReportBar period={period} showFrom={false} toLabel="Date">
        <div className="flex gap-1">
          <Btn variant="outline" onClick={() => step(-1)} title="Previous day (Alt+←)">
            <ChevronLeft className="h-4 w-4" /> Previous day
          </Btn>
          <Btn variant="outline" onClick={() => step(1)} disabled={isToday} title="Next day (Alt+→)">
            Next day <ChevronRight className="h-4 w-4" />
          </Btn>
          {!isToday && (
            <Btn variant="ghost" onClick={() => period.setTo(todayIST())}>
              Today
            </Btn>
          )}
        </div>
        <Field label="Voucher type">
          <SelectInput value={type} onChange={(e) => setType(e.target.value)} className="w-40">
            <option value="">All</option>
            {Object.keys(TYPE_TONE).map((t) => (
              <option key={t} value={t}>
                {t[0] + t.slice(1).toLowerCase()}
              </option>
            ))}
          </SelectInput>
        </Field>
      </ReportBar>
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !data?.length ? (
          <Empty>No entries on {dateFmt(day)}.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Voucher</Th>
                <Th>Type</Th>
                <Th>Division</Th>
                <Th>Narration</Th>
                <Th right>Amount</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((v) => (
                <tr key={v.id} className={v.status === 'CANCELLED' ? 'opacity-50' : ''}>
                  <Td>
                    <Link className="font-medium underline-offset-2 hover:underline" href={`/erp/vouchers/${v.id}`}>
                      {v.voucherNumber}
                    </Link>{' '}
                    {v.status === 'CANCELLED' && <Tag tone="red">Cancelled</Tag>}
                  </Td>
                  <Td>
                    <Tag tone={TYPE_TONE[v.voucherType]}>{v.voucherType}</Tag>
                  </Td>
                  <Td>{v.division.code}</Td>
                  <Td className="max-w-[24rem] truncate text-muted-foreground">{v.narration}</Td>
                  <Td right>{inr(v.totalAmount)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {data && data.length > 0 && (
          // Totals per voucher type: adding sales, purchases and production together would mean nothing.
          <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3 text-xs">
            <span className="font-semibold text-muted-foreground">Totals for {dateFmt(day)}:</span>
            {Object.entries(totals).map(([t, a]) => (
              <span key={t} className="rounded-full bg-muted px-2.5 py-1 font-semibold">
                {t[0] + t.slice(1).toLowerCase()} ₹ {inr(a)}
              </span>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
