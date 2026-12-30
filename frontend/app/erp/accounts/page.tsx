'use client';

import { useEffect, useState } from 'react';
import { AccountingSettings, useAccountingSettings } from '@/components/erp/accounting';
import { Btn, Empty, ErrorBox, Field, Kbd, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { dateFmt, todayIST } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

const GROUP_LABEL: Record<string, string> = { ASSET: 'Assets', LIABILITY: 'Liabilities', EQUITY: 'Capital', INCOME: 'Income', DIRECT_EXPENSE: 'Direct expenses', INDIRECT_EXPENSE: 'Indirect expenses' };

/**
 * Accounts setup (Alt+F12): financial years and year-end close, period lock, accounting policies (warnings,
 * production cost mode, GST), cost centres and ledger groups. Changing these needs the admin role.
 */
export default function AccountsSetupPage() {
  const { can } = useErp();
  const admin = can('accounts.admin');
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader title="Accounts Setup" subtitle="Financial years, period lock, policies, GST, cost centres and ledger groups." actions={<Kbd>Alt+F12</Kbd>} />
      {!admin && <p className="text-xs text-muted-foreground">You can view these settings; only an admin can change them.</p>}
      <FinancialYears admin={admin} />
      <Policies admin={admin} />
      <div className="grid gap-4 md:grid-cols-2">
        <CostCentres canEdit={can('masters.write')} />
        <Groups canEdit={can('masters.write')} />
      </div>
    </div>
  );
}

function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      after?.();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, run };
}

function FinancialYears({ admin }: { admin: boolean }) {
  const { data, error, loading, reload } = useData<{ years: any[]; vouchersOutsideAnyYear: number }>('/financial-years');
  const t = todayIST();
  const startYear = Number(t.slice(0, 4)) - (Number(t.slice(5, 7)) < 4 ? 1 : 0);
  const [name, setName] = useState(`${startYear}-${String(startYear + 1).slice(2)}`);
  const [start, setStart] = useState(`${startYear}-04-01`);
  const [end, setEnd] = useState(`${startYear + 1}-03-31`);
  const act = useAction();
  return (
    <Panel title="Financial years">
      <p className="mb-3 text-xs text-muted-foreground">
        Once a year exists, every entry must fall inside one. Closing a year moves its profit to Reserves &amp; Surplus and stops any change inside it; reopen it if a late entry is needed. The year
        dates are your choice (April–March is the usual Indian year) — confirm with the accountant.
      </p>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !data?.years.length ? (
        <Empty>No financial years yet — entries are not checked against a year.</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Year</Th>
              <Th>From</Th>
              <Th>To</Th>
              <Th right>Vouchers</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {data.years.map((y) => (
              <tr key={y.id}>
                <Td className="font-medium">{y.name}</Td>
                <Td>{dateFmt(y.startDate)}</Td>
                <Td>{dateFmt(y.endDate)}</Td>
                <Td right>{y.vouchers}</Td>
                <Td>{y.status === 'CLOSED' ? <Tag tone="red">Closed</Tag> : <Tag tone="green">Open</Tag>}</Td>
                <Td right>
                  {admin && y.status === 'OPEN' && (
                    <Btn
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      busy={act.busy}
                      onClick={() =>
                        confirm(`Close ${y.name}? Its profit moves to Reserves & Surplus and nothing dated inside it can be changed until it is reopened.`) &&
                        act.run(() => erp.post(`/financial-years/${y.id}/close`), reload)
                      }
                    >
                      Close year
                    </Btn>
                  )}
                  {admin && y.status === 'CLOSED' && (
                    <Btn
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      busy={act.busy}
                      onClick={() => {
                        const reason = prompt(`Reopen ${y.name}? Reason:`);
                        if (reason?.trim()) act.run(() => erp.post(`/financial-years/${y.id}/reopen`, { reason }), reload);
                      }}
                    >
                      Reopen
                    </Btn>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {!!data?.vouchersOutsideAnyYear && <p className="mt-2 text-xs text-amber-700">{data.vouchersOutsideAnyYear} posted voucher(s) are outside every financial year.</p>}
      {admin && (
        <div className="mt-3 flex flex-wrap items-end gap-2" data-entry-scope>
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} className="w-28" />
          </Field>
          <Field label="From">
            <TextInput type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-40" />
          </Field>
          <Field label="To">
            <TextInput type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-40" />
          </Field>
          <Btn variant="outline" busy={act.busy} onClick={() => act.run(() => erp.post('/financial-years', { name, startDate: start, endDate: end }), reload)}>
            Add year
          </Btn>
        </div>
      )}
      <div className="mt-2">
        <ErrorBox error={act.error} />
      </div>
    </Panel>
  );
}

function Policies({ admin }: { admin: boolean }) {
  const { data, error, loading, reload } = useAccountingSettings();
  const [s, setS] = useState<AccountingSettings | null>(null);
  const [lock, setLock] = useState('');
  const act = useAction();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (data) {
      setS(data);
      setLock(data.lockedUpTo ?? '');
    }
  }, [data]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!s) return null;
  const save = () =>
    act.run(
      () => erp.patch('/accounting/settings', { warnings: s.warnings, productionCostMode: s.productionCostMode, gst: { enabled: s.gst.enabled, stateCode: s.gst.stateCode || null, gstin: s.gst.gstin || null } }),
      () => (reload(), setSaved(true), setTimeout(() => setSaved(false), 2500)),
    );
  const check = (key: keyof AccountingSettings['warnings'], label: string, hint: string) => (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" disabled={!admin} checked={s.warnings[key]} onChange={(e) => setS({ ...s, warnings: { ...s.warnings, [key]: e.target.checked } })} className="mt-1" />
      <span>
        {label}
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel title="Period lock">
        <p className="mb-2 text-xs text-muted-foreground">Nothing dated on or before this date can be posted, cancelled, or have its opening balances changed. Use it after the accountant has checked a month.</p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Books locked up to">
            <TextInput type="date" value={lock} onChange={(e) => setLock(e.target.value)} disabled={!admin} className="w-44" />
          </Field>
          {admin && (
            <>
              <Btn variant="outline" busy={act.busy} disabled={!lock} onClick={() => act.run(() => erp.patch('/accounting/settings', { lockedUpTo: lock }), reload)}>
                Lock
              </Btn>
              <Btn variant="ghost" busy={act.busy} disabled={!data?.lockedUpTo} onClick={() => confirm('Unlock the books?') && act.run(() => erp.patch('/accounting/settings', { lockedUpTo: null }), reload)}>
                Unlock
              </Btn>
            </>
          )}
        </div>
        <p className="mt-2 text-xs">{data?.lockedUpTo ? <>Currently locked up to <b>{dateFmt(data.lockedUpTo)}</b>.</> : 'Not locked.'}</p>
      </Panel>
      <Panel title="Policies">
        <div className="space-y-2">
          {check('negativeCash', 'Warn before cash / bank goes negative', 'The user is asked to confirm; nothing is blocked.')}
          {check('duplicateSupplierBill', 'Warn when a supplier bill number is entered twice', '')}
          {check('productionCost', 'Warn when a batch absorbs more direct cost than has been booked', 'Production cost check (drilling, labour…).')}
          <Field label="Production direct costs" className="pt-1">
            <SelectInput disabled={!admin} value={s.productionCostMode} onChange={(e) => setS({ ...s, productionCostMode: e.target.value as 'ABSORB' | 'ACCRUE' })}>
              <option value="ABSORB">Absorb: credit the expense ledgers (drilling, labour…) — today’s way</option>
              <option value="ACCRUE">Accrue: credit “Production Expenses Payable”, pay the contractor against it</option>
            </SelectInput>
          </Field>
          <div className="rounded-md border border-border p-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" disabled={!admin} checked={s.gst.enabled} onChange={(e) => setS({ ...s, gst: { ...s.gst, enabled: e.target.checked } })} /> GST on invoices
            </label>
            <p className="text-xs text-muted-foreground">Turn on only after the registration, rates and transport treatment are confirmed. Rates come from each item (Items → edit).</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Field label="State code">
                <TextInput disabled={!admin} value={s.gst.stateCode ?? ''} onChange={(e) => setS({ ...s, gst: { ...s.gst, stateCode: e.target.value } })} placeholder="32 = Kerala" />
              </Field>
              <Field label="Company GSTIN">
                <TextInput disabled={!admin} value={s.gst.gstin ?? ''} onChange={(e) => setS({ ...s, gst: { ...s.gst, gstin: e.target.value.toUpperCase() } })} />
              </Field>
            </div>
          </div>
          {admin && (
            <div className="flex items-center justify-end gap-2">
              {saved && <span className="text-xs text-emerald-700">Saved</span>}
              <Btn busy={act.busy} onClick={save}>
                Save policies
              </Btn>
            </div>
          )}
        </div>
      </Panel>
      <div className="md:col-span-2">
        <ErrorBox error={act.error} />
      </div>
    </div>
  );
}

function CostCentres({ canEdit }: { canEdit: boolean }) {
  const { data, reload } = useData<any[]>('/cost-centres');
  const [name, setName] = useState('');
  const [kind, setKind] = useState('SITE');
  const act = useAction();
  return (
    <Panel title="Cost centres">
      <p className="mb-2 text-xs text-muted-foreground">Vehicles and machines get one automatically. Add sites or other centres here; tag them on voucher lines.</p>
      <ul className="max-h-72 divide-y divide-border overflow-y-auto text-sm">
        {(data ?? []).map((c) => (
          <li key={c.id} className="flex items-center justify-between py-1.5">
            <span className={c.isActive ? '' : 'text-muted-foreground line-through'}>
              {c.name} <Tag>{c.kind}</Tag>
            </span>
            {canEdit && !c.member && (
              <button className="text-xs text-muted-foreground hover:underline" onClick={() => act.run(() => erp.patch(`/cost-centres/${c.id}`, { isActive: !c.isActive }), reload)}>
                {c.isActive ? 'deactivate' : 'activate'}
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt-2 flex items-end gap-2">
          <Field label="Name" className="flex-1">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Site – Kakkanad" />
          </Field>
          <Field label="Kind">
            <SelectInput value={kind} onChange={(e) => setKind(e.target.value)} className="w-28">
              <option>SITE</option>
              <option>OTHER</option>
            </SelectInput>
          </Field>
          <Btn variant="outline" busy={act.busy} disabled={!name.trim()} onClick={() => act.run(() => erp.post('/cost-centres', { name, kind }), () => (setName(''), reload()))}>
            Add
          </Btn>
        </div>
      )}
      <ErrorBox error={act.error} />
    </Panel>
  );
}

function Groups({ canEdit }: { canEdit: boolean }) {
  const { data, reload } = useData<any[]>('/ledger-groups');
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const act = useAction();
  const list = data ?? [];
  const roots = list.filter((g) => !g.parentId);
  return (
    <Panel title="Ledger groups">
      <p className="mb-2 text-xs text-muted-foreground">Tally-style groups under each primary head. Reports (trial balance) total by group.</p>
      <ul className="max-h-72 overflow-y-auto text-sm">
        {Object.keys(GROUP_LABEL).map((p) => (
          <li key={p} className="py-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{GROUP_LABEL[p]}</div>
            {roots
              .filter((g) => g.primary === p)
              .map((g) => (
                <div key={g.id} className="pl-2">
                  {g.name} <span className="text-xs text-muted-foreground">({g.ledgers})</span>
                  {list
                    .filter((c) => c.parentId === g.id)
                    .map((c) => (
                      <div key={c.id} className="pl-4 text-muted-foreground">
                        └ {c.name} <span className="text-xs">({c.ledgers})</span>
                        {list
                          .filter((cc) => cc.parentId === c.id)
                          .map((cc) => (
                            <div key={cc.id} className="pl-4">
                              └ {cc.name} <span className="text-xs">({cc.ledgers})</span>
                            </div>
                          ))}
                      </div>
                    ))}
                </div>
              ))}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt-2 flex items-end gap-2">
          <Field label="New group" className="flex-1">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Builders" />
          </Field>
          <Field label="Under">
            <SelectInput value={parentId} onChange={(e) => setParentId(e.target.value)} className="w-44">
              <option value="">Choose…</option>
              {list.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Btn variant="outline" busy={act.busy} disabled={!name.trim() || !parentId} onClick={() => act.run(() => erp.post('/ledger-groups', { name, parentId }), () => (setName(''), reload()))}>
            Add
          </Btn>
        </div>
      )}
      <ErrorBox error={act.error} />
    </Panel>
  );
}
