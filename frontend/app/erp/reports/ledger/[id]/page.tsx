'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Table, Td, Th } from '@/components/erp/ui';
import { dateFmt, drCr, inr } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

export default function LedgerStatementPage() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const period = usePeriod('month');
  useEffect(() => {
    if (sp.get('from')) period.setFrom(sp.get('from')!);
    if (sp.get('to')) period.setTo(sp.get('to')!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { data, error, loading } = useData<any>(`/reports/ledger/${id}`, { from: period.from, to: period.to });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={data ? `Ledger: ${data.ledger.name}` : 'Ledger'} subtitle="Every posted entry with running balance. Cancelled vouchers are left out." />
      <ReportBar period={period} />
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !data ? null : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Voucher</Th>
                <Th>Narration</Th>
                <Th>Div.</Th>
                <Th right>Debit</Th>
                <Th right>Credit</Th>
                <Th right>Balance</Th>
              </tr>
            </thead>
            <tbody>
              <tr className="font-medium">
                <Td colSpan={6}>Opening balance</Td>
                <Td right>{drCr(data.opening)}</Td>
              </tr>
              {data.lines.length === 0 && (
                <tr>
                  <Td colSpan={7}>
                    <Empty>No entries in this period.</Empty>
                  </Td>
                </tr>
              )}
              {data.lines.map((l: any, i: number) => (
                <tr key={i}>
                  <Td>{dateFmt(l.date)}</Td>
                  <Td>
                    <Link className="underline-offset-2 hover:underline" href={`/erp/vouchers/${l.voucherId}`}>
                      {l.voucherNumber}
                    </Link>
                  </Td>
                  <Td className="max-w-[20rem] truncate text-muted-foreground">{l.narration}</Td>
                  <Td>{l.division}</Td>
                  <Td right>{inr(l.debit, { blankZero: true })}</Td>
                  <Td right>{inr(l.credit, { blankZero: true })}</Td>
                  <Td right>{drCr(l.balance)}</Td>
                </tr>
              ))}
              <tr className="font-bold">
                <Td colSpan={6}>Closing balance</Td>
                <Td right>{drCr(data.closing)}</Td>
              </tr>
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
