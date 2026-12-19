'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, Th, Field } from '@/components/erp/ui';
import { dateFmt, inr, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

const TYPE_LABEL: Record<string, string> = { WASHING: 'Washing', BLASTING: 'Blasting', PLANT_PROCESSING: 'Plant' };

export default function ProductionRegisterPage() {
  const period = usePeriod('month');
  const [type, setType] = useState('');
  const { data, error, loading } = useData<any[]>('/production/batches', { from: period.from, to: period.to, type });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Production Register" subtitle="Every washing, plant and blasting batch. Open a batch to see its inputs, outputs and voucher." />
      <ReportBar period={period}>
        <Field label="Type">
          <SelectInput value={type} onChange={(e) => setType(e.target.value)} className="w-40">
            <option value="">All</option>
            <option value="WASHING">Washing</option>
            <option value="BLASTING">Blasting</option>
            <option value="PLANT_PROCESSING">Plant</option>
          </SelectInput>
        </Field>
      </ReportBar>
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !data?.length ? (
          <Empty>No batches in this period.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Batch</Th>
                <Th>Type</Th>
                <Th right>Input / Holes</Th>
                <Th right>Wastage</Th>
                <Th right>Output</Th>
                <Th>Outputs</Th>
                <Th right>Total cost</Th>
                <Th right>Cost / unit</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((b) => {
                const cancelled = b.voucher?.status === 'CANCELLED';
                return (
                  <tr key={b.id} className={cancelled ? 'opacity-50 line-through' : ''}>
                    <Td>{dateFmt(b.date)}</Td>
                    <Td>
                      <Link className="font-medium underline-offset-2 hover:underline" href={`/erp/production/${b.id}`}>
                        {b.batchNumber}
                      </Link>{' '}
                      {cancelled && <Tag tone="red">Cancelled</Tag>}
                    </Td>
                    <Td>
                      <Tag tone={b.batchType === 'BLASTING' ? 'amber' : 'blue'}>{TYPE_LABEL[b.batchType]}</Tag>
                    </Td>
                    <Td right>{b.batchType === 'BLASTING' ? `${b.holesDrilled} holes` : qtyFmt(b.inputQty)}</Td>
                    <Td right>{b.batchType === 'BLASTING' ? '—' : qtyFmt(b.wastageQty)}</Td>
                    <Td right>{qtyFmt(b.outputQty)}</Td>
                    <Td className="text-xs text-muted-foreground">{b.outputs.map((o: any) => `${o.item.name} ${qtyFmt(o.qty)}`).join(', ')}</Td>
                    <Td right>{inr(b.totalCost)}</Td>
                    <Td right>{rateFmt(b.unitCost)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
