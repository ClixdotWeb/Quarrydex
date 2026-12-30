'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Btn, Empty, ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, Th } from '@/components/erp/ui';
import { dateFmt, inr } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

/** Credit / debit note register (sales returns and purchase returns). */
export default function NotesRegisterPage() {
  const { can } = useErp();
  const period = usePeriod('month');
  const [kind, setKind] = useState('');
  const { data, error, loading } = useData<any[]>('/notes', { kind, from: period.from, to: period.to });
  const rows = data ?? [];
  const total = (k: string) => rows.filter((r) => r.kind === k && r.status === 'POSTED').reduce((s, r) => s + Number(r.totalAmount), 0);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Credit / Debit Notes"
        subtitle="Sales returns and allowances (credit notes), purchase returns and claims (debit notes)."
        actions={
          can('vouchers.write') && (
            <>
              <Link href="/erp/notes/credit">
                <Btn variant="outline">New credit note (Ctrl+F8)</Btn>
              </Link>
              <Link href="/erp/notes/debit">
                <Btn variant="outline">New debit note (Ctrl+F9)</Btn>
              </Link>
            </>
          )
        }
      />
      <ReportBar period={period}>
        <Field label="Show">
          <SelectInput value={kind} onChange={(e) => setKind(e.target.value)} className="w-44">
            <option value="">Both</option>
            <option value="CREDIT">Credit notes</option>
            <option value="DEBIT">Debit notes</option>
          </SelectInput>
        </Field>
      </ReportBar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <Panel right={<span className="text-xs text-muted-foreground tabular-nums">Credit ₹ {inr(total('CREDIT'))} · Debit ₹ {inr(total('DEBIT'))}</span>}>
          {!rows.length ? (
            <Empty>No notes in this period.</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>No.</Th>
                  <Th>Date</Th>
                  <Th>Type</Th>
                  <Th>Party</Th>
                  <Th>Against</Th>
                  <Th>Reason</Th>
                  <Th right>Value</Th>
                  <Th right>GST</Th>
                  <Th right>Total</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((n) => (
                  <tr key={n.id} className={n.status === 'CANCELLED' ? 'opacity-50 line-through' : ''}>
                    <Td>
                      <Link className="underline-offset-2 hover:underline" href={`/erp/vouchers/${n.voucherId}`}>
                        {n.noteNumber}
                      </Link>
                    </Td>
                    <Td>{dateFmt(n.date)}</Td>
                    <Td>
                      <Tag tone={n.kind === 'CREDIT' ? 'blue' : 'amber'}>{n.kind === 'CREDIT' ? 'Credit' : 'Debit'}</Tag> {n.withGoods ? 'goods' : 'amount'}
                    </Td>
                    <Td>{n.party}</Td>
                    <Td>{n.againstRef ?? '—'}</Td>
                    <Td className="max-w-xs truncate">{n.reason}</Td>
                    <Td right>{inr(n.taxableAmount)}</Td>
                    <Td right>{inr(n.taxAmount, { blankZero: true })}</Td>
                    <Td right className="font-semibold">{inr(n.totalAmount)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Panel>
      )}
    </div>
  );
}
