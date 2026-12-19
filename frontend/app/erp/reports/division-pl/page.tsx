'use client';

import { clsx } from 'clsx';
import { useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { ErrorBox, Loading, PageHeader, Panel, Table, Td, Th } from '@/components/erp/ui';
import { inr, num } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

const DIV_NAME: Record<string, string> = { QUARRY: 'Quarry', PLANT: 'Plant', VEHICLE: 'Vehicle', SALES: 'Sales', ADMIN: 'Admin' };

export default function DivisionPLPage() {
  const { me } = useErp();
  const period = usePeriod('month');
  const [consolidated, setConsolidated] = useState(false);
  const { data, error, loading } = useData<any>('/reports/division-pl', { from: period.from, to: period.to, consolidated: consolidated ? 'true' : undefined });
  const reports: { company?: { name: string }; report: any }[] = data ? (Array.isArray(data) ? data : [{ report: data }]) : [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Division-wise Profit & Loss"
        subtitle="Direct costs of production are absorbed into stock and reach P&L as Cost of Goods Sold (under Sales) when the stock is sold."
      />
      <ReportBar period={period}>
        {me?.user.role === 'SUPER_ADMIN' && (
          <label className="flex h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={consolidated} onChange={(e) => setConsolidated(e.target.checked)} /> Both companies
          </label>
        )}
      </ReportBar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-4">
          {reports.map(({ company, report: r }) => (
            <Panel key={company?.name ?? 'one'} title={company?.name}>
              <Table>
                <thead>
                  <tr>
                    <Th />
                    {r.divisions.map((d: any) => (
                      <Th key={d.division} right>
                        {DIV_NAME[d.division] ?? d.division}
                      </Th>
                    ))}
                    <Th right>Total</Th>
                  </tr>
                </thead>
                <tbody>
                  <Row label="Income" divs={r.divisions} k="income" total={r.total.income} />
                  <Row label="Direct expenses (net)" divs={r.divisions} k="directExpenses" total={r.total.directExpenses} />
                  <Row label="↳ of which absorbed into stock" divs={r.divisions} k="directAbsorbedIntoStock" muted />
                  <Row label="Gross profit" divs={r.divisions} k="grossProfit" bold total={num(r.total.income) - num(r.total.directExpenses)} />
                  <Row label="Indirect expenses" divs={r.divisions} k="indirectExpenses" total={r.total.indirectExpenses} />
                  <Row label="Net profit" divs={r.divisions} k="netProfit" bold total={r.total.netProfit} />
                </tbody>
              </Table>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium">Ledger detail by division</summary>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  {r.divisions
                    .filter((d: any) => d.lines.length)
                    .map((d: any) => (
                      <div key={d.division}>
                        <h4 className="mb-1 text-sm font-semibold">{DIV_NAME[d.division] ?? d.division}</h4>
                        <Table>
                          <tbody>
                            {d.lines.map((l: any) => (
                              <tr key={l.ledger}>
                                <Td>{l.ledger}</Td>
                                <Td className="text-xs text-muted-foreground">{l.group === 'INCOME' ? 'Income' : l.group === 'DIRECT_EXPENSE' ? 'Direct' : 'Indirect'}</Td>
                                <Td right>{inr(l.amount)}</Td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    ))}
                </div>
              </details>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ label, divs, k, total, bold, muted }: { label: string; divs: any[]; k: string; total?: unknown; bold?: boolean; muted?: boolean }) {
  return (
    <tr className={clsx(bold && 'font-bold', muted && 'text-xs text-muted-foreground')}>
      <Td>{label}</Td>
      {divs.map((d) => (
        <Td key={d.division} right className={clsx(bold && num(d[k]) < 0 && 'text-red-600')}>
          {inr(d[k], { blankZero: true }) || '—'}
        </Td>
      ))}
      <Td right className={clsx(bold && num(total) < 0 && 'text-red-600')}>{total === undefined ? '' : inr(total)}</Td>
    </tr>
  );
}
