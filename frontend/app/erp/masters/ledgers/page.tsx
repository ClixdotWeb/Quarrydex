'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CreateLedgerDialog, Dialog, GROUP_LABEL, Ledger, LedgerDetailFields, LedgerDetails, NATURE_LABEL, SubGroupSelect, cleanDetails, useLedgers } from '@/components/erp/masters';
import { Btn, Empty, ErrorBox, Field, Loading, NumInput, PageHeader, Panel, SelectInput, Table, Tag, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { drCr, num } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';

export default function LedgersPage() {
  const { can } = useErp();
  const { ledgers, loading, error, reload } = useLedgers();
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Ledger | null>(null);
  useHotkeys({ 'Alt+C': () => can('masters.write') && setCreating(true) });

  const list = useMemo(
    () => ledgers.filter((l) => (!group || l.group === group) && (!search || l.name.toLowerCase().includes(search.toLowerCase()))),
    [ledgers, search, group],
  );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Ledgers"
        subtitle="Chart of accounts for this company. Stock ledgers are moved only by purchase, production and sales."
        keys="Alt+C create"
        actions={can('masters.write') && <Btn onClick={() => setCreating(true)}>Create ledger</Btn>}
      />
      <div className="mb-3 flex flex-wrap gap-3">
        <TextInput autoFocus placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-64" entry={false} />
        <SelectInput value={group} onChange={(e) => setGroup(e.target.value)} className="w-48">
          <option value="">All groups</option>
          {Object.entries(GROUP_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectInput>
      </div>
      <Panel>
        {loading && !ledgers.length ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !list.length ? (
          <Empty>No ledgers match.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Ledger</Th>
                <Th>Group</Th>
                <Th>Type</Th>
                <Th right>Opening</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {list.map((l) => (
                <tr key={l.id} className={l.isActive ? '' : 'opacity-50'}>
                  <Td>
                    {can('reports.financial') ? (
                      <Link className="underline-offset-2 hover:underline" href={`/erp/reports/ledger/${l.id}`}>
                        {l.name}
                      </Link>
                    ) : (
                      l.name
                    )}{' '}
                    {l.systemKey && <Tag>system</Tag>} {!l.isActive && <Tag tone="red">inactive</Tag>}
                  </Td>
                  <Td>{GROUP_LABEL[l.group]}</Td>
                  <Td>{NATURE_LABEL[l.nature] || '—'}</Td>
                  <Td right>{drCr(l.openingBalance)}</Td>
                  <Td right>
                    {can('masters.write') && (
                      <button className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => setEditing(l)}>
                        Edit
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
      {creating && (
        <CreateLedgerDialog
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
      {editing && (
        <EditLedgerDialog
          ledger={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function EditLedgerDialog({ ledger, onClose, onSaved }: { ledger: Ledger; onClose: () => void; onSaved: () => void }) {
  const ob = num(ledger.openingBalance);
  const pl = ['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'].includes(ledger.group);
  const [name, setName] = useState(ledger.name);
  const [opening, setOpening] = useState(ob ? String(Math.abs(ob)) : '');
  const [side, setSide] = useState<'DR' | 'CR'>(ob < 0 ? 'CR' : 'DR');
  const [active, setActive] = useState(ledger.isActive);
  const [groupId, setGroupId] = useState(ledger.groupId ?? '');
  const [details, setDetails] = useState<LedgerDetails>({});
  const initialDetails: LedgerDetails = {
    gstin: ledger.gstin ?? '',
    stateCode: ledger.stateCode ?? '',
    address: ledger.address ?? '',
    phone: ledger.phone ?? '',
    creditDays: ledger.creditDays ? String(ledger.creditDays) : '',
    billWise: ledger.billWise ?? false,
    bankName: ledger.bankName ?? '',
    bankAccountNo: ledger.bankAccountNo ?? '',
    ifsc: ledger.ifsc ?? '',
  };
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stock = ledger.nature === 'STOCK';

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await erp.patch(`/ledgers/${ledger.id}`, {
        name: name.trim() !== ledger.name ? name.trim() : undefined,
        // Opening balance only when it really changed (it is refused while the books are locked).
        ...(stock || (num(opening) === Math.abs(ob) && (side === 'CR') === ob < 0) ? {} : { openingBalance: opening || '0', openingSide: side }),
        isActive: active !== ledger.isActive ? active : undefined,
        groupId: groupId && groupId !== ledger.groupId ? groupId : undefined,
        ...cleanDetails(details),
      });
      onSaved();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });

  return (
    <Dialog title={`Edit ${ledger.name}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Name">
          <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {stock ? (
          <p className="text-xs text-muted-foreground">Opening value of a stock ledger comes from item opening stock (Items → Opening).</p>
        ) : pl && ob === 0 ? (
          <p className="text-xs text-muted-foreground">Income and expense ledgers start at zero; an old balance belongs in Capital or Reserves &amp; Surplus.</p>
        ) : (
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Field label="Opening balance">
              <NumInput value={opening} onChange={(e) => setOpening(e.target.value)} />
            </Field>
            <Field label="Side">
              <SelectInput value={side} onChange={(e) => setSide(e.target.value as 'DR' | 'CR')}>
                <option value="DR">Dr</option>
                <option value="CR">Cr</option>
              </SelectInput>
            </Field>
          </div>
        )}
        {pl && ob !== 0 && (
          <p className="text-xs text-amber-700">This income / expense ledger has an opening balance. Set it to 0 and put the amount in Capital or Reserves &amp; Surplus, so the P&amp;L, Balance Sheet and year-end close agree.</p>
        )}
        <SubGroupSelect primary={ledger.group} value={groupId} onChange={setGroupId} />
        <LedgerDetailFields nature={ledger.nature} value={{ ...initialDetails, ...details }} onChange={(d) => setDetails(Object.fromEntries(Object.entries(d).filter(([k, v]) => v !== (initialDetails as any)[k])))} />
        {!ledger.systemKey && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active
          </label>
        )}
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy}>
            Save (Ctrl+A)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
