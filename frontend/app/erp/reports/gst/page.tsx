'use client';

import Link from 'next/link';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Loading, PageHeader, Panel, Stat, Table, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr, pct } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

/** GST summary: output tax, input tax credit, net payable, and GSTR-1 style lists (B2B, B2C, HSN). */
export default function GstPage() {
  const period = usePeriod('month');
  const { data, error, loading } = useData<any>('/reports/gst', { from: period.from, to: period.to });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="GST Summary" subtitle="Tax on sales (output), tax on purchases (input credit) and what is payable for the period." />
      <ReportBar period={period} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-3">
          {!data.enabled && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              GST is turned off for this company. Turn it on in <Link className="underline" href="/erp/accounts">Accounts setup</Link> once the GST registration and rates are confirmed.
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            {['CGST', 'SGST', 'IGST'].map((k) => (
              <Stat key={k} label={`Output ${k}`} value={inr(data.output.byKind.find((x: any) => x.kind === k)?.amount)} />
            ))}
            <Stat label="Input tax credit" value={inr(data.input.total)} />
            <Stat label="Net GST payable" value={`₹ ${inr(data.netPayable)}`} strong />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {(['output', 'input'] as const).map((side) => (
              <Panel key={side} title={side === 'output' ? 'Output tax by rate' : 'Input tax by rate'}>
                {!data[side].byRate.length ? (
                  <Empty>None.</Empty>
                ) : (
                  <Table>
                    <thead>
                      <tr>
                        <Th>Rate</Th>
                        <Th right>Taxable</Th>
                        <Th right>Tax</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {data[side].byRate.map((r: any) => (
                        <tr key={r.rate}>
                          <Td>{pct(r.rate)}</Td>
                          <Td right>{inr(r.taxable)}</Td>
                          <Td right>{inr(r.tax)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Panel>
            ))}
          </div>
          <Panel title="B2B invoices (customers with GSTIN)">
            {!data.b2b.length ? (
              <Empty>None.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Invoice</Th>
                    <Th>Date</Th>
                    <Th>Party</Th>
                    <Th>GSTIN</Th>
                    <Th right>Taxable</Th>
                    <Th right>Tax</Th>
                    <Th right>Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.b2b.map((b: any) => (
                    <tr key={b.invoiceNumber}>
                      <Td>{b.invoiceNumber}</Td>
                      <Td>{dateFmt(b.date)}</Td>
                      <Td>{b.party}</Td>
                      <Td className="font-mono text-xs">{b.gstin}</Td>
                      <Td right>{inr(b.taxable)}</Td>
                      <Td right>{inr(b.tax)}</Td>
                      <Td right>{inr(b.total)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
          <div className="grid gap-3 md:grid-cols-2">
            <Panel title="B2C (no GSTIN)">
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Invoices" value={data.b2c.invoices} />
                <Stat label="Taxable" value={inr(data.b2c.taxable)} />
                <Stat label="Tax" value={inr(data.b2c.tax)} />
              </div>
            </Panel>
            <Panel title="HSN summary (sales)">
              {!data.hsn.length ? (
                <Empty>None.</Empty>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>HSN</Th>
                      <Th right>Taxable</Th>
                      <Th right>Tax</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.hsn.map((h: any) => (
                      <tr key={h.hsnCode}>
                        <Td>{h.hsnCode}</Td>
                        <Td right>{inr(h.taxable)}</Td>
                        <Td right>{inr(h.tax)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
