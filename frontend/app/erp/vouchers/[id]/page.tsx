'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { CancelVoucherDialog } from '@/components/erp/masters';
import { Btn, ErrorBox, Loading, PageHeader, Panel, Table, Tag, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

export default function VoucherPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useErp();
  const { data: v, error, loading, reload } = useData<any>(`/vouchers/${id}`);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (loading && !v) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!v) return null;
  const cancelled = v.status === 'CANCELLED';
  const dr = v.entries.reduce((s: number, e: any) => s + Number(e.debitAmount), 0);
  const cr = v.entries.reduce((s: number, e: any) => s + Number(e.creditAmount), 0);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={`${(v.voucherType[0] + v.voucherType.slice(1).toLowerCase()).replace('_', ' ')} ${v.voucherNumber}`}
        subtitle={
          <>
            {dateFmt(v.date)} · {v.division.name} division
            {v.referenceNo && <> · Ref {v.referenceNo}</>}
            {v.instrumentNo && <> · Cheque/UTR {v.instrumentNo}</>}
            {v.createdBy && <> · by {v.createdBy.username}</>}
          </>
        }
        actions={
          <>
            {v.salesInvoice && (
              <Link className="inline-flex h-9 items-center rounded-md border border-border px-3.5 text-sm hover:bg-muted" href={`/erp/sales/${v.salesInvoice.id}`}>
                Invoice {v.salesInvoice.invoiceNumber}
              </Link>
            )}
            {v.batch && (
              <Link className="inline-flex h-9 items-center rounded-md border border-border px-3.5 text-sm hover:bg-muted" href={`/erp/production/${v.batch.id}`}>
                Batch {v.batch.batchNumber}
              </Link>
            )}
            {can('vouchers.write') && !cancelled && (
              <Btn variant="outline" onClick={() => setCancelOpen(true)}>
                Cancel voucher
              </Btn>
            )}
          </>
        }
      />
      {cancelled && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <Tag tone="red">Cancelled</Tag> {dateFmt(v.cancelledAt)} — {v.cancelReason}. Not included in any report.
        </div>
      )}
      <Panel>
        <Table>
          <thead>
            <tr>
              <Th>Particulars</Th>
              <Th>Division</Th>
              <Th right>Debit</Th>
              <Th right>Credit</Th>
            </tr>
          </thead>
          <tbody>
            {v.entries.map((e: any) => (
              <tr key={e.id}>
                <Td>
                  {can('reports.financial') ? (
                    <Link className="underline-offset-2 hover:underline" href={`/erp/reports/ledger/${e.ledgerId}`}>
                      {e.ledger.name}
                    </Link>
                  ) : (
                    e.ledger.name
                  )}
                </Td>
                <Td>{e.division.code}</Td>
                <Td right>{inr(e.debitAmount, { blankZero: true })}</Td>
                <Td right>{inr(e.creditAmount, { blankZero: true })}</Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td colSpan={2}>Total</Td>
              <Td right>{inr(dr)}</Td>
              <Td right>{inr(cr)}</Td>
            </tr>
          </tbody>
        </Table>
        {v.narration && <p className="mt-3 text-sm text-muted-foreground">Narration: {v.narration}</p>}
      </Panel>
      {cancelOpen && (
        <CancelVoucherDialog
          voucherId={v.id}
          voucherNumber={v.voucherNumber}
          onClose={() => setCancelOpen(false)}
          onDone={() => {
            setCancelOpen(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
