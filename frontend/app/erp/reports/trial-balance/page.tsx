'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GROUP_LABEL } from '@/components/erp/masters';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, Th } from '@/components/erp/ui';
import { inr } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

export default function TrialBalancePage() {
  const { me } = useErp();
  const period = usePeriod('month');
  const [division, setDivision] = useState('');
  const [consolidated, setConsolidated] = useState(false);
  const divisions = useData<{ id: string; code: string; name: string }[]>('/divisions');
  const { data, error, loading } = useData<any>('/reports/trial-balance', {
    from: period.from,
    to: period.to,
    division: consolidated ? undefined : division,
    consolidated: consolidated ? 'true' : undefined,
  });
  const reports: { company?: { name: string }; report: any }[] = data ? (Array.isArray(data) ? data : [{ report: data }]) : [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Trial Balance" subtitle="Opening, period debits / credits and closing balance of every ledger. Debit must equal credit." />
      <ReportBar period={period}>
        {!consolidated && (
          <Field label="Division">
            <SelectInput value={division} onChange={(e) => setDivision(e.target.value)} className="w-40">
              <option value="">All divisions</option>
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
          {reports.map(({ company, report: r }) => (
            <Panel key={company?.name ?? 'one'} title={company?.name} right={r.balanced ? <Tag tone="green">Balanced</Tag> : <Tag tone="red">Not balanced</Tag>}>
              {r.note && <p className="mb-2 text-xs text-muted-foreground">{r.note}</p>}
              {!r.rows.length ? (
                <Empty>No balances in this period.</Empty>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>Ledger</Th>
                      <Th>Group</Th>
                      <Th right>Opening Dr</Th>
                      <Th right>Opening Cr</Th>
                      <Th right>Debit</Th>
                      <Th right>Credit</Th>
                      <Th right>Closing Dr</Th>
                      <Th right>Closing Cr</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.rows.map((x: any) => (
                      <tr key={x.ledgerId}>
                        <Td>
                          {company ? (
                            x.ledger
                          ) : (
                            <Link className="underline-offset-2 hover:underline" href={`/erp/reports/ledger/${x.ledgerId}?from=${period.from}&to=${period.to}`}>
                              {x.ledger}
                            </Link>
                          )}
                        </Td>
                        <Td className="text-muted-foreground">{GROUP_LABEL[x.group as keyof typeof GROUP_LABEL]}</Td>
                        <Td right>{inr(x.openingDr, { blankZero: true })}</Td>
                        <Td right>{inr(x.openingCr, { blankZero: true })}</Td>
                        <Td right>{inr(x.periodDr, { blankZero: true })}</Td>
                        <Td right>{inr(x.periodCr, { blankZero: true })}</Td>
                        <Td right className="font-medium">{inr(x.closingDr, { blankZero: true })}</Td>
                        <Td right className="font-medium">{inr(x.closingCr, { blankZero: true })}</Td>
                      </tr>
                    ))}
                    {Number(r.differenceInOpeningBalances) !== 0 && (
                      <tr className="text-amber-700">
                        <Td colSpan={6}>Difference in opening balances</Td>
                        <Td right>{Number(r.differenceInOpeningBalances) < 0 ? inr(-Number(r.differenceInOpeningBalances)) : ''}</Td>
                        <Td right>{Number(r.differenceInOpeningBalances) > 0 ? inr(r.differenceInOpeningBalances) : ''}</Td>
                      </tr>
                    )}
                    <tr className="font-bold">
                      <Td colSpan={2}>Total</Td>
                      <Td right>{inr(r.totals.openingDr)}</Td>
                      <Td right>{inr(r.totals.openingCr)}</Td>
                      <Td right>{inr(r.totals.periodDr)}</Td>
                      <Td right>{inr(r.totals.periodCr)}</Td>
                      <Td right>{inr(r.totals.closingDr)}</Td>
                      <Td right>{inr(r.totals.closingCr)}</Td>
                    </tr>
                  </tbody>
                </Table>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
