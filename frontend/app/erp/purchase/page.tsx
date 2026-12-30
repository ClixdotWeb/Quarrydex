'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useAccountingSettings, useIdemKey } from '@/components/erp/accounting';
import { LineItems } from '@/components/erp/LineItems';
import { CreateLedgerDialog, itemOptions, ledgerOptions, useItems, useLedgers } from '@/components/erp/masters';
import { Picker } from '@/components/erp/Picker';
import { Btn, ErrorBox, Field, Kbd, PageHeader, Panel, SelectInput, TextInput } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { fromPaise, inr, num, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface Line {
  key: number;
  itemId: string | null;
  qty: string;
  rate: string;
  /** Qty and rate are per Load (the item's second unit); stock still goes in CFT. */
  inAlt: boolean;
}
let seq = 1;
const newLine = (): Line => ({ key: seq++, itemId: null, qty: '', rate: '', inAlt: false });

export default function PurchasePage() {
  const router = useRouter();
  const { can } = useErp();
  const { ledgers, reload: reloadLedgers } = useLedgers();
  const { items, reload: reloadItems } = useItems();
  const divisions = useData<{ id: string; code: string; name: string }[]>('/divisions');
  const [date, setDate] = useState(todayIST());
  const [division, setDivision] = useState('ADMIN');
  const [partyId, setPartyId] = useState<string | null>(null);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [narration, setNarration] = useState('');
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ id: string; voucherNumber: string; totalAmount: string } | null>(null);
  const [creating, setCreating] = useState<string | null>(null);
  const [idemKey, renewKey] = useIdemKey();
  const acc = useAccountingSettings();

  const partyOptions = useMemo(() => ledgerOptions(ledgers, (l) => ['SUPPLIER', 'CASH', 'BANK'].includes(l.nature)), [ledgers]);
  const itemOpts = useMemo(() => itemOptions(items), [items]);
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const lineTotal = (l: Line) => Math.round(num(l.qty) * num(l.rate) * 100);
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const valid = lines.filter((l) => l.itemId && num(l.qty) > 0 && l.rate !== '');
  const canSave = !!partyId && valid.length > 0 && valid.length === lines.filter((l) => l.itemId || l.qty || l.rate).length && total > 0;

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    setError(null);
    try {
      const v = await erp.save<any>('/purchases', {
        date,
        division,
        partyLedgerId: partyId,
        supplierInvoiceNo: invoiceNo || undefined,
        narration: narration || undefined,
        lines: valid.map((l) => ({ itemId: l.itemId, qty: l.qty, rate: l.rate, inAltUnit: l.inAlt && !!itemById.get(l.itemId!)?.altUnit })),
      }, idemKey);
      renewKey();
      setSaved(v);
      setLines([newLine()]);
      setInvoiceNo('');
      setNarration('');
      reloadItems();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const dirty = !!partyId || lines.some((l) => l.itemId || l.qty);
  useHotkeys({
    'Ctrl+Enter': save,
    'Alt+A': () => setLines((ls) => [...ls, newLine()]),
    Escape: () => (!dirty || confirm('Discard this purchase?')) && router.push('/erp'),
  });

  if (!can('vouchers.write')) return <ErrorBox error="Your role cannot post purchases." />;

  return (
    <div className="mx-auto max-w-4xl" data-entry-scope>
      <PageHeader title="Purchase" subtitle="Stock bought on credit or for cash. Raises stock at weighted average cost." keys="Enter next · Ctrl+A save · Esc back" actions={<Kbd>F9</Kbd>} />
      {saved && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          Saved <Link className="font-semibold underline" href={`/erp/vouchers/${saved.id}`}>{saved.voucherNumber}</Link> for ₹ {inr(saved.totalAmount)}.
        </div>
      )}
      {acc.data?.gst.enabled && (
        <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
          GST is on. Input GST is added from each item’s GST rate and taken as input tax credit. Set rates in Items.
        </div>
      )}
      <Panel>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Date">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Supplier / Cash / Bank" className="col-span-2">
            <Picker autoFocus options={partyOptions} value={partyId} onChange={setPartyId} placeholder="Type supplier…" onCreate={(n) => setCreating(n)} />
          </Field>
          <Field label="Supplier bill no.">
            <TextInput value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
          </Field>
          <Field label="Division">
            <SelectInput value={division} onChange={(e) => setDivision(e.target.value)}>
              {(divisions.data ?? []).map((d) => (
                <option key={d.id} value={d.code}>
                  {d.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
        <LineItems<Line>
          rows={lines}
          setRows={setLines}
          newRow={newLine}
          itemOptions={itemOpts}
          unitCol={{
            label: 'Unit',
            width: '9rem',
            render: (l, update) => {
              const it = l.itemId ? itemById.get(l.itemId) : undefined;
              if (!it) return <span className="text-xs text-muted-foreground">—</span>;
              if (!it.altUnit) return <span className="text-sm">{it.unit}</span>;
              const stockQty = num(l.qty) * num(it.altFactor);
              return (
                <div>
                  <SelectInput aria-label="Unit" value={l.inAlt ? 'alt' : 'main'} onChange={(e) => update({ inAlt: e.target.value === 'alt' })}>
                    <option value="main">{it.unit}</option>
                    <option value="alt">{it.altUnit}</option>
                  </SelectInput>
                  {l.inAlt && (
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      1 {it.altUnit} = {num(it.altFactor)} {it.unit}
                      {num(l.qty) > 0 && <> · stock +{stockQty.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {it.unit}</>}
                    </div>
                  )}
                </div>
              );
            },
          }}
          cols={[
            { key: 'qty', label: 'Qty', width: '7rem' },
            { key: 'rate', label: 'Rate', width: '7rem' },
          ]}
          computedLabel="Amount"
          computed={(l) => inr(fromPaise(lineTotal(l)), { blankZero: true })}
        />
        <div className="mt-3 flex justify-end border-t border-border pt-2 text-base font-bold tabular-nums">Total ₹ {inr(fromPaise(total))}</div>
        <Field label="Narration" className="mt-3">
          <TextInput value={narration} onChange={(e) => setNarration(e.target.value)} onLastEnter={save} />
        </Field>
        <div className="mt-4 space-y-3">
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => router.push('/erp')}>
              Back (Esc)
            </Btn>
            <Btn onClick={save} busy={busy} disabled={!canSave}>
              Save purchase (Ctrl+A)
            </Btn>
          </div>
        </div>
      </Panel>
      {creating !== null && (
        <CreateLedgerDialog
          initialName={creating}
          defaultNature="SUPPLIER"
          onClose={() => setCreating(null)}
          onCreated={(l) => {
            reloadLedgers();
            setPartyId(l.id);
            setCreating(null);
          }}
        />
      )}
    </div>
  );
}
