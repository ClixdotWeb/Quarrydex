'use client';

import { clsx } from 'clsx';
import { useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr, num, pct, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

export default function YieldReportPage() {
  const { me } = useErp();
  const washing = me?.activeCompany?.businessType === 'WASHING_PLANT';
  const period = usePeriod('month');
  const [type, setType] = useState('');
  const { data, error, loading } = useData<any>('/reports/yield', { from: period.from, to: period.to, type });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={washing ? 'Washing Yield Report' : 'Blasting & Plant Yield Report'}
        subtitle="Daily batches, then the monthly average cost per unit = total cost ÷ total output (smooths rock / rain variation)."
      />
      <ReportBar period={period}>
        {!washing && (
          <Field label="Type">
            <SelectInput value={type} onChange={(e) => setType(e.target.value)} className="w-40">
              <option value="">All</option>
              <option value="BLASTING">Blasting</option>
              <option value="PLANT_PROCESSING">Plant</option>
            </SelectInput>
          </Field>
        )}
      </ReportBar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !data ? null : (
        <div className="space-y-4">
          <Panel title="Monthly average">
            {!data.monthly.length ? (
              <Empty>No batches in this period.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Month</Th>
                    <Th>Type</Th>
                    <Th right>Batches</Th>
                    <Th right>Holes / Input</Th>
                    <Th right>Wastage</Th>
                    <Th right>Output</Th>
                    <Th right>Yield</Th>
                    <Th right>Total cost</Th>
                    <Th right>Avg cost / unit</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.monthly.map((m: any) => (
                    <tr key={m.month + m.batchType}>
                      <Td>{m.month}</Td>
                      <Td>{m.batchType === 'BLASTING' ? 'Blasting' : m.batchType === 'WASHING' ? 'Washing' : 'Plant'}</Td>
                      <Td right>{m.batches}</Td>
                      <Td right>{m.holesDrilled ? `${m.holesDrilled} holes` : qtyFmt(m.inputQty)}</Td>
                      <Td right>{m.actualWastagePct !== null ? `${qtyFmt(m.wastageQty)} (${pct(m.actualWastagePct)})` : '—'}</Td>
                      <Td right>{qtyFmt(m.outputQty)}</Td>
                      <Td right>{m.actualYieldPerHundredHoles !== null ? `${rateFmt(m.actualYieldPerHundredHoles)} / 100 holes` : m.actualWastagePct !== null ? pct(100 - num(m.actualWastagePct)) : '—'}</Td>
                      <Td right>{inr(m.totalCost)}</Td>
                      <Td right className="font-bold">
                        ₹ {rateFmt(m.avgCostPerUnit)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
          <Panel title="Daily entries">
            {!data.daily.length ? (
              <Empty>No batches in this period.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Batch</Th>
                    <Th right>Holes / Input</Th>
                    <Th right>Wastage %</Th>
                    <Th right>Yield ratio %</Th>
                    <Th right>Estimated</Th>
                    <Th right>Output</Th>
                    <Th right>Variance</Th>
                    <Th right>Cost</Th>
                    <Th right>Cost / unit</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((b: any) => (
                    <tr key={b.batchNumber}>
                      <Td>{dateFmt(b.date)}</Td>
                      <Td>{b.batchNumber}</Td>
                      <Td right>{b.holesDrilled ? b.holesDrilled : qtyFmt(b.inputQty)}</Td>
                      <Td right>{b.wastagePct !== null ? pct(b.wastagePct) : '—'}</Td>
                      <Td right>{b.yieldRatioPct !== null ? pct(b.yieldRatioPct) : '—'}</Td>
                      <Td right>{b.estimatedOutputQty !== null ? qtyFmt(b.estimatedOutputQty) : '—'}</Td>
                      <Td right>{qtyFmt(b.outputQty)}</Td>
                      <Td right className={clsx(b.outputVariancePct !== null && num(b.outputVariancePct) < 0 && 'text-red-600', b.outputVariancePct !== null && num(b.outputVariancePct) > 0 && 'text-emerald-700')}>
                        {b.outputVariancePct !== null ? `${num(b.outputVariancePct) > 0 ? '+' : ''}${pct(b.outputVariancePct)}` : '—'}
                      </Td>
                      <Td right>{inr(b.totalCost)}</Td>
                      <Td right>{rateFmt(b.unitCost)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
