'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { erp, errMsg } from '@/lib/erp/api';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useData } from '@/lib/erp/useData';
import type { PickOption } from './Picker';
import { Btn, ErrorBox, Field, NumInput, SelectInput, TextInput } from './ui';

export interface Ledger {
  id: string;
  name: string;
  group: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'DIRECT_EXPENSE' | 'INDIRECT_EXPENSE';
  nature: 'GENERAL' | 'CASH' | 'BANK' | 'CUSTOMER' | 'SUPPLIER' | 'STOCK';
  systemKey: string | null;
  openingBalance: string;
  isActive: boolean;
  groupId?: string | null;
  billWise?: boolean;
  gstin?: string | null;
  stateCode?: string | null;
  address?: string | null;
  phone?: string | null;
  creditDays?: number | null;
  bankName?: string | null;
  bankAccountNo?: string | null;
  ifsc?: string | null;
}

export interface Item {
  id: string;
  code: string;
  name: string;
  category: 'RAW_MATERIAL' | 'CONSUMABLE' | 'FINISHED_GOOD';
  unit: string;
  currentStock: string;
  stockValue: string;
  avgCost: string;
  stockLedgerId: string;
  isActive: boolean;
  saleRate?: string | null;
  /** Second buying unit (e.g. Load for Quarry Dust kept in CFT): 1 altUnit = altFactor units. */
  altUnit?: string | null;
  altFactor?: string | null;
  hsnCode?: string | null;
  gstRate?: string | null;
  stockLedger?: { id: string; name: string };
}

export const GROUP_LABEL: Record<Ledger['group'], string> = {
  ASSET: 'Asset',
  LIABILITY: 'Liability',
  EQUITY: 'Capital',
  INCOME: 'Income',
  DIRECT_EXPENSE: 'Direct Exp.',
  INDIRECT_EXPENSE: 'Indirect Exp.',
};

export const NATURE_LABEL: Record<Ledger['nature'], string> = {
  GENERAL: '',
  CASH: 'Cash',
  BANK: 'Bank',
  CUSTOMER: 'Customer',
  SUPPLIER: 'Supplier',
  STOCK: 'Stock',
};

export function ledgerOptions(list: Ledger[], filter?: (l: Ledger) => boolean): PickOption[] {
  return list
    .filter((l) => l.isActive && (!filter || filter(l)))
    .map((l) => ({ id: l.id, label: l.name, sub: NATURE_LABEL[l.nature] || GROUP_LABEL[l.group] }));
}

export function itemOptions(list: Item[], filter?: (i: Item) => boolean): PickOption[] {
  return list
    // Some endpoints (production config) return only active items and omit isActive.
    .filter((i) => i.isActive !== false && (!filter || filter(i)))
    .map((i) => ({ id: i.id, label: i.name, sub: `${Number(i.currentStock).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${i.unit}` }));
}

export function useLedgers() {
  const r = useData<Ledger[]>('/ledgers');
  return { ledgers: r.data ?? [], ...r };
}

export function useItems() {
  const r = useData<Item[]>('/items');
  return { items: r.data ?? [], ...r };
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useHotkeys({ Escape: onClose });
  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 p-4 pt-[10vh]" onMouseDown={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} rounded-xl border border-border bg-card shadow-xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="border-b border-border px-4 py-3 text-sm font-semibold">{title}</div>
        <div className="p-4" data-entry-scope>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Create a ledger (from the ledger master, or Alt+C-style from a picker with the typed name). */
export function CreateLedgerDialog({
  initialName = '',
  defaultNature,
  onClose,
  onCreated,
}: {
  initialName?: string;
  defaultNature?: Ledger['nature'];
  onClose: () => void;
  onCreated: (l: Ledger) => void;
}) {
  const [name, setName] = useState(initialName);
  const [nature, setNature] = useState<Ledger['nature']>(defaultNature ?? 'GENERAL');
  const [group, setGroup] = useState<Ledger['group']>(defaultNature === 'SUPPLIER' ? 'LIABILITY' : defaultNature && defaultNature !== 'GENERAL' ? 'ASSET' : 'INDIRECT_EXPENSE');
  const [opening, setOpening] = useState('');
  const [side, setSide] = useState<'DR' | 'CR'>('DR');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState<LedgerDetails>({});
  const [groupId, setGroupId] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  // Nature decides the group for cash / bank / customer / supplier.
  useEffect(() => {
    if (nature === 'CASH' || nature === 'BANK' || nature === 'CUSTOMER') setGroup('ASSET');
    if (nature === 'SUPPLIER') setGroup('LIABILITY');
  }, [nature]);
  useEffect(() => setSide(group === 'ASSET' || group.endsWith('EXPENSE') ? 'DR' : 'CR'), [group]);
  useEffect(() => nameRef.current?.focus(), []);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const l = await erp.post<Ledger>('/ledgers', {
        name: name.trim(),
        group,
        nature,
        groupId: groupId || undefined,
        openingBalance: !['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'].includes(group) && opening ? opening : undefined,
        openingSide: !['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'].includes(group) && opening ? side : undefined,
        ...cleanDetails(details),
      });
      onCreated(l);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });

  const groupLocked = nature !== 'GENERAL';
  return (
    <Dialog title="Create ledger" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Name">
          <TextInput ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <SelectInput value={nature} onChange={(e) => setNature(e.target.value as Ledger['nature'])}>
              <option value="GENERAL">General</option>
              <option value="CUSTOMER">Customer (debtor)</option>
              <option value="SUPPLIER">Supplier / payable</option>
              <option value="CASH">Cash</option>
              <option value="BANK">Bank</option>
            </SelectInput>
          </Field>
          <Field label="Group">
            <SelectInput value={group} disabled={groupLocked} onChange={(e) => setGroup(e.target.value as Ledger['group'])}>
              {Object.entries(GROUP_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
        <SubGroupSelect primary={group} value={groupId} onChange={setGroupId} />
        <LedgerDetailFields nature={nature} value={details} onChange={setDetails} />
        {/* Income and expense ledgers always start at zero (old balances go to Capital / Reserves). */}
        {!['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'].includes(group) && (
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <Field label="Opening balance (optional)">
            <NumInput value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0.00" onLastEnter={save} />
          </Field>
          <Field label="Side">
            <SelectInput value={side} onChange={(e) => setSide(e.target.value as 'DR' | 'CR')}>
              <option value="DR">Dr</option>
              <option value="CR">Cr</option>
            </SelectInput>
          </Field>
        </div>
        )}
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy} disabled={!name.trim()}>
            Create (Ctrl+A)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}

/** Small helper: ask for a reason and cancel a voucher. */
export function CancelVoucherDialog({ voucherNumber, voucherId, onClose, onDone }: { voucherNumber: string; voucherId: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await erp.post(`/vouchers/${voucherId}/cancel`, { reason });
      onDone();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog title={`Cancel ${voucherNumber}`} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          The voucher is kept on record but removed from all reports. Stock vouchers also put the stock back. Newer stock entries on the same items must be cancelled first.
        </p>
        <Field label="Reason">
          <TextInput autoFocus value={reason} onChange={(e) => setReason(e.target.value)} onLastEnter={() => reason.trim() && go()} />
        </Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Keep it
          </Btn>
          <Btn variant="danger" onClick={go} busy={busy} disabled={!reason.trim()}>
            Cancel voucher
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}

export function useOptions<T>(list: T[], fn: (l: T[]) => PickOption[]) {
  return useMemo(() => fn(list), [list, fn]);
}

export interface LedgerDetails {
  gstin?: string;
  stateCode?: string;
  address?: string;
  phone?: string;
  creditDays?: string;
  billWise?: boolean;
  bankName?: string;
  bankAccountNo?: string;
  ifsc?: string;
}

/** Only the fields the user touched; creditDays as a number. */
export function cleanDetails(d: LedgerDetails) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) {
    if (v === undefined) continue;
    out[k] = k === 'creditDays' ? (v === '' ? 0 : Number(v)) : v;
  }
  return out;
}

/** Sub-group under the primary head (Sundry Debtors, Duties & Taxes, a custom group…). */
export function SubGroupSelect({ primary, value, onChange }: { primary: Ledger['group']; value: string; onChange: (id: string) => void }) {
  const { data } = useData<{ id: string; name: string; primary: string; parentId: string | null }[]>('/ledger-groups');
  const options = (data ?? []).filter((g) => g.primary === primary);
  useEffect(() => {
    if (value && !options.some((g) => g.id === value)) onChange('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primary, data]);
  if (!options.length) return null;
  return (
    <Field label="Sub-group" hint="Leave on Automatic to file it under the usual group.">
      <SelectInput value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Automatic</option>
        {options.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}

/** Party (GSTIN, state, credit days, bill-wise) and bank (account no., IFSC) details. */
export function LedgerDetailFields({ nature, value, onChange }: { nature: Ledger['nature']; value: LedgerDetails; onChange: (d: LedgerDetails) => void }) {
  const set = (k: keyof LedgerDetails, v: string | boolean) => onChange({ ...value, [k]: v });
  if (nature === 'CUSTOMER' || nature === 'SUPPLIER') {
    return (
      <div className="grid grid-cols-2 gap-3 rounded-md border border-border p-2.5">
        <Field label="GSTIN">
          <TextInput value={value.gstin ?? ''} onChange={(e) => set('gstin', e.target.value.toUpperCase())} placeholder="15 characters (optional)" />
        </Field>
        <Field label="State code">
          <TextInput value={value.stateCode ?? ''} onChange={(e) => set('stateCode', e.target.value)} placeholder="32 = Kerala" />
        </Field>
        <Field label="Phone">
          <TextInput value={value.phone ?? ''} onChange={(e) => set('phone', e.target.value)} />
        </Field>
        <Field label="Credit days">
          <NumInput value={value.creditDays ?? ''} onChange={(e) => set('creditDays', e.target.value)} placeholder="e.g. 30" />
        </Field>
        <Field label="Address" className="col-span-2">
          <TextInput value={value.address ?? ''} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={value.billWise ?? true} onChange={(e) => set('billWise', e.target.checked)} /> Track bill by bill (outstanding &amp; ageing)
        </label>
      </div>
    );
  }
  if (nature === 'BANK') {
    return (
      <div className="grid grid-cols-3 gap-3 rounded-md border border-border p-2.5">
        <Field label="Bank name">
          <TextInput value={value.bankName ?? ''} onChange={(e) => set('bankName', e.target.value)} />
        </Field>
        <Field label="Account no.">
          <TextInput value={value.bankAccountNo ?? ''} onChange={(e) => set('bankAccountNo', e.target.value)} />
        </Field>
        <Field label="IFSC">
          <TextInput value={value.ifsc ?? ''} onChange={(e) => set('ifsc', e.target.value.toUpperCase())} />
        </Field>
      </div>
    );
  }
  return null;
}
