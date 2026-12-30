'use client';

import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { notFound, useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useAccountingSettings, useIdemKey, useOpenBills } from '@/components/erp/accounting';
import { itemOptions, ledgerOptions, useItems, useLedgers } from '@/components/erp/masters';
import { Picker } from '@/components/erp/Picker';
import { Btn, ErrorBox, Field, Kbd, NumInput, PageHeader, Panel, SelectInput, TextInput } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { dateFmt, fromPaise, inr, num, qtyFmt, toPaise, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

const KINDS = {
  credit: {
    api: '/credit-notes',
    title: 'Credit Note',
    key: 'Ctrl+F8',
    help: 'Goods returned by a customer, or an allowance / rate difference given to them. Reduces what the customer owes.',
    partyNatures: ['CUSTOMER', 'CASH', 'BANK'],
    partyLabel: 'Customer',
    billSide: 'DR' as const,
  },
  debit: {
    api: '/debit-notes',
    title: 'Debit Note',
    key: 'Ctrl+F9',
    help: 'Goods sent back to a supplier, or a claim on them (rate difference, shortage). Reduces what you owe the supplier.',
    partyNatures: ['SUPPLIER', 'CASH', 'BANK'],
    partyLabel: 'Supplier',
    billSide: 'CR' as const,
  },
};

interface Line {
  key: number;
  itemId: string | null;
  qty: string;
  rate: string;
}
let seq = 1;
const newLine = (): Line => ({ key: seq++, itemId: null, qty: '', rate: '' });

export default function NotePage() {
  const { kind } = useParams<{ kind: string }>();
  if (!KINDS[kind as keyof typeof KINDS]) notFound();
  return <NoteForm key={kind} kind={kind as keyof typeof KINDS} />;
}

function NoteForm({ kind }: { kind: keyof typeof KINDS }) {
  const cfg = KINDS[kind];
  const router = useRouter();
  const { can } = useErp();
  const { ledgers } = useLedgers();
  const { items, reload: reloadItems } = useItems();
  const acc = useAccountingSettings();
  const [date, setDate] = useState(todayIST());
  const [partyId, setPartyId] = useState<string | null>(null);
  const [withGoods, setWithGoods] = useState(true);
  const [invoiceId, setInvoiceId] = useState('');
  const [purchaseId, setPurchaseId] = useState('');
  const [billId, setBillId] = useState('');
  const [againstRef, setAgainstRef] = useState('');
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [gstRate, setGstRate] = useState('');
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ id: string; noteNumber: string; totalAmount: string; voucherId: string } | null>(null);
  const [idemKey, renewKey] = useIdemKey();

  const parties = useMemo(() => ledgerOptions(ledgers, (l) => cfg.partyNatures.includes(l.nature)), [ledgers, cfg]);
  const itemOpts = useMemo(() => itemOptions(items.filter((i) => (kind === 'credit' ? i.category === 'FINISHED_GOOD' : true))), [items, kind]);
  const bills = useOpenBills(partyId).filter((b) => b.side === cfg.billSide);
  // The source document of the goods: the server allows returning only what is left on it (sold/bought − returned).
  const yearAgo = useMemo(() => { const d = new Date(todayIST() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 365); return d.toISOString().slice(0, 10); }, []);
  const invoices = useData<any[]>(kind === 'credit' && partyId ? '/sales-invoices' : null, { from: yearAgo });
  const partyInvoices = (invoices.data ?? []).filter((i) => i.customerId === partyId && i.status === 'POSTED');
  const purchases = useData<any[]>(kind === 'debit' && partyId ? '/purchases' : null, { from: yearAgo });
  const partyPurchases = (purchases.data ?? []).filter((p) => p.supplierId === partyId && p.status === 'POSTED');

  const valid = lines.filter((l) => l.itemId && num(l.qty) > 0 && l.rate !== '');
  const goodsTotal = valid.reduce((s, l) => s + toPaise(num(l.qty) * num(l.rate)), 0);
  const total = withGoods ? goodsTotal : toPaise(amount);
  const canSave = !!partyId && reason.trim().length > 0 && total > 0 && (!withGoods || valid.length === lines.filter((l) => l.itemId || l.qty || l.rate).length);
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    setError(null);
    try {
      const inv = partyInvoices.find((i) => i.id === invoiceId);
      const pur = partyPurchases.find((p) => p.id === purchaseId);
      const n = await erp.save<any>(
        cfg.api,
        {
          date,
          partyLedgerId: partyId,
          withGoods,
          reason: reason.trim(),
          againstRef: againstRef || inv?.invoiceNumber || pur?.supplierInvoiceNo || pur?.voucherNumber || bills.find((b) => b.id === billId)?.refNo || undefined,
          againstInvoiceId: withGoods && invoiceId ? invoiceId : undefined,
          againstPurchaseId: withGoods && purchaseId ? purchaseId : undefined,
          againstBillRefId: billId || undefined,
          ...(withGoods ? { lines: valid.map((l) => ({ itemId: l.itemId, qty: l.qty, rate: l.rate })) } : { amount, gstRate: gstRate || undefined }),
        },
        idemKey,
      );
      renewKey();
      setSaved(n);
      setLines([newLine()]);
      setReason('');
      setAmount('');
      setBillId('');
      setInvoiceId('');
      setPurchaseId('');
      setAgainstRef('');
      reloadItems();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const dirty = !!partyId || !!reason || lines.some((l) => l.itemId || l.qty);
  useHotkeys({
    'Ctrl+Enter': save,
    'Alt+A': () => withGoods && setLines((ls) => [...ls, newLine()]),
    Escape: () => (!dirty || confirm('Discard this note?')) && router.push('/erp'),
  });

  if (!can('vouchers.write')) return <ErrorBox error="Your role cannot post notes." />;

  return (
    <div className="mx-auto max-w-4xl" data-entry-scope>
      <PageHeader title={cfg.title} subtitle={cfg.help} keys="Enter next · Alt+A add line · Ctrl+A save · Esc back" actions={<Kbd>{cfg.key}</Kbd>} />
      {saved && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          Saved {saved.noteNumber} for ₹ {inr(saved.totalAmount)} —{' '}
          <Link className="font-semibold underline" href={`/erp/vouchers/${saved.voucherId}`}>
            view entries
          </Link>
          . Next note ready.
        </div>
      )}
      <Panel>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Date">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={cfg.partyLabel} className="col-span-2 md:col-span-3">
            <Picker options={parties} value={partyId} onChange={(id) => (setPartyId(id), setBillId(''), setInvoiceId(''), setPurchaseId(''))} placeholder={`Type ${cfg.partyLabel.toLowerCase()} name…`} autoFocus />
          </Field>
          <Field label="Type" className="col-span-2">
            <SelectInput value={withGoods ? 'goods' : 'amount'} onChange={(e) => setWithGoods(e.target.value === 'goods')}>
              <option value="goods">{kind === 'credit' ? 'Goods returned (stock comes back)' : 'Goods sent back (stock goes out)'}</option>
              <option value="amount">Amount only (rate difference / discount / claim)</option>
            </SelectInput>
          </Field>
          {kind === 'credit' && withGoods && (
            <Field label="From invoice" className="col-span-2" hint="Returned stock goes back at the cost it left with.">
              <SelectInput value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} disabled={!partyId}>
                <option value="">— any (today’s average cost) —</option>
                {partyInvoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoiceNumber} · {dateFmt(i.date)} · ₹ {inr(i.total)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
          {kind === 'debit' && withGoods && (
            <Field label="From purchase" className="col-span-2" hint="Then no more than was bought on it (less earlier returns) can go back.">
              <SelectInput value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)} disabled={!partyId}>
                <option value="">— not linked —</option>
                {partyPurchases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.supplierInvoiceNo || p.voucherNumber} · {dateFmt(p.date)} · ₹ {inr(p.total)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
          <Field label="Settle against bill" className="col-span-2" hint="Leave empty to keep it On Account.">
            <SelectInput value={billId} onChange={(e) => setBillId(e.target.value)} disabled={!partyId}>
              <option value="">— On Account —</option>
              {bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.refNo} · {dateFmt(b.date)} · pending ₹ {inr(b.outstanding)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Their ref. no." className="col-span-2">
            <TextInput value={againstRef} onChange={(e) => setAgainstRef(e.target.value)} placeholder="Original bill no. (optional)" />
          </Field>
        </div>

        {withGoods ? (
          <div className="mt-4">
            <div className="grid grid-cols-[1fr_8rem_8rem_8rem_2rem] gap-2 border-b border-border pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Item</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Rate</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            {lines.map((l) => {
              const it = items.find((i) => i.id === l.itemId);
              return (
                <div key={l.key} className="grid grid-cols-[1fr_8rem_8rem_8rem_2rem] items-center gap-2 py-1.5">
                  <div>
                    <Picker options={itemOpts} value={l.itemId} onChange={(id) => update(l.key, { itemId: id, rate: l.rate || (kind === 'credit' ? items.find((i) => i.id === id)?.saleRate ?? '' : items.find((i) => i.id === id)?.avgCost ?? '') })} placeholder="Item…" />
                    {it && <div className="mt-0.5 text-[11px] text-muted-foreground">In stock {qtyFmt(it.currentStock, it.unit)}</div>}
                  </div>
                  <NumInput aria-label="Quantity" value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} />
                  <NumInput aria-label="Rate" value={l.rate} onChange={(e) => update(l.key, { rate: e.target.value })} />
                  <span className="text-right text-sm tabular-nums">{inr(num(l.qty) * num(l.rate))}</span>
                  <button type="button" tabIndex={-1} aria-label="Remove line" className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-red-600" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : ls))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
            <button type="button" className="mt-1 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => setLines((ls) => [...ls, newLine()])}>
              <Plus className="h-3.5 w-3.5" /> Add line (Alt+A)
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="Amount (before GST)">
              <NumInput value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            {acc.data?.gst.enabled && (
              <Field label="GST %">
                <NumInput value={gstRate} onChange={(e) => setGstRate(e.target.value)} placeholder="0" />
              </Field>
            )}
          </div>
        )}

        <Field label="Reason" className="mt-4">
          <TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder={kind === 'credit' ? 'e.g. wet sand returned' : 'e.g. stones found in the dust'} onLastEnter={save} />
        </Field>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{acc.data?.gst.enabled ? 'GST is added on save from the item rates.' : ''}</span>
          <span className="font-semibold tabular-nums">Total ₹ {inr(fromPaise(total))}</span>
        </div>
        <div className="mt-3 space-y-3">
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => router.push('/erp')}>
              Back (Esc)
            </Btn>
            <Btn onClick={save} busy={busy} disabled={!canSave}>
              Save {cfg.title.toLowerCase()} (Ctrl+A)
            </Btn>
          </div>
        </div>
      </Panel>
    </div>
  );
}
