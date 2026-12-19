'use client';

import { LedgerLink } from '@/components/erp/Drill';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Stat, Table, Td, Th } from '@/components/erp/ui';
import { inr, num, pct } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

interface Exp {
  from: string;
  to: string;
  months: string[];
  divisions: string[];
  ledgers: {
    ledgerId: string;
    ledger: string;
    group: 'DIRECT_EXPENSE' | 'INDIRECT_EXPENSE';
    total: string;
    entries: number;
    sharePct: string;
    byMonth: Record<string, string>;
    byDivision: Record<string, string>;
  }[];
  monthTotals: Record<string, string>;
  divisionTotals: Record<string, string>;
  total: string;
}

const DIV: Record<string, string> = { QUARRY: 'Quarry', PLANT: 'Plant', VEHICLE: 'Vehicle', SALES: 'Sales', ADMIN: 'Admin' };
const monthName = (m: string) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function ExpenseAnalysisPage() {
  const period = usePeriod('month');
  const { data, error, loading } = useData<Exp>('/reports/expenses', { from: period.from, to: period.to });
  const direct = data?.ledgers.filter((l) => l.group === 'DIRECT_EXPENSE') ?? [];
  const indirect = data?.ledgers.filter((l) => l.group === 'INDIRECT_EXPENSE') ?? [];
  const range = { from: period.from || undefined, to: period.to };

  const rows = (list: Exp['ledgers']) =>
    list.map((l) => (
      <tr key={l.ledgerId}>
        <Td>
          <LedgerLink ledgerId={l.ledgerId} {...range}>
            {l.ledger}
          </LedgerLink>
          <div className="text-[11px] text-muted-foreground">
            {l.entries} entr{l.entries === 1 ? 'y' : 'ies'} · {Object.entries(l.byDivision).map(([d, a]) => `${DIV[d] ?? d} ₹${inr(a)}`).join(' · ')}
          </div>
        </Td>
        {data!.months.map((m) => (
          <Td key={m} right>
            {inr(l.byMonth[m] ?? 0, { blankZero: true }) || '—'}
          </Td>
        ))}
        <Td right className="font-semibold">
          {inr(l.total)}
        </Td>
        <Td right>
          <div className="flex items-center justify-end gap-2">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted print:hidden">
              <div className="h-full rounded-full bg-[#FF5A36]" style={{ width: `${Math.min(100, num(l.sharePct))}%` }} />
            </div>
            {pct(num(l.sharePct).toFixed(1))}
          </div>
        </Td>
      </tr>
    ));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Expense Analysis"
        subtitle="Every expense head: how much was spent, in which month and which division, and its share of all spending. Click a head to see each payment behind it."
      />
      <ReportBar period={period} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !data?.ledgers.length ? (
        <Panel>
          <Empty>No expenses in this period.</Empty>
        </Panel>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Total spent" value={`₹ ${inr(data.total)}`} strong />
            <Stat label="Direct (production)" value={`₹ ${inr(direct.reduce((s, l) => s + num(l.total), 0))}`} />
            <Stat label="Indirect (overheads)" value={`₹ ${inr(indirect.reduce((s, l) => s + num(l.total), 0))}`} />
            <Stat label="Biggest head" value={`${data.ledgers[0].ledger} (${pct(num(data.ledgers[0].sharePct).toFixed(1))})`} />
          </div>
          <Panel title="By division">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              {data.divisions.map((d) => (
                <Stat key={d} label={DIV[d] ?? d} value={`₹ ${inr(data.divisionTotals[d])}`} />
              ))}
            </div>
          </Panel>
          <Panel title="By expense head">
            <Table>
              <thead>
                <tr>
                  <Th>Expense head</Th>
                  {data.months.map((m) => (
                    <Th key={m} right>
                      {monthName(m)}
                    </Th>
                  ))}
                  <Th right>Total</Th>
                  <Th right>Share</Th>
                </tr>
              </thead>
              <tbody>
                {direct.length > 0 && (
                  <tr>
                    <Td colSpan={data.months.length + 3} className="bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Direct expenses (production: drilling, blasting, washing, power…)
                    </Td>
                  </tr>
                )}
                {rows(direct)}
                {indirect.length > 0 && (
                  <tr>
                    <Td colSpan={data.months.length + 3} className="bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Indirect expenses (overheads: diesel, salaries, rent, batta…)
                    </Td>
                  </tr>
                )}
                {rows(indirect)}
                <tr className="font-bold">
                  <Td>Total</Td>
                  {data.months.map((m) => (
                    <Td key={m} right>
                      {inr(data.monthTotals[m])}
                    </Td>
                  ))}
                  <Td right>{inr(data.total)}</Td>
                  <Td right>100%</Td>
                </tr>
              </tbody>
            </Table>
            <p className="mt-3 text-xs text-muted-foreground">
              Amounts are what was actually paid or booked. Direct costs later moved into stock by production are not subtracted here (see Profit &amp; Loss for that).
            </p>
          </Panel>
        </div>
      )}
    </div>
  );
}
