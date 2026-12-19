'use client';

import { useState } from 'react';
import { Group, LedgerLink, Line, TotalLine } from '@/components/erp/Drill';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Tag, Th } from '@/components/erp/ui';
import { dateFmt, inr, num } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface PL {
  from: string | null;
  to: string;
  income: { ledgerId: string; ledger: string; amount: string }[];
  totalIncome: string;
  costOfGoodsSold: { ledgerId: string | null; amount: string };
  directExpenses: { ledgerId: string; ledger: string; incurred: string; absorbedIntoStock: string; amount: string }[];
  totalDirect: string;
  grossProfit: string;
  indirectExpenses: { ledgerId: string; ledger: string; amount: string }[];
  totalIndirect: string;
  netProfit: string;
}

export default function ProfitLossPage() {
  const { me } = useErp();
  const period = usePeriod('month');
  const [division, setDivision] = useState('');
  const [consolidated, setConsolidated] = useState(false);
  const divisions = useData<{ id: string; code: string; name: string }[]>('/divisions');
  const { data, error, loading } = useData<any>('/reports/profit-loss', {
    from: period.from,
    to: period.to,
    division: consolidated ? undefined : division,
    consolidated: consolidated ? 'true' : undefined,
  });
  const reports: { company?: { name: string }; report: PL }[] = data ? (Array.isArray(data) ? data : [{ report: data }]) : [];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Profit & Loss"
        subtitle="Income − cost of goods sold − direct costs = gross profit; − office and other overheads = net profit. Click any line for its entries."
      />
      <ReportBar period={period}>
        {!consolidated && (
          <Field label="Division">
            <SelectInput value={division} onChange={(e) => setDivision(e.target.value)} className="w-40">
              <option value="">Whole company</option>
              {(divisions.data ?? []).map((d) => (
                <option key={d.id} value={d.code}>
                  {d.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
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
          {reports.map(({ company, report: r }) => {
            const range = { from: period.from || undefined, to: period.to };
            const profit = num(r.netProfit);
            return (
              <Panel
                key={company?.name ?? 'one'}
                title={`${company ? company.name + ' — ' : ''}${r.from ? dateFmt(r.from) : 'Start'} to ${dateFmt(r.to)}${division && !company ? ` · ${division}` : ''}`}
                right={<Tag tone={profit >= 0 ? 'green' : 'red'}>{profit >= 0 ? 'Profit' : 'Loss'} ₹ {inr(Math.abs(profit))}</Tag>}
              >
                <Table>
                  <thead>
                    <tr>
                      <Th>Particulars</Th>
                      <Th right>Amount (₹)</Th>
                    </tr>
                  </thead>
                  <tbody>
                    <Group name="Income (sales & other)" total={r.totalIncome}>
                      {r.income.map((l) => (
                        <Line key={l.ledger} label={<LedgerLink ledgerId={l.ledgerId} {...range}>{l.ledger}</LedgerLink>} amount={l.amount} />
                      ))}
                    </Group>
                    <Group name="Less: Cost of goods sold" total={r.costOfGoodsSold.amount}>
                      <Line
                        label={<LedgerLink ledgerId={r.costOfGoodsSold.ledgerId} {...range}>Cost of Goods Sold</LedgerLink>}
                        sub="Stock sold, at its production / purchase cost (wastage included)"
                        amount={r.costOfGoodsSold.amount}
                      />
                    </Group>
                    <Group name="Less: Direct expenses (net)" total={r.totalDirect}>
                      {r.directExpenses.length === 0 && <Line label="None" amount={0} muted />}
                      {r.directExpenses.map((l) => (
                        <Line
                          key={l.ledger}
                          label={<LedgerLink ledgerId={l.ledgerId} {...range}>{l.ledger}</LedgerLink>}
                          sub={num(l.absorbedIntoStock) ? `Spent ₹${inr(l.incurred)} − ₹${inr(l.absorbedIntoStock)} moved into stock by production` : undefined}
                          amount={l.amount}
                        />
                      ))}
                    </Group>
                    <TotalLine label="Gross profit" amount={r.grossProfit} accent />
                    <Group name="Less: Indirect expenses (overheads)" total={r.totalIndirect}>
                      {r.indirectExpenses.length === 0 && <Line label="None" amount={0} muted />}
                      {r.indirectExpenses.map((l) => (
                        <Line key={l.ledger} label={<LedgerLink ledgerId={l.ledgerId} {...range}>{l.ledger}</LedgerLink>} amount={l.amount} />
                      ))}
                    </Group>
                    <TotalLine label={profit >= 0 ? 'Net profit' : 'Net loss'} amount={r.netProfit} strong accent />
                  </tbody>
                </Table>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
