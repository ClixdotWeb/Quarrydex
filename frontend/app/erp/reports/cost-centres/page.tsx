'use client';

import { Fragment, useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Stat, Table, Tag, Td, Th } from '@/components/erp/ui';
import { inr } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

/** What each vehicle, machine and site earned and cost (cost-centre P&L). */
export default function CostCentresPage() {
  const period = usePeriod('month');
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, loading } = useData<any>('/reports/cost-centres', { from: period.from, to: period.to });
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Cost Centre P&L"
        subtitle="Vehicles and machines are tagged automatically (their own ledger, and transport income by vehicle number on the invoice). Other lines can be tagged on the voucher."
      />
      <ReportBar period={period} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Income" value={inr(data.totals.income)} />
            <Stat label="Expense" value={inr(data.totals.expense)} />
            <Stat label="Net" value={`₹ ${inr(data.totals.net)}`} strong />
          </div>
          <Panel>
            {!data.centres.length ? (
              <Empty>No cost centres yet. Vehicles and machines get one when they are added.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Cost centre</Th>
                    <Th>Kind</Th>
                    <Th right>Income</Th>
                    <Th right>Expense</Th>
                    <Th right>Net</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.centres.map((c: any) => (
                    <Fragment key={c.id}>
                      <tr className="cursor-pointer hover:bg-muted/50" onClick={() => setOpen(open === c.id ? null : c.id)}>
                        <Td className="font-medium">
                          {open === c.id ? '▾' : '▸'} {c.name} {!c.isActive && <Tag>inactive</Tag>}
                        </Td>
                        <Td>{c.kind}</Td>
                        <Td right>{inr(c.totalIncome, { blankZero: true })}</Td>
                        <Td right>{inr(c.totalExpense, { blankZero: true })}</Td>
                        <Td right className={Number(c.net) < 0 ? 'font-semibold text-red-600' : 'font-semibold'}>
                          {inr(c.net)}
                        </Td>
                      </tr>
                      {open === c.id &&
                        [...c.income.map((l: any) => ({ ...l, t: 'in' })), ...c.expenses.map((l: any) => ({ ...l, t: 'out' }))].map((l: any) => (
                          <tr key={c.id + l.ledgerId + l.t} className="bg-muted/30 text-xs">
                            <Td className="pl-8" colSpan={2}>
                              {l.ledger}
                            </Td>
                            <Td right>{l.t === 'in' ? inr(l.amount) : ''}</Td>
                            <Td right>{l.t === 'out' ? inr(l.amount) : ''}</Td>
                            <Td />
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
