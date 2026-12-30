'use client';

import { useState } from 'react';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Empty, ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, Th } from '@/components/erp/ui';
import { useData } from '@/lib/erp/useData';

const MODULES = ['VOUCHER', 'LEDGER', 'ITEM', 'MEMBER', 'USERS', 'SETTINGS', 'FINANCIAL_YEAR', 'BANK_RECO', 'COST_CENTRE', 'LEDGER_GROUP'];

const show = (v: any) => {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'object') return String(v);
  return Object.entries(v)
    .filter(([, x]) => x !== undefined)
    .map(([k, x]) => `${k}: ${typeof x === 'object' && x !== null ? JSON.stringify(x) : x}`)
    .join(' · ');
};

/** Who changed what and when: vouchers, cancellations, masters, settings, locks, year close. */
export default function AuditPage() {
  const period = usePeriod('month');
  const [module, setModule] = useState('');
  const { data, error, loading } = useData<any[]>('/audit', { from: period.from, to: period.to, module });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Audit Trail" subtitle="Every entry, cancellation and master / settings change with the user, time, and before → after." />
      <ReportBar period={period}>
        <Field label="Area">
          <SelectInput value={module} onChange={(e) => setModule(e.target.value)} className="w-44">
            <option value="">All</option>
            {MODULES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </SelectInput>
        </Field>
      </ReportBar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <Panel>
          {!data?.length ? (
            <Empty>Nothing recorded in this period.</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>When</Th>
                  <Th>User</Th>
                  <Th>Action</Th>
                  <Th>Before</Th>
                  <Th>After</Th>
                </tr>
              </thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id}>
                    <Td className="whitespace-nowrap text-xs">{new Date(a.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</Td>
                    <Td>{a.user ?? '—'}</Td>
                    <Td>
                      <Tag tone={a.action === 'CANCEL' ? 'red' : a.action === 'CREATE' ? 'green' : 'neutral'}>{a.action}</Tag> <span className="text-xs">{a.module}</span>
                    </Td>
                    <Td className="max-w-xs break-words text-xs text-muted-foreground">{show(a.oldValue)}</Td>
                    <Td className="max-w-sm break-words text-xs">{show(a.newValue)}</Td>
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
