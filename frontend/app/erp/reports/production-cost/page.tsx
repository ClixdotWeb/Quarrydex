'use client';

import Link from 'next/link';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Stat, Table, Tag, Td, Th } from '@/components/erp/ui';
import { inr } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

/**
 * Production cost check: direct costs actually booked (bills, payments) vs what production batches put
 * into stock. Shows when stock is valued with costs nobody has entered yet.
 */
export default function ProductionCostPage() {
  const period = usePeriod('month');
  const { data, error, loading } = useData<any>('/reports/production-cost', { from: period.from, to: period.to });
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Production Cost Check" subtitle="Booked (incurred) vs absorbed into stock by production batches, per direct-expense ledger." />
      <ReportBar period={period} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            Mode: <Tag tone="blue">{data.mode}</Tag>
            <span className="text-xs text-muted-foreground">{data.note}</span>
            <Link className="text-xs underline" href="/erp/accounts">
              change
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Stat label="Booked (incurred)" value={inr(data.totals.incurred)} />
            <Stat label="Absorbed into stock" value={inr(data.totals.absorbed)} />
            <Stat label="Difference" value={inr(data.totals.difference)} strong />
            <Stat label="Payable to contractors" value={inr(data.productionPayable.outstanding)} />
          </div>
          <Panel>
            {!data.rows.length ? (
              <Empty>No direct production costs in this period.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Direct expense</Th>
                    <Th right>Batches</Th>
                    <Th right>Booked</Th>
                    <Th right>Absorbed</Th>
                    <Th right>Difference</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r: any) => (
                    <tr key={r.ledgerId}>
                      <Td>
                        <Link className="underline-offset-2 hover:underline" href={`/erp/reports/ledger/${r.ledgerId}?from=${period.from}&to=${period.to}`}>
                          {r.ledger}
                        </Link>
                      </Td>
                      <Td right>{r.batches}</Td>
                      <Td right>{inr(r.incurred)}</Td>
                      <Td right>{inr(r.absorbed)}</Td>
                      <Td right className={Number(r.difference) < 0 ? 'font-semibold text-red-600' : ''}>
                        {inr(r.difference)} {Number(r.difference) < 0 && <Tag tone="red">bill missing?</Tag>}
                      </Td>
                    </tr>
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
