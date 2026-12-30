'use client';

import { clsx } from 'clsx';
import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { notFound, useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Allocation, BillAllocator, useIdemKey } from '@/components/erp/accounting';
import { CreateLedgerDialog, Ledger, ledgerOptions, useLedgers } from '@/components/erp/masters';
import { Picker } from '@/components/erp/Picker';
import { Btn, ErrorBox, Field, Kbd, NumInput, PageHeader, Panel, SelectInput, TextInput } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { fromPaise, inr, toPaise, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

const TYPES = {
  payment: { api: 'PAYMENT', title: 'Payment Voucher', key: 'F5', help: 'Money going out: debit the expense / party, credit Cash or Bank.', first: 'Dr' as const, defaultDivision: 'ADMIN' },
  receipt: { api: 'RECEIPT', title: 'Receipt Voucher', key: 'F6', help: 'Money coming in: debit Cash or Bank, credit the customer / income.', first: 'Dr' as const, defaultDivision: 'SALES' },
  journal: { api: 'JOURNAL', title: 'Journal Voucher', key: 'F7', help: 'Adjustments and commissions: e.g. Dr Commission Expense, Cr Agent.', first: 'Dr' as const, defaultDivision: 'ADMIN' },
  contra: { api: 'CONTRA', title: 'Contra Voucher', key: 'F4', help: 'Cash ↔ Bank only: deposits and withdrawals.', first: 'Dr' as const, defaultDivision: 'ADMIN' },
};

interface Row {
  key: number;
  side: 'Dr' | 'Cr';
  ledgerId: string | null;
  amount: string;
  costCentreId?: string;
  allocations?: Allocation[];
}

let rowSeq = 1;
const newRow = (side: 'Dr' | 'Cr', amount = ''): Row => ({ key: rowSeq++, side, ledgerId: null, amount });

export default function VoucherEntryPage() {
  const params = useParams<{ type: string }>();
  const cfg = TYPES[params.type as keyof typeof TYPES];
  if (!cfg) notFound();
  return <VoucherForm key={params.type} type={params.type as keyof typeof TYPES} />;
}

function VoucherForm({ type }: { type: keyof typeof TYPES }) {
  const cfg = TYPES[type];
  const router = useRouter();
  const { can } = useErp();
  const { ledgers, reload: reloadLedgers } = useLedgers();
  const divisions = useData<{ id: string; code: string; name: string }[]>('/divisions');
  const [date, setDate] = useState(todayIST());
  // Opened from Employees / Vehicles / Machineries / Parties: ?dr=<ledger>&cr=<ledger>&division=VEHICLE&narration=...
  const sp = useSearchParams();
  const [division, setDivision] = useState(sp.get('division') || cfg.defaultDivision);
  const [referenceNo, setReferenceNo] = useState('');
  const [narration, setNarration] = useState(sp.get('narration') ?? '');
  const [rows, setRows] = useState<Row[]>(() => [
    { ...newRow('Dr'), ledgerId: sp.get('dr') || null },
    { ...newRow('Cr'), ledgerId: sp.get('cr') || null },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ id: string; voucherNumber: string } | null>(null);
  const [creating, setCreating] = useState<{ rowKey: number; name: string } | null>(null);
  const [instrumentNo, setInstrumentNo] = useState('');
  const [instrumentDate, setInstrumentDate] = useState('');
  const [idemKey, renewKey] = useIdemKey();
  const costCentres = useData<{ id: string; name: string; kind: string; isActive: boolean }[]>('/cost-centres');
  const ledgerById = useMemo(() => new Map(ledgers.map((l) => [l.id, l])), [ledgers]);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (divisions.data && !divisions.data.some((d) => d.code === division)) setDivision(divisions.data[0]?.code ?? 'ADMIN');
  }, [divisions.data, division]);

  // Contra rows may only use cash / bank ledgers; stock ledgers never appear here (they move via stock vouchers).
  const options = useMemo(
    () => ledgerOptions(ledgers, (l: Ledger) => l.nature !== 'STOCK' && (type !== 'contra' || l.nature === 'CASH' || l.nature === 'BANK')),
    [ledgers, type],
  );

  const dr = rows.filter((r) => r.side === 'Dr').reduce((s, r) => s + toPaise(r.amount), 0);
  const cr = rows.filter((r) => r.side === 'Cr').reduce((s, r) => s + toPaise(r.amount), 0);
  const diff = dr - cr;
  const complete = rows.filter((r) => r.ledgerId && toPaise(r.amount) > 0);
  const canSave = complete.length >= 2 && diff === 0 && dr > 0;

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  /**
   * Tally behaviour after an amount: if Dr ≠ Cr, the next line gets the difference on the short side
   * (an empty next line is filled in, otherwise a new line is added) and the cursor goes to its ledger.
   * When balanced, the cursor goes to the narration.
   */
  const afterAmount = (index: number) => {
    if (diff === 0) {
      formRef.current?.querySelector<HTMLInputElement>('[data-narration]')?.focus();
      return;
    }
    const side = diff > 0 ? 'Cr' : 'Dr';
    const amount = fromPaise(Math.abs(diff)).toFixed(2);
    const next = rows[index + 1];
    const nextIndex = index + 1;
    if (next && !next.ledgerId && !next.amount) {
      update(next.key, { side, amount });
    } else if (next) {
      // Next line already filled: just move on to it.
    } else {
      setRows((rs) => [...rs, newRow(side, amount)]);
    }
    setTimeout(() => formRef.current?.querySelectorAll<HTMLInputElement>('[data-row-ledger]')[nextIndex]?.focus(), 0);
  };
  const amountKeyDown = (index: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      afterAmount(index);
    }
  };

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    setError(null);
    try {
      const v = await erp.save<{ id: string; voucherNumber: string }>(
        '/vouchers',
        {
          voucherType: cfg.api,
          date,
          division,
          referenceNo: referenceNo || undefined,
          narration: narration || undefined,
          instrumentNo: instrumentNo || undefined,
          instrumentDate: instrumentDate || undefined,
          entries: complete.map((r) => ({ ledgerId: r.ledgerId, [r.side === 'Dr' ? 'debit' : 'credit']: r.amount, costCentreId: r.costCentreId || undefined })),
          allocations: complete.flatMap((r) => (r.allocations ?? []).map((a) => ({ ledgerId: r.ledgerId, billRefId: a.billRefId, amount: a.amount }))),
        },
        idemKey,
      );
      renewKey();
      setSaved(v);
      setRows([newRow('Dr'), newRow('Cr')]);
      setNarration('');
      setReferenceNo('');
      setInstrumentNo('');
      setInstrumentDate('');
      setTimeout(() => formRef.current?.querySelector<HTMLInputElement>('[data-row-ledger]')?.focus(), 0);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const dirty = rows.some((r) => r.ledgerId || r.amount) || !!narration;
  useHotkeys({
    'Ctrl+Enter': save,
    'Alt+A': () => setRows((rs) => [...rs, newRow(diff > 0 ? 'Cr' : 'Dr')]),
    Escape: () => {
      if (!dirty || confirm('Discard this voucher?')) router.push('/erp');
    },
  });

  if (!can('vouchers.write')) return <ErrorBox error="Your role cannot post vouchers." />;

  return (
    <div className="mx-auto max-w-4xl" ref={formRef} data-entry-scope>
      <PageHeader
        title={cfg.title}
        subtitle={cfg.help}
        keys="Enter next field · D/C flips side · Alt+A add line · Ctrl+A save · Esc back"
        actions={<Kbd>{cfg.key}</Kbd>}
      />
      {saved && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          Saved <Link className="font-semibold underline" href={`/erp/vouchers/${saved.id}`}>{saved.voucherNumber}</Link>. Next voucher ready.
        </div>
      )}
      <Panel>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Date">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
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
          <Field label="Ref. no." className="col-span-2 md:col-span-2">
            <TextInput value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Bill / cheque no. (optional)" />
          </Field>
          {rows.some((r) => r.ledgerId && ledgerById.get(r.ledgerId)?.nature === 'BANK') && (
            <>
              <Field label="Cheque / UTR no.">
                <TextInput value={instrumentNo} onChange={(e) => setInstrumentNo(e.target.value)} placeholder="For bank reconciliation" />
              </Field>
              <Field label="Cheque date">
                <TextInput type="date" value={instrumentDate} onChange={(e) => setInstrumentDate(e.target.value)} />
              </Field>
            </>
          )}
        </div>

        <div className="grid grid-cols-[4.5rem_1fr_9rem_9rem_2rem] items-center gap-2 border-b border-border pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span>Dr/Cr</span>
          <span>Particulars (ledger)</span>
          <span className="text-right">Debit</span>
          <span className="text-right">Credit</span>
          <span />
        </div>
        <div className="divide-y divide-border/60">
          {rows.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[4.5rem_1fr_9rem_9rem_2rem] items-center gap-2 py-1.5">
              <SelectInput
                aria-label="Debit or credit"
                value={r.side}
                onChange={(e) => update(r.key, { side: e.target.value as 'Dr' | 'Cr' })}
                onKeyDownCapture={(e) => {
                  const k = e.key.toLowerCase();
                  if (k === 'd' || k === 'c') {
                    e.preventDefault();
                    update(r.key, { side: k === 'd' ? 'Dr' : 'Cr' });
                  }
                }}
              >
                <option value="Dr">Dr</option>
                <option value="Cr">Cr</option>
              </SelectInput>
              <div data-row-ledger-wrap>
                <PickerWithMarker
                  options={options}
                  value={r.ledgerId}
                  onChange={(id) => update(r.key, { ledgerId: id })}
                  placeholder="Type ledger name…"
                  autoFocus={i === 0}
                  onCreate={(name) => setCreating({ rowKey: r.key, name })}
                />
              </div>
              {r.side === 'Dr' ? (
                <NumInput aria-label="Debit amount" value={r.amount} onChange={(e) => update(r.key, { amount: e.target.value })} onKeyDown={amountKeyDown(i)} />
              ) : (
                <span />
              )}
              {r.side === 'Cr' ? (
                <NumInput aria-label="Credit amount" value={r.amount} onChange={(e) => update(r.key, { amount: e.target.value })} onKeyDown={amountKeyDown(i)} />
              ) : (
                <span />
              )}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Remove line"
                className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-red-600 disabled:opacity-30"
                disabled={rows.length <= 2}
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <RowExtras
                row={r}
                ledger={r.ledgerId ? ledgerById.get(r.ledgerId) : undefined}
                costCentres={(costCentres.data ?? []).filter((c) => c.isActive)}
                onChange={(patch) => update(r.key, patch)}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-[4.5rem_1fr_9rem_9rem_2rem] items-center gap-2 border-t border-border pt-2 text-sm font-semibold tabular-nums">
          <button type="button" className="col-span-2 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => setRows((rs) => [...rs, newRow(diff > 0 ? 'Cr' : 'Dr')])}>
            <Plus className="h-3.5 w-3.5" /> Add line (Alt+A)
          </button>
          <span className="text-right">{inr(fromPaise(dr))}</span>
          <span className="text-right">{inr(fromPaise(cr))}</span>
          <span />
        </div>
        <div
          aria-live="polite"
          className={clsx('mt-2 rounded-md px-3 py-1.5 text-right text-sm font-semibold tabular-nums', diff === 0 && dr > 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300')}
        >
          {dr === 0 && cr === 0 ? 'Enter amounts' : diff === 0 ? 'Balanced ✓' : `Difference: ₹ ${inr(fromPaise(Math.abs(diff)))} ${diff > 0 ? '(more Debit)' : '(more Credit)'}`}
        </div>

        <Field label="Narration" className="mt-4">
          <TextInput data-narration="" value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Being …" onLastEnter={save} />
        </Field>
        <div className="mt-4 space-y-3">
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => router.push('/erp')}>
              Back (Esc)
            </Btn>
            <Btn onClick={save} busy={busy} disabled={!canSave}>
              Save voucher (Ctrl+A)
            </Btn>
          </div>
        </div>
      </Panel>

      {creating && (
        <CreateLedgerDialog
          initialName={creating.name}
          defaultNature={type === 'contra' ? 'BANK' : undefined}
          onClose={() => setCreating(null)}
          onCreated={(l) => {
            reloadLedgers();
            update(creating.rowKey, { ledgerId: l.id });
            setCreating(null);
          }}
        />
      )}
    </div>
  );
}

/** Picker whose input is findable for "focus the last row" (data-row-ledger). */
function PickerWithMarker(props: React.ComponentProps<typeof Picker>) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    wrap.current?.querySelector('input')?.setAttribute('data-row-ledger', '');
  }, []);
  return (
    <div ref={wrap}>
      <Picker {...props} />
    </div>
  );
}

/**
 * Under a voucher line: bill-wise settlement for a customer / supplier line, and the cost centre
 * (vehicle / machine / site) for an income or expense line.
 */
function RowExtras({
  row,
  ledger,
  costCentres,
  onChange,
}: {
  row: Row;
  ledger?: Ledger;
  costCentres: { id: string; name: string }[];
  onChange: (patch: Partial<Row>) => void;
}) {
  if (!ledger) return null;
  const party = ledger.billWise && (ledger.nature === 'CUSTOMER' || ledger.nature === 'SUPPLIER');
  const pl = ['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'].includes(ledger.group);
  if (!party && !(pl && costCentres.length)) return null;
  return (
    <div className="col-span-5 pl-[4.5rem] pr-10 pb-1">
      {party && toPaise(row.amount) > 0 && (
        <BillAllocator
          ledgerId={ledger.id}
          settleSide={row.side === 'Cr' ? 'DR' : 'CR'}
          available={fromPaise(toPaise(row.amount))}
          value={row.allocations ?? []}
          onChange={(allocations) => onChange({ allocations })}
        />
      )}
      {pl && costCentres.length > 0 && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Cost centre
          <select
            className="h-7 rounded border border-input bg-background px-1.5 text-xs text-foreground"
            value={row.costCentreId ?? ''}
            onChange={(e) => onChange({ costCentreId: e.target.value || undefined })}
          >
            <option value="">— none —</option>
            {costCentres.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
