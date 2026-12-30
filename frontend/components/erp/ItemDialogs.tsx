'use client';

import { useState } from 'react';
import { erp, errMsg } from '@/lib/erp/api';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { Dialog, Item } from './masters';
import { Btn, ErrorBox, Field, NumInput, TextInput } from './ui';

/** Edit an item's name, usual sale rate and second buying unit (e.g. Quarry Dust: 1 Load = 100 CFT). */
export function EditItemDialog({ item, onClose, onSaved }: { item: Item; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(item.name);
  const [saleRate, setSaleRate] = useState(item.saleRate ? String(Number(item.saleRate)) : '');
  const [altUnit, setAltUnit] = useState(item.altUnit ?? '');
  const [altFactor, setAltFactor] = useState(item.altFactor ? String(Number(item.altFactor)) : '');
  const [hsnCode, setHsnCode] = useState(item.hsnCode ?? '');
  const [gstRate, setGstRate] = useState(item.gstRate ? String(Number(item.gstRate)) : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await erp.patch(`/items/${item.id}`, { name, saleRate: saleRate || null, altUnit: altUnit.trim(), altFactor: altUnit.trim() ? altFactor || null : null, hsnCode: hsnCode.trim(), gstRate: gstRate || null });
      onSaved();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });
  return (
    <Dialog title={`Edit item: ${item.name}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Name">
          <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="HSN code" hint="Printed on GST invoices.">
            <TextInput value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="e.g. 2505" />
          </Field>
          <Field label="GST %" hint="Used only when GST is on (Accounts setup).">
            <NumInput value={gstRate} onChange={(e) => setGstRate(e.target.value)} placeholder="e.g. 5" />
          </Field>
        </div>
        <Field label={`Usual sale rate ₹ per ${item.unit}`} hint="Filled in automatically on a new sales invoice (you can still change it there).">
          <NumInput value={saleRate} onChange={(e) => setSaleRate(e.target.value)} />
        </Field>
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs text-muted-foreground">
            Second buying unit. Example: Quarry Dust is kept in <b>CFT</b> but bought by the <b>Load</b>. In Purchase you can then enter loads; stock is
            added in {item.unit}.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unit name">
              <TextInput value={altUnit} onChange={(e) => setAltUnit(e.target.value)} placeholder="Load (blank = none)" />
            </Field>
            <Field label={`${item.unit} in 1 ${altUnit || 'unit'}`}>
              <NumInput value={altFactor} onChange={(e) => setAltFactor(e.target.value)} disabled={!altUnit.trim()} onLastEnter={save} />
            </Field>
          </div>
        </div>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy} disabled={!name.trim() || (!!altUnit.trim() && !altFactor)}>
            Save (Ctrl+A)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
