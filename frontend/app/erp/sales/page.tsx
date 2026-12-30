'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useAccountingSettings, useIdemKey } from '@/components/erp/accounting';
import { LineItems } from '@/components/erp/LineItems';
import { CreateLedgerDialog, itemOptions, ledgerOptions, useItems, useLedgers } from '@/components/erp/masters';
import { Picker } from '@/components/erp/Picker';
import { Btn, ErrorBox, Field, Kbd, PageHeader, Panel, TextInput } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { fromPaise, inr, num, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';

interface Line {
  key: number;
  itemId: string | null;
  qty: string;
  baseRate: string;
  transportRate: string;
}
let seq = 1;
const newLine = (): Line => ({ key: seq++, itemId: null, qty: '', baseRate: '', transportRate: '' });

// Same rounding as the server: billed rate = base + transport; line = round(qty × billed).
const billed = (l: Line) => Math.round((num(l.baseRate) + num(l.transportRate)) * 100);
const lineTotal = (l: Line) => Math.round(num(l.qty) * billed(l));
const transportPart = (l: Line) => Math.round(num(l.qty) * num(l.transportRate) * 100);

export default function SalesPage() {
  const router = useRouter();
  const { can } = useErp();
  const { ledgers, reload: reloadLedgers } = useLedgers();
  const { items, reload: reloadItems } = useItems();
  const [date, setDate] = useState(todayIST());
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [vehicleNo, setVehicleNo] = useState('');
  const [narration, setNarration] = useState('');
  const [splitTransport, setSplitTransport] = useState(true);
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const [idemKey] = useIdemKey();
  const acc = useAccountingSettings();

  const customerOptions = useMemo(() => ledgerOptions(ledgers, (l) => ['CUSTOMER', 'CASH', 'BANK'].includes(l.nature)), [ledgers]);
  const itemOpts = useMemo(() => itemOptions(items, (i) => i.category === 'FINISHED_GOOD'), [items]);
  // Picking an item fills its usual sale rate (Items → Edit) when the base rate is still empty.
  const setRows = (fn: (rs: Line[]) => Line[]) =>
    setLines((prev) =>
      fn(prev).map((l) => {
        const before = prev.find((p) => p.key === l.key);
        const rate = l.itemId && items.find((i) => i.id === l.itemId)?.saleRate;
        return l.itemId && before?.itemId !== l.itemId && !l.baseRate && rate ? { ...l, baseRate: String(Number(rate)) } : l;
      }),
    );
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const transport = lines.reduce((s, l) => s + transportPart(l), 0);
  const touched = lines.filter((l) => l.itemId || l.qty || l.baseRate);
  const valid = touched.filter((l) => l.itemId && num(l.qty) > 0 && l.baseRate !== '');
  const canSave = !!customerId && valid.length > 0 && valid.length === touched.length && total > 0;

  // Warn before the server does: quantity above stock.
  const short = valid
    .map((l) => ({ l, item: items.find((i) => i.id === l.itemId) }))
    .filter(({ l, item }) => item && num(l.qty) > num(item.currentStock))
    .map(({ item }) => item!.name);

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    setError(null);
    try {
      const inv = await erp.save<{ id: string }>('/sales-invoices', {
        date,
        customerLedgerId: customerId,
        vehicleNo: vehicleNo || undefined,
        narration: narration || undefined,
        splitTransport,
        lines: valid.map((l) => ({ itemId: l.itemId, qty: l.qty, baseRate: l.baseRate, transportRate: l.transportRate || '0' })),
      }, idemKey);
      reloadItems();
      router.push(`/erp/sales/${inv.id}?new=1`);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const dirty = !!customerId || lines.some((l) => l.itemId || l.qty);
  useHotkeys({
    'Ctrl+Enter': save,
    'Alt+A': () => setLines((ls) => [...ls, newLine()]),
    Escape: () => (!dirty || confirm('Discard this invoice?')) && router.push('/erp'),
  });

  if (!can('vouchers.write')) return <ErrorBox error="Your role cannot raise sales invoices." />;

  return (
    <div className="mx-auto max-w-5xl" data-entry-scope>
      <PageHeader
        title="Sales Invoice"
        subtitle="Vehicle rent is bundled into the rate: the customer sees one rate (base + transport) per line."
        keys="Enter next · Ctrl+A save · Esc back"
        actions={<Kbd>F8</Kbd>}
      />
      {acc.data?.gst.enabled && (
        <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
          GST is on. Output GST (CGST + SGST, or IGST for another state) is added from each item’s GST rate. Set rates in Items.
        </div>
      )}
      <Panel>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Date">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Customer / Cash" className="col-span-2">
            <Picker autoFocus options={customerOptions} value={customerId} onChange={setCustomerId} placeholder="Type customer…" onCreate={(n) => setCreating(n)} />
          </Field>
          <Field label="Vehicle no.">
            <TextInput value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value.toUpperCase())} placeholder="KL-07-AB-1234" />
          </Field>
        </div>
        <LineItems<Line>
          rows={lines}
          setRows={setRows}
          newRow={newLine}
          itemOptions={itemOpts}
          cols={[
            { key: 'qty', label: 'Qty', width: '6rem' },
            { key: 'baseRate', label: 'Base rate', width: '7rem' },
            { key: 'transportRate', label: 'Transport / unit', width: '7rem', placeholder: '0' },
          ]}
          computedLabel="Billed rate · Amount"
          computed={(l) =>
            l.baseRate || l.transportRate ? (
              <span>
                <span className="mr-2 text-xs font-normal text-muted-foreground">@{inr(fromPaise(billed(l)))}</span>
                {inr(fromPaise(lineTotal(l)), { blankZero: true })}
              </span>
            ) : null
          }
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={splitTransport} onChange={(e) => setSplitTransport(e.target.checked)} />
            Book transport part (₹ {inr(fromPaise(transport))}) as Transport Income under Vehicle division (internal only)
          </label>
          <span className="text-base font-bold tabular-nums">Invoice total ₹ {inr(fromPaise(total))}</span>
        </div>
        {short.length > 0 && <p className="mt-2 text-xs font-medium text-amber-700">Not enough stock for: {short.join(', ')}</p>}
        <Field label="Narration (internal)" className="mt-3">
          <TextInput value={narration} onChange={(e) => setNarration(e.target.value)} onLastEnter={save} />
        </Field>
        <div className="mt-4 space-y-3">
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => router.push('/erp')}>
              Back (Esc)
            </Btn>
            <Btn onClick={save} busy={busy} disabled={!canSave}>
              Save & print (Ctrl+A)
            </Btn>
          </div>
        </div>
      </Panel>
      {creating !== null && (
        <CreateLedgerDialog
          initialName={creating}
          defaultNature="CUSTOMER"
          onClose={() => setCreating(null)}
          onCreated={(l) => {
            reloadLedgers();
            setCustomerId(l.id);
            setCreating(null);
          }}
        />
      )}
    </div>
  );
}
