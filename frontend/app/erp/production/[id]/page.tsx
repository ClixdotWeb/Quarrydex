'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { CancelVoucherDialog } from '@/components/erp/masters';
import { Btn, ErrorBox, Loading, PageHeader, Panel, Stat, Table, Tag, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr, pct, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

export default function BatchPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useErp();
  const { data: b, error, loading, reload } = useData<any>(`/production/batches/${id}`);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (loading && !b) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!b) return null;
  const blasting = b.batchType === 'BLASTING';
  const cancelled = b.voucher.status === 'CANCELLED';

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={`Batch ${b.batchNumber}`}
        subtitle={
          <>
            {dateFmt(b.date)} · {b.division.code} division · voucher{' '}
            {can('vouchers.read') ? (
              <Link className="underline" href={`/erp/vouchers/${b.voucher.id}`}>
                {b.voucher.voucherNumber}
              </Link>
            ) : (
              b.voucher.voucherNumber
            )}{' '}
            {cancelled && <Tag tone="red">Cancelled: {b.voucher.cancelReason}</Tag>}
          </>
        }
        actions={
          can('vouchers.write') && !cancelled ? (
            <Btn variant="outline" onClick={() => setCancelOpen(true)}>
              Cancel batch
            </Btn>
          ) : null
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {blasting ? (
          <>
            <Stat label="Holes drilled" value={b.holesDrilled} />
            <Stat label="Yield ratio" value={pct(b.yieldRatioPct)} />
            <Stat label="Estimated" value={qtyFmt(b.estimatedOutputQty)} />
            <Stat label="Output used" value={qtyFmt(b.outputQty)} />
          </>
        ) : (
          <>
            <Stat label="Input" value={qtyFmt(b.inputQty)} />
            <Stat label="Wastage" value={`${qtyFmt(b.wastageQty)} (${pct(b.wastagePct)})`} />
            <Stat label="Output" value={qtyFmt(b.outputQty)} />
            <Stat label="Cost / unit" value={`₹ ${rateFmt(b.unitCost)}`} strong />
          </>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title={blasting ? 'Consumables used' : 'Input'}>
          <Table>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th right>Qty</Th>
                <Th right>@ cost</Th>
                <Th right>Value</Th>
              </tr>
            </thead>
            <tbody>
              {b.inputs.map((i: any) => (
                <tr key={i.id}>
                  <Td>{i.item.name}</Td>
                  <Td right>{qtyFmt(i.qty, i.item.unit)}</Td>
                  <Td right>{rateFmt(i.unitCost)}</Td>
                  <Td right>{inr(i.value)}</Td>
                </tr>
              ))}
              {b.directCosts.map((c: any) => (
                <tr key={c.id}>
                  <Td colSpan={3}>{c.ledger.name} (direct)</Td>
                  <Td right>{inr(c.amount)}</Td>
                </tr>
              ))}
              <tr className="font-semibold">
                <Td colSpan={3}>Total cost</Td>
                <Td right>{inr(b.totalCost)}</Td>
              </tr>
            </tbody>
          </Table>
        </Panel>
        <Panel title="Output to stock">
          <Table>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th right>Split</Th>
                <Th right>Qty</Th>
                <Th right>Value</Th>
              </tr>
            </thead>
            <tbody>
              {b.outputs.map((o: any) => (
                <tr key={o.id}>
                  <Td>{o.item.name}</Td>
                  <Td right>{pct(o.splitPct)}</Td>
                  <Td right>{qtyFmt(o.qty, o.item.unit)}</Td>
                  <Td right>{inr(o.value)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          {b.notes && <p className="mt-3 text-sm text-muted-foreground">Notes: {b.notes}</p>}
        </Panel>
      </div>
      {cancelOpen && (
        <CancelVoucherDialog
          voucherId={b.voucher.id}
          voucherNumber={b.batchNumber}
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
