'use client';

import { useMemo, useState } from 'react';
import { Dialog, Item, ledgerOptions, useItems, useLedgers } from '@/components/erp/masters';
import { Picker } from '@/components/erp/Picker';
import { Btn, Empty, ErrorBox, Field, Loading, NumInput, PageHeader, Panel, SelectInput, Table, Tag, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { inr, qtyFmt, rateFmt, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { EditItemDialog } from '@/components/erp/ItemDialogs';
import { useErp } from '@/lib/erp/session';

const CAT: Record<Item['category'], { label: string; tone: 'amber' | 'blue' | 'green' }> = {
  RAW_MATERIAL: { label: 'Raw material', tone: 'amber' },
  CONSUMABLE: { label: 'Consumable', tone: 'blue' },
  FINISHED_GOOD: { label: 'Finished good', tone: 'green' },
};

export default function ItemsPage() {
  const { can } = useErp();
  const { items, loading, error, reload } = useItems();
  const [creating, setCreating] = useState(false);
  const [opening, setOpening] = useState<Item | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const showValue = can('reports.financial');
  useHotkeys({ 'Alt+C': () => can('masters.write') && setCreating(true) });
  const total = items.reduce((s, i) => s + Number(i.stockValue), 0);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Items"
        subtitle="Stock items with weighted-average cost."
        keys="Alt+C create"
        actions={can('masters.write') && <Btn onClick={() => setCreating(true)}>Create item</Btn>}
      />
      <Panel>
        {loading && !items.length ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !items.length ? (
          <Empty>No items yet.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th>Code</Th>
                <Th>Category</Th>
                <Th right>Stock</Th>
                <Th>Also bought in</Th>
                <Th right>Sale rate</Th>
                {showValue && <Th right>Avg cost</Th>}
                {showValue && <Th right>Value</Th>}
                <Th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <Td>{i.name}</Td>
                  <Td className="font-mono text-xs">{i.code}</Td>
                  <Td>
                    <Tag tone={CAT[i.category].tone}>{CAT[i.category].label}</Tag>
                  </Td>
                  <Td right>{qtyFmt(i.currentStock, i.unit)}</Td>
                  <Td className="text-xs text-muted-foreground">{i.altUnit ? `${i.altUnit} (1 = ${Number(i.altFactor)} ${i.unit})` : '—'}</Td>
                  <Td right>{i.saleRate ? rateFmt(i.saleRate) : '—'}</Td>
                  {showValue && <Td right>{rateFmt(i.avgCost)}</Td>}
                  {showValue && <Td right>{inr(i.stockValue)}</Td>}
                  <Td right className="space-x-3 whitespace-nowrap">
                    {can('masters.write') && (
                      <button className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => setEditing(i)}>
                        Edit
                      </button>
                    )}
                    {can('masters.write') && Number(i.currentStock) === 0 && Number(i.stockValue) === 0 && (
                      <button className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => setOpening(i)}>
                        Opening stock
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
              {showValue && (
                <tr className="font-semibold">
                  <Td colSpan={7}>Total stock value</Td>
                  <Td right>{inr(total)}</Td>
                  <Td />
                </tr>
              )}
            </tbody>
          </Table>
        )}
      </Panel>
      {creating && (
        <CreateItemDialog
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
      {editing && (
        <EditItemDialog
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
      {opening && (
        <OpeningDialog
          item={opening}
          onClose={() => setOpening(null)}
          onSaved={() => {
            setOpening(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function CreateItemDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { ledgers } = useLedgers();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Item['category']>('FINISHED_GOOD');
  const [unit, setUnit] = useState('Load');
  const [ledgerId, setLedgerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stockLedgers = useMemo(() => ledgerOptions(ledgers, (l) => l.nature === 'STOCK'), [ledgers]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await erp.post('/items', { code, name, category, unit, stockLedgerId: ledgerId });
      onCreated();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });

  return (
    <Dialog title="Create item" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-[8rem_1fr] gap-3">
          <Field label="Code">
            <TextInput autoFocus value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AGG_40MM" />
          </Field>
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="40mm Metal" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <SelectInput value={category} onChange={(e) => setCategory(e.target.value as Item['category'])}>
              <option value="FINISHED_GOOD">Finished good</option>
              <option value="RAW_MATERIAL">Raw material</option>
              <option value="CONSUMABLE">Consumable</option>
            </SelectInput>
          </Field>
          <Field label="Unit">
            <TextInput value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Load / CFT / Nos / Meter / Ton" />
          </Field>
        </div>
        <Field label="Stock ledger" hint="Which stock account carries this item's value.">
          <Picker options={stockLedgers} value={ledgerId} onChange={setLedgerId} placeholder="Stock ledger…" />
        </Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy} disabled={!code || !name || !unit || !ledgerId}>
            Create (Ctrl+A)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}

function OpeningDialog({ item, onClose, onSaved }: { item: Item; onClose: () => void; onSaved: () => void }) {
  const [qty, setQty] = useState('');
  const [rate, setRate] = useState('');
  const [date, setDate] = useState(todayIST());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await erp.post(`/items/${item.id}/opening`, { qty, rate, date });
      onSaved();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });
  return (
    <Dialog title={`Opening stock: ${item.name}`} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Only before the item has any other movement. The value is added to the stock ledger&apos;s opening balance, so the Trial Balance shows a
          &quot;difference in opening balances&quot; until you enter the same amount as the opening of Capital (Ledgers → Capital Account → Cr).
        </p>
        <div className="grid grid-cols-3 gap-3">
          <Field label={`Qty (${item.unit})`}>
            <NumInput autoFocus value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Rate ₹">
            <NumInput value={rate} onChange={(e) => setRate(e.target.value)} />
          </Field>
          <Field label="As on">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} onLastEnter={save} />
          </Field>
        </div>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy} disabled={!qty || rate === ''}>
            Save (Ctrl+A)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
