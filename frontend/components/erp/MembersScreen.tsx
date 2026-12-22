'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, DateInput, Kpi, KpiGrid, matches, Pill, RowButton, RowLink, Toolbar } from './classic';
import { Dialog } from './masters';
import { Btn, ErrorBox, Field, Loading, SelectInput, TextInput } from './ui';
import { erp, errMsg } from '@/lib/erp/api';
import { drCr, inr, num, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

export type MemberKind = 'EMPLOYEE' | 'VEHICLE' | 'MACHINERY';

interface Member {
  id: string;
  name: string;
  code: string | null;
  type: string | null;
  phone: string | null;
  division: string | null;
  notes: string | null;
  isActive: boolean;
  ledgerId: string | null;
  ledgerName: string | null;
  periodDebit: string;
  periodCredit: string;
  entries: number;
  closing: string;
  trips?: number;
}

const DIVISIONS = [
  { code: 'QUARRY', name: 'Quarry' },
  { code: 'PLANT', name: 'Plant' },
  { code: 'VEHICLE', name: 'Vehicle' },
  { code: 'SALES', name: 'Sales' },
  { code: 'ADMIN', name: 'Admin' },
];

const CFG: Record<
  MemberKind,
  { title: string; add: string; codeLabel: string; typeLabel: string; types: string[]; defaultDivision: string; note: React.ReactNode }
> = {
  EMPLOYEE: {
    title: 'Employees',
    add: 'ADD EMPLOYEE',
    codeLabel: 'Employee ID',
    typeLabel: 'Job',
    types: ['Driver', 'Operator', 'Helper', 'Supervisor', 'Accountant', 'Labour', 'Security'],
    defaultDivision: 'ADMIN',
    note: (
      <>
        Each employee has an own account (<b>Staff A/c</b>). Book the month&apos;s salary with a <b>Journal (F7)</b>: Dr Salaries, Cr the employee. Pay him with{' '}
        <b>Pay</b> (a Payment voucher: Dr the employee, Cr Cash / Bank). <b>Cr balance</b> = salary still due to him; <b>Dr balance</b> = advance given.
      </>
    ),
  },
  VEHICLE: {
    title: 'Vehicles',
    add: 'ADD VEHICLE',
    codeLabel: 'Registration no.',
    typeLabel: 'Type',
    types: ['Tipper', 'Lorry', 'JCB', 'Excavator', 'Loader', 'Tractor', 'Car / Jeep'],
    defaultDivision: 'VEHICLE',
    note: (
      <>
        Each vehicle has an own expense account (<b>Vehicle Running – reg no.</b>). Diesel, repairs, tyres, batta for that vehicle: use <b>Spend</b> (Payment voucher). <b>Trips</b> =
        sales invoices with this vehicle number. So you see cost and trips per vehicle.
      </>
    ),
  },
  MACHINERY: {
    title: 'Machineries',
    add: 'ADD MACHINE',
    codeLabel: 'Model / serial no.',
    typeLabel: 'Type',
    types: ['Jaw crusher', 'Cone crusher', 'VSI crusher', 'Screen', 'Washer', 'Conveyor', 'Generator', 'Compressor / Drill', 'Excavator'],
    defaultDivision: 'PLANT',
    note: (
      <>
        Each machine has an own maintenance account (<b>Machinery Maintenance – name</b>). Spare parts, repairs and service for that machine: use <b>Spend</b> (Payment voucher). The
        total shows here per machine, and in Expense Analysis / Division P&amp;L under its division.
      </>
    ),
  },
};

export function MembersScreen({ kind }: { kind: MemberKind }) {
  const cfg = CFG[kind];
  const { can } = useErp();
  const [tab, setTab] = useState<'ACTIVE' | 'INACTIVE' | 'ALL'>('ACTIVE');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01');
  const [to, setTo] = useState(todayIST());
  const [editing, setEditing] = useState<Member | 'new' | null>(null);
  const { data, error, loading, reload } = useData<{ rows: Member[] }>('/members', { kind, from, to });
  useHotkeys({ 'Alt+C': () => can('masters.write') && setEditing('new') });
  const money = can('reports.financial');

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const active = rows.filter((r) => r.isActive);
  const shown = useMemo(
    () => rows.filter((r) => (tab === 'ALL' || (tab === 'ACTIVE') === r.isActive) && matches(search, r.name, r.code, r.type, r.phone)),
    [rows, tab, search],
  );
  const spent = rows.reduce((s, r) => s + num(r.periodDebit) - (kind === 'EMPLOYEE' ? 0 : num(r.periodCredit)), 0);
  const due = rows.reduce((s, r) => s + Math.max(-num(r.closing), 0), 0);
  const trips = rows.reduce((s, r) => s + (r.trips ?? 0), 0);
  const top = [...rows].sort((a, b) => num(b.periodDebit) - num(a.periodDebit))[0];

  const payHref = (m: Member) =>
    `/erp/voucher/payment?dr=${m.ledgerId}&division=${m.division ?? cfg.defaultDivision}&narration=${encodeURIComponent(
      kind === 'EMPLOYEE' ? `Paid to ${m.name}` : `${kind === 'VEHICLE' ? m.code : m.name}: `,
    )}`;

  const head: (string | { label: string; right?: boolean; center?: boolean })[] = [
    '#',
    'Name',
    cfg.codeLabel,
    { label: cfg.typeLabel, center: true },
    { label: 'Division', center: true },
    ...(kind === 'VEHICLE' ? [{ label: 'Trips', right: true }] : []),
    ...(money
      ? kind === 'EMPLOYEE'
        ? [
            { label: 'Salary booked', right: true },
            { label: 'Paid', right: true },
            { label: 'Balance', right: true },
          ]
        : [
            { label: 'Spent (period)', right: true },
            { label: 'Total to date', right: true },
          ]
      : []),
    { label: 'Action', center: true },
  ];

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId={`${kind}Tab`}
        tabs={[
          { id: 'ACTIVE', label: 'Active', count: active.length },
          { id: 'INACTIVE', label: 'Inactive', count: rows.length - active.length },
          { id: 'ALL', label: 'All', count: rows.length },
        ]}
        active={tab}
        onTab={(t) => setTab(t as typeof tab)}
        action={{ label: cfg.add, onClick: () => setEditing('new'), hidden: !can('masters.write') }}
      />
      <KpiGrid>
        <Kpi label={`Total ${cfg.title.toLowerCase()}`} value={rows.length} sub={`${active.length} active`} />
        {kind === 'VEHICLE' ? (
          <Kpi label="Trips (period)" value={trips} sub="Sales invoices with a vehicle no." />
        ) : (
          <Kpi label={kind === 'EMPLOYEE' ? 'With phone no.' : 'Plant machines'} value={kind === 'EMPLOYEE' ? rows.filter((r) => r.phone).length : rows.filter((r) => r.division === 'PLANT').length} />
        )}
        {money ? (
          <>
            <Kpi label={kind === 'EMPLOYEE' ? 'Paid (period)' : 'Spent (period)'} value={`₹ ${inr(spent)}`} sub={`${from.split('-').reverse().join('-')} to ${to.split('-').reverse().join('-')}`} accent />
            {kind === 'EMPLOYEE' ? (
              <Kpi label="Salary still due" value={`₹ ${inr(due)}`} sub="Cr balances of staff accounts" />
            ) : (
              <Kpi label="Highest cost" value={top && num(top.periodDebit) > 0 ? top.name : '—'} sub={top && num(top.periodDebit) > 0 ? `₹ ${inr(top.periodDebit)}` : 'No spend in period'} />
            )}
          </>
        ) : (
          <>
            <Kpi label="Inactive" value={rows.length - active.length} />
            <Kpi label="Records" value={rows.length} />
          </>
        )}
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{
          name: cfg.title.toLowerCase(),
          rows: () => [
            ['Name', cfg.codeLabel, cfg.typeLabel, 'Division', 'Phone', 'Debit (period)', 'Credit (period)', 'Balance'],
            ...shown.map((r) => [r.name, r.code ?? '', r.type ?? '', r.division ?? '', r.phone ?? '', r.periodDebit, r.periodCredit, r.closing]),
          ],
        }}
      >
        <DateInput label="From" value={from} onChange={setFrom} />
        <DateInput label="To" value={to} onChange={setTo} />
      </Toolbar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <CTable head={head} empty={!shown.length && `No ${cfg.title.toLowerCase()} here yet. Use ${cfg.add}.`}>
          {shown.map((r, i) => (
            <tr key={r.id} className={`hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 ${r.isActive ? '' : 'opacity-60'}`}>
              <CTd center className="font-mono text-zinc-400 text-[11px]">{i + 1}</CTd>
              <CTd>
                <div className="font-bold text-zinc-950 dark:text-white">{r.name}</div>
                {r.phone && <div className="text-[10px] text-zinc-400 font-mono mt-0.5">{r.phone}</div>}
              </CTd>
              <CTd className="font-mono">{r.code ?? '—'}</CTd>
              <CTd center>{r.type ? <Pill>{r.type}</Pill> : '—'}</CTd>
              <CTd center>{r.division ? <Pill tone="orange">{r.division}</Pill> : '—'}</CTd>
              {kind === 'VEHICLE' && <CTd right>{r.trips ?? 0}</CTd>}
              {money &&
                (kind === 'EMPLOYEE' ? (
                  <>
                    <CTd right>{inr(r.periodCredit, { blankZero: true })}</CTd>
                    <CTd right>{inr(r.periodDebit, { blankZero: true })}</CTd>
                    <CTd right className="font-bold">{drCr(r.closing)}</CTd>
                  </>
                ) : (
                  <>
                    <CTd right className="font-bold">{inr(num(r.periodDebit) - num(r.periodCredit), { blankZero: true })}</CTd>
                    <CTd right className="text-zinc-500">{inr(r.closing, { blankZero: true })}</CTd>
                  </>
                ))}
              <CTd center>
                <div className="flex items-center justify-center gap-3">
                  {can('vouchers.write') && r.ledgerId && r.isActive && <RowLink href={payHref(r)}>{kind === 'EMPLOYEE' ? 'Pay' : 'Spend'}</RowLink>}
                  {money && r.ledgerId && <RowLink href={`/erp/reports/ledger/${r.ledgerId}?from=${from}&to=${to}`}>Statement</RowLink>}
                  {can('masters.write') && <RowButton onClick={() => setEditing(r)}>Edit</RowButton>}
                </div>
              </CTd>
            </tr>
          ))}
        </CTable>
      )}
      <ClassicNote>{cfg.note}</ClassicNote>
      {editing && (
        <MemberDialog
          kind={kind}
          member={editing === 'new' ? null : editing}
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

function MemberDialog({ kind, member, onClose, onSaved }: { kind: MemberKind; member: Member | null; onClose: () => void; onSaved: () => void }) {
  const cfg = CFG[kind];
  const [name, setName] = useState(member?.name ?? '');
  const [code, setCode] = useState(member?.code ?? '');
  const [type, setType] = useState(member?.type ?? '');
  const [phone, setPhone] = useState(member?.phone ?? '');
  const [division, setDivision] = useState(member?.division ?? cfg.defaultDivision);
  const [notes, setNotes] = useState(member?.notes ?? '');
  const [isActive, setIsActive] = useState(member?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = { name, code: kind === 'VEHICLE' ? code.toUpperCase() : code, type, phone, division, notes };
      if (member) await erp.patch(`/members/${member.id}`, { ...body, isActive });
      else await erp.post('/members', { kind, ...body });
      onSaved();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });
  const listId = `${kind}-types`;
  return (
    <Dialog title={member ? `Edit: ${member.name}` : cfg.add.replace('ADD ', 'Add ').toLowerCase().replace(/^add/, 'Add')} onClose={onClose}>
      <div className="space-y-3" data-entry-scope>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name">
            <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'EMPLOYEE' ? 'Vishnu' : kind === 'VEHICLE' ? 'Tipper 1' : 'Primary Crusher'} />
          </Field>
          <Field label={cfg.codeLabel}>
            <TextInput value={code} onChange={(e) => setCode(e.target.value)} placeholder={kind === 'VEHICLE' ? 'KL 07 AB 1234' : ''} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={cfg.typeLabel}>
            <TextInput list={listId} value={type} onChange={(e) => setType(e.target.value)} />
            <datalist id={listId}>
              {cfg.types.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </Field>
          <Field label="Division" hint="Costs go to this division in Division P&L.">
            <SelectInput value={division} onChange={(e) => setDivision(e.target.value)}>
              {DIVISIONS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={kind === 'EMPLOYEE' ? 'Phone' : 'Contact phone'}>
            <TextInput value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Notes">
            <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} onLastEnter={save} />
          </Field>
        </div>
        {member && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Active (untick when sold / left; history stays)
          </label>
        )}
        {!member && <p className="text-xs text-muted-foreground">An own account is created automatically, so every payment for it can be tracked.</p>}
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy} disabled={!name.trim() || (kind === 'VEHICLE' && !code.trim())}>
            Save (Ctrl+A)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
