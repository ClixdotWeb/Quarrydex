'use client';

import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Table, Td, Th } from '@/components/erp/ui';
import { inr, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

const CAT_LABEL: Record<string, string> = { RAW_MATERIAL: 'Raw materials', CONSUMABLE: 'Consumables', FINISHED_GOOD: 'Finished goods' };

export default function StockSummaryPage() {
  const period = usePeriod('month');
  const { data, error, loading } = useData<any>('/reports/stock-summary', { from: period.from, to: period.to });
  const withValue = data?.totalClosingValue !== undefined;
  const cell = (b: { qty: string; value?: string }, unit?: string) => (
    <>
      <div>{qtyFmt(b.qty, unit)}</div>
      {withValue && <div className="text-[11px] text-muted-foreground">{inr(b.value)}</div>}
    </>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Stock Summary" subtitle={`Opening + inward − consumed − sold = closing. ${withValue ? 'Valued at weighted average.' : 'Quantities only for your role.'}`} />
      <ReportBar period={period} />
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !data?.items.length ? (
          <Empty>No items.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th right>Opening</Th>
                <Th right>Inward</Th>
                <Th right>Consumed</Th>
                <Th right>of which wastage</Th>
                <Th right>Sold</Th>
                <Th right>Closing</Th>
                {withValue && <Th right>Avg rate</Th>}
              </tr>
            </thead>
            <tbody>
              {Object.keys(CAT_LABEL).map((cat) => {
                const rows = data.items.filter((i: any) => i.category === cat);
                if (!rows.length) return null;
                return [
                  <tr key={cat}>
                    <Td colSpan={withValue ? 8 : 7} className="bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {CAT_LABEL[cat]}
                    </Td>
                  </tr>,
                  ...rows.map((i: any) => (
                    <tr key={i.itemId}>
                      <Td>{i.item}</Td>
                      <Td right>{cell(i.opening, i.unit)}</Td>
                      <Td right>{cell(i.inward)}</Td>
                      <Td right>{cell(i.consumed)}</Td>
                      <Td right className="text-amber-700">{Number(i.wastageQty) ? qtyFmt(i.wastageQty) : ''}</Td>
                      <Td right>{cell(i.outward)}</Td>
                      <Td right className="font-semibold">{cell(i.closing, i.unit)}</Td>
                      {withValue && <Td right>{rateFmt(i.closing.avgRate)}</Td>}
                    </tr>
                  )),
                ];
              })}
              {withValue && (
                <tr className="font-bold">
                  <Td colSpan={6}>Total closing value</Td>
                  <Td right>₹ {inr(data.totalClosingValue)}</Td>
                  <Td />
                </tr>
              )}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
