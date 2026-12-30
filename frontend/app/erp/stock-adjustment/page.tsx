'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useIdemKey } from '@/components/erp/accounting';
import { useItems } from '@/components/erp/masters';
import { Btn, ErrorBox, Field, Kbd, Loading, NumInput, PageHeader, Panel, SelectInput, Table, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { inr, num, qtyFmt, rateFmt, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';

/**
 * Physical stock count (Alt+F8): type what was actually counted; the difference from the books is posted
 * at the average cost to "Stock Shortage / Excess".
 */
export default function StockAdjustmentPage() {
  const router = useRouter();
  const { can } = useErp();
  const { items, loading, reload } = useItems();
  const [date] = useState(todayIST());
  const [division, setDivision] = useState('PLANT');
  const [reason, setReason] = useState('');
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [rates, setRates] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ id: string; voucherNumber: string } | null>(null);
  const [idemKey, renewKey] = useIdemKey();

  const active = items.filter((i) => i.isActive);
  const changed = active.filter((i) => counted[i.id] !== undefined && counted[i.id] !== '' && num(counted[i.id]) !== num(i.currentStock));
  const valueOf = (i: (typeof active)[number]) => (num(counted[i.id]) - num(i.currentStock)) * (num(i.avgCost) || num(rates[i.id]));
  const net = changed.reduce((s, i) => s + valueOf(i), 0);
  const canSave = changed.length > 0 && reason.trim().length > 0;

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    setError(null);
    try {
      const v = await erp.save<{ id: string; voucherNumber: string }>(
        '/stock-adjustments',
        { date, division, reason: reason.trim(), lines: changed.map((i) => ({ itemId: i.id, countedQty: counted[i.id], rate: rates[i.id] || undefined })) },
        idemKey,
      );
      renewKey();
      setSaved(v);
      setCounted({});
      setRates({});
      setReason('');
      reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save, Escape: () => (!changed.length || confirm('Discard the count?')) && router.push('/erp') });

  if (!can('vouchers.write')) return <ErrorBox error="Your role cannot adjust stock." />;
  return (
    <div className="mx-auto max-w-5xl" data-entry-scope>
      <PageHeader title="Stock Adjustment (physical count)" subtitle="Enter the counted quantity only for items that differ. Shortage and excess are valued at the average cost." keys="Enter next · Ctrl+A save · Esc back" actions={<Kbd>Alt+F8</Kbd>} />
      {saved && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          Saved <Link className="font-semibold underline" href={`/erp/vouchers/${saved.id}`}>{saved.voucherNumber}</Link>.
        </div>
      )}
      <Panel>
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Date">
            {/* A count is compared with today's book stock, so it is always dated today. */}
            <TextInput type="date" value={date} readOnly disabled title="A stock count is always dated today" />
          </Field>
          <Field label="Division">
            <SelectInput value={division} onChange={(e) => setDivision(e.target.value)}>
              {['PLANT', 'QUARRY', 'SALES', 'ADMIN'].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Reason" className="col-span-2">
            <TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. month-end count, rain loss" />
          </Field>
        </div>
        {loading && !items.length ? (
          <Loading />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th right>Book stock</Th>
                <Th right>Avg cost</Th>
                <Th right>Counted</Th>
                <Th right>Difference</Th>
                <Th right>Value</Th>
              </tr>
            </thead>
            <tbody>
              {active.map((i) => {
                const has = counted[i.id] !== undefined && counted[i.id] !== '';
                const diff = has ? num(counted[i.id]) - num(i.currentStock) : 0;
                return (
                  <tr key={i.id}>
                    <Td>{i.name}</Td>
                    <Td right>{qtyFmt(i.currentStock, i.unit)}</Td>
                    <Td right>
                      {num(i.avgCost) > 0 ? (
                        rateFmt(i.avgCost)
                      ) : diff > 0 ? (
                        <NumInput aria-label={`Rate for ${i.name}`} className="h-7 w-24" value={rates[i.id] ?? ''} onChange={(e) => setRates((r) => ({ ...r, [i.id]: e.target.value }))} placeholder="rate" />
                      ) : (
                        '—'
                      )}
                    </Td>
                    <Td right className="w-36">
                      <NumInput aria-label={`Counted ${i.name}`} className="h-7" value={counted[i.id] ?? ''} onChange={(e) => setCounted((c) => ({ ...c, [i.id]: e.target.value }))} />
                    </Td>
                    <Td right className={diff < 0 ? 'text-red-600' : diff > 0 ? 'text-emerald-700' : ''}>{has && diff !== 0 ? qtyFmt(diff, i.unit) : ''}</Td>
                    <Td right>{has && diff !== 0 ? inr(valueOf(i)) : ''}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{changed.length} item(s) to adjust</span>
          <span className="font-semibold tabular-nums">{net < 0 ? `Shortage ₹ ${inr(-net)}` : net > 0 ? `Excess ₹ ${inr(net)}` : ''}</span>
        </div>
        <div className="mt-3 space-y-3">
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => router.push('/erp')}>
              Back (Esc)
            </Btn>
            <Btn onClick={save} busy={busy} disabled={!canSave}>
              Post adjustment (Ctrl+A)
            </Btn>
          </div>
        </div>
      </Panel>
    </div>
  );
}
