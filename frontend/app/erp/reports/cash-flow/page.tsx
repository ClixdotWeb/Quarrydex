'use client';

import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Stat, Table, Tag, Td, Th } from '@/components/erp/ui';
import { inr } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

/** Cash flow (direct): where cash and bank money came from and went to in the period. */
export default function CashFlowPage() {
  const period = usePeriod('month');
  const { data, error, loading } = useData<any>('/reports/cash-flow', { from: period.from, to: period.to });
  const section = (title: string, rows: any[], total: string) => (
    <Panel title={title} right={<span className="text-sm font-semibold tabular-nums">₹ {inr(total)}</span>}>
      {!rows.length ? (
        <Empty>None.</Empty>
      ) : (
        <Table>
          <tbody>
            {rows.map((f) => (
              <tr key={f.category}>
                <Td>
                  <div className="font-medium">{f.category}</div>
                  <div className="text-xs text-muted-foreground">
                    {f.ledgers
                      .slice(0, 6)
                      .map((l: any) => `${l.ledger} ${inr(l.amount)}`)
                      .join(' · ')}
                    {f.ledgers.length > 6 ? ` · +${f.ledgers.length - 6} more` : ''}
                  </div>
                </Td>
                <Td right className="font-semibold">
                  {inr(f.amount)}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Panel>
  );
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Cash Flow" subtitle="Every cash and bank movement, grouped by what was on the other side. Cash ↔ bank transfers are left out." />
      <ReportBar period={period} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            <Stat label="Opening cash + bank" value={inr(data.opening)} />
            <Stat label="Money in" value={inr(data.totalIn)} />
            <Stat label="Money out" value={inr(data.totalOut)} />
            <Stat label="Net flow" value={inr(data.netFlow)} />
            <Stat label="Closing cash + bank" value={`₹ ${inr(data.closing)}`} strong />
          </div>
          <div>{data.reconciles ? <Tag tone="green">Opening + in − out = closing ✓</Tag> : <Tag tone="red">Does not reconcile — check Books Health</Tag>}</div>
          {section('Money in', data.inflows, data.totalIn)}
          {section('Money out', data.outflows, data.totalOut)}
        </div>
      )}
    </div>
  );
}
