'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ledgerOptions, useLedgers } from '@/components/erp/masters';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Btn, Empty, ErrorBox, Field, Kbd, Loading, PageHeader, Panel, SelectInput, Stat, Table, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { dateFmt, inr } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

/**
 * Bank reconciliation (Alt+K): tick off each deposit / payment with the date it appears on the bank
 * statement. Balance as per bank = books − deposits not yet credited + cheques not yet presented.
 */
export default function BankRecoPage() {
  const { can } = useErp();
  const period = usePeriod('month');
  const { ledgers } = useLedgers();
  const banks = useMemo(() => ledgerOptions(ledgers, (l) => l.nature === 'BANK'), [ledgers]);
  const [ledgerId, setLedgerId] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!ledgerId && banks[0]) setLedgerId(banks[0].id);
  }, [banks, ledgerId]);
  const { data, error: loadErr, loading, reload } = useData<any>(ledgerId ? '/bank-reco' : null, { ledgerId, from: period.from, to: period.to, show: showAll ? 'all' : undefined });

  const save = async () => {
    const lines = Object.entries(edits).map(([entryId, bankDate]) => ({ entryId, bankDate: bankDate || null }));
    if (!lines.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      await erp.patch('/bank-reco', { lines });
      setEdits({});
      reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });

  return (
    <div className="mx-auto max-w-6xl" data-entry-scope>
      <PageHeader title="Bank Reconciliation" subtitle="Enter the bank date for each entry that appears on the statement. Unticked entries explain the difference." keys="Ctrl+A save" actions={<Kbd>Alt+K</Kbd>} />
      <ReportBar period={period}>
        <Field label="Bank">
          <SelectInput value={ledgerId} onChange={(e) => (setLedgerId(e.target.value), setEdits({}))} className="w-56">
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </SelectInput>
        </Field>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show cleared too
        </label>
      </ReportBar>
      {!banks.length ? (
        <Empty>No bank ledger yet. Create one in Ledgers (nature: Bank).</Empty>
      ) : loading && !data ? (
        <Loading />
      ) : loadErr ? (
        <ErrorBox error={loadErr} />
      ) : data ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Stat label="Balance as per books" value={`₹ ${inr(data.balanceAsPerBooks)}`} />
            <Stat label="Deposits not credited" value={inr(data.depositsNotCleared)} />
            <Stat label="Cheques not presented" value={inr(data.paymentsNotCleared)} />
            <Stat label="Balance as per bank" value={`₹ ${inr(data.balanceAsPerBank)}`} strong />
          </div>
          <Panel
            right={
              can('vouchers.write') && (
                <Btn onClick={save} busy={busy} disabled={!Object.keys(edits).length}>
                  Save bank dates (Ctrl+A)
                </Btn>
              )
            }
          >
            <ErrorBox error={error} />
            {!data.rows.length ? (
              <Empty>Nothing to reconcile in this period.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Voucher</Th>
                    <Th>Particulars</Th>
                    <Th>Cheque / UTR</Th>
                    <Th right>Deposit</Th>
                    <Th right>Withdrawal</Th>
                    <Th>Bank date</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r: any) => {
                    const val = edits[r.entryId] ?? r.bankDate ?? '';
                    return (
                      <tr key={r.entryId} className={r.cleared && !(r.entryId in edits) ? 'text-muted-foreground' : ''}>
                        <Td>{dateFmt(r.date)}</Td>
                        <Td>
                          <Link className="underline-offset-2 hover:underline" href={`/erp/vouchers/${r.voucherId}`}>
                            {r.voucherNumber}
                          </Link>
                        </Td>
                        <Td className="max-w-xs truncate">{r.particulars}</Td>
                        <Td>{r.instrumentNo ?? ''}</Td>
                        <Td right>{inr(r.deposit, { blankZero: true })}</Td>
                        <Td right>{inr(r.withdrawal, { blankZero: true })}</Td>
                        <Td className="w-44">
                          <TextInput type="date" aria-label={`Bank date ${r.voucherNumber}`} className="h-7" value={val} onChange={(e) => setEdits((m) => ({ ...m, [r.entryId]: e.target.value }))} disabled={!can('vouchers.write')} />
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
