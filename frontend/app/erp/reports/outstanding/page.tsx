'use client';

import { clsx } from 'clsx';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Field, Kbd, Loading, PageHeader, Panel, SelectInput, Stat, Table, Tag, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

const BUCKETS = ['0-30', '31-60', '61-90', '90+'];

/** Bill-wise outstanding with ageing (Alt+Q): who owes what, since when; and what we owe suppliers. */
export default function OutstandingPage() {
  const period = usePeriod('today');
  const [side, setSide] = useState<'DR' | 'CR'>('DR');
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, loading } = useData<any>('/reports/outstanding', { side, asOf: period.to });
  const t = data?.totals;
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={side === 'DR' ? 'Outstanding Receivables' : 'Outstanding Payables'}
        subtitle="Open bills party by party with ageing. On Account = payments or receipts not matched to a bill yet (old entries, advances)."
        actions={<Kbd>Alt+Q</Kbd>}
      />
      <ReportBar period={period} showFrom={false} toLabel="As on">
        <Field label="Show">
          <SelectInput value={side} onChange={(e) => setSide(e.target.value as 'DR' | 'CR')} className="w-48">
            <option value="DR">Receivables (customers)</option>
            <option value="CR">Payables (suppliers)</option>
          </SelectInput>
        </Field>
      </ReportBar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
            <Stat label="Balance" value={`₹ ${inr(t.balance)}`} strong />
            <Stat label="Open bills" value={inr(t.outstanding)} />
            <Stat label="On account" value={inr(t.onAccount)} />
            {BUCKETS.map((b) => (
              <Stat key={b} label={`${b} days`} value={inr(t.buckets[b] ?? 0)} />
            ))}
          </div>
          <Panel>
            {!data.parties.length ? (
              <Empty>Nothing outstanding.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Party</Th>
                    <Th right>Credit days</Th>
                    {BUCKETS.map((b) => (
                      <Th key={b} right>
                        {b}
                      </Th>
                    ))}
                    <Th right>Open bills</Th>
                    <Th right>On account</Th>
                    <Th right>Balance</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.parties.map((p: any) => (
                    <Fragment key={p.ledgerId}>
                      <tr className="cursor-pointer hover:bg-muted/50" onClick={() => setOpen(open === p.ledgerId ? null : p.ledgerId)}>
                        <Td className="font-medium">
                          {open === p.ledgerId ? '▾' : '▸'} {p.ledger}
                        </Td>
                        <Td right>{p.creditDays ?? '—'}</Td>
                        {BUCKETS.map((b) => (
                          <Td key={b} right className={clsx(b === '90+' && Number(p.buckets[b]) > 0 && 'font-semibold text-red-600')}>
                            {inr(p.buckets[b], { blankZero: true })}
                          </Td>
                        ))}
                        <Td right>{inr(p.outstanding)}</Td>
                        <Td right>{inr(p.onAccount, { blankZero: true })}</Td>
                        <Td right className="font-semibold">
                          <Link className="underline-offset-2 hover:underline" href={`/erp/reports/ledger/${p.ledgerId}`} onClick={(e) => e.stopPropagation()}>
                            {inr(p.balance)}
                          </Link>
                        </Td>
                      </tr>
                      {open === p.ledgerId &&
                        p.bills.map((b: any) => (
                          <tr key={b.id} className="bg-muted/30 text-xs">
                            <Td className="pl-8">{b.refNo}</Td>
                            <Td>{dateFmt(b.date)}</Td>
                            <Td colSpan={4}>
                              due {b.dueDate ? dateFmt(b.dueDate) : '—'} · {b.overdueDays > 0 ? <Tag tone={b.overdueDays > 60 ? 'red' : 'amber'}>{b.overdueDays} days</Tag> : 'not due'}
                            </Td>
                            <Td right>{inr(b.amount)}</Td>
                            <Td right colSpan={2}>
                              pending {inr(b.outstanding)}
                            </Td>
                          </tr>
                        ))}
                    </Fragment>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
