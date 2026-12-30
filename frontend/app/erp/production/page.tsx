'use client';

import { clsx } from 'clsx';
import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useIdemKey } from '@/components/erp/accounting';
import { itemOptions } from '@/components/erp/masters';
import { Picker } from '@/components/erp/Picker';
import { Btn, ErrorBox, Field, Kbd, Loading, NumInput, PageHeader, Panel, SelectInput, Stat, Table, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { inr, num, pct, qtyFmt, rateFmt, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface ConfigItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: 'RAW_MATERIAL' | 'CONSUMABLE' | 'FINISHED_GOOD';
  currentStock: string;
  avgCost: string;
}
interface Config {
  businessType: 'QUARRY_PLANT' | 'WASHING_PLANT' | null;
  defaults: any;
  items: ConfigItem[];
  directLedgers: { id: string; name: string; systemKey: string | null }[];
}

type Tab = 'WASHING' | 'PLANT_PROCESSING' | 'BLASTING';

export default function ProductionPage() {
  const { can } = useErp();
  const { data: cfg, error, loading, reload } = useData<Config>('/production/config');
  const tabs: Tab[] = cfg?.businessType === 'WASHING_PLANT' ? ['WASHING'] : ['BLASTING', 'PLANT_PROCESSING'];
  const [tab, setTab] = useState<Tab | null>(null);
  useEffect(() => {
    if (cfg && (!tab || !tabs.includes(tab))) setTab(tabs[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg]);
  useHotkeys({ 'Alt+1': () => tabs[0] && setTab(tabs[0]), 'Alt+2': () => tabs[1] && setTab(tabs[1]) });

  if (!can('production.write')) return <ErrorBox error="Your role cannot enter production batches." />;
  if (loading && !cfg) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!cfg || !tab) return null;

  const label: Record<Tab, string> = { WASHING: 'Washing batch', PLANT_PROCESSING: 'Plant processing', BLASTING: 'Daily blasting' };
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Production Batch"
        subtitle="Input → wastage / yield → finished stock. The cost of wastage is absorbed into the output."
        keys={tabs.length > 1 ? 'Alt+1 / Alt+2 switch · Ctrl+A save' : 'Ctrl+A save'}
        actions={
          <>
            <Link href="/erp/production/register" className="text-sm text-muted-foreground underline-offset-2 hover:underline">
              Register
            </Link>
            <Kbd>Alt+F7</Kbd>
          </>
        }
      />
      {tabs.length > 1 && (
        <div role="tablist" className="mb-3 inline-flex rounded-lg border border-border bg-card p-1">
          {tabs.map((t, i) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {label[t]} <span className="ml-1 font-mono text-[10px] opacity-70">Alt+{i + 1}</span>
            </button>
          ))}
        </div>
      )}
      {tab === 'BLASTING' ? <BlastingForm key="b" cfg={cfg} onSaved={reload} /> : <ProcessingForm key={tab} cfg={cfg} batchType={tab} onSaved={reload} />}
    </div>
  );
}

/** Debounced server preview: the numbers shown are exactly what saving will post. */
function usePreview<T>(path: string, body: any, ready: boolean) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = JSON.stringify(body);
  const seq = useRef(0);
  useEffect(() => {
    if (!ready) {
      setData(null);
      setError(null);
      return;
    }
    const mine = ++seq.current;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await erp.post<T>(path, body);
        if (mine === seq.current) {
          setData(r);
          setError(null);
        }
      } catch (e) {
        if (mine === seq.current) {
          setData(null);
          setError(errMsg(e));
        }
      } finally {
        if (mine === seq.current) setBusy(false);
      }
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, path]);
  return { data, error, busy };
}

function SavedNote({ saved }: { saved: { id: string; batchNumber: string } | null }) {
  if (!saved) return null;
  return (
    <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
      Saved batch{' '}
      <Link className="font-semibold underline" href={`/erp/production/${saved.id}`}>
        {saved.batchNumber}
      </Link>
      . Stock and accounts are updated.
    </div>
  );
}

function DivisionSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const divisions = useData<{ id: string; code: string; name: string }[]>('/divisions');
  return (
    <SelectInput value={value} onChange={(e) => onChange(e.target.value)}>
      {(divisions.data ?? []).map((d) => (
        <option key={d.id} value={d.code}>
          {d.name}
        </option>
      ))}
    </SelectInput>
  );
}

// ---------------------------------------------------------------------------
// Washing (Kohinoor) and plant processing (Bita) share one form.
// ---------------------------------------------------------------------------

function ProcessingForm({ cfg, batchType, onSaved }: { cfg: Config; batchType: 'WASHING' | 'PLANT_PROCESSING'; onSaved: () => void }) {
  const d = (batchType === 'WASHING' ? cfg.defaults?.washing : cfg.defaults?.plantProcessing) ?? {};
  const byCode = (code?: string) => cfg.items.find((i) => i.code === code)?.id ?? null;
  const [date, setDate] = useState(todayIST());
  const [division, setDivision] = useState('PLANT');
  const [inputItemId, setInputItemId] = useState<string | null>(byCode(d.inputItemCode));
  const [inputQty, setInputQty] = useState('');
  const [wastagePct, setWastagePct] = useState(d.wastagePct !== undefined ? String(d.wastagePct) : '');
  const [outputs, setOutputs] = useState<{ key: number; itemId: string | null; splitPct: string }[]>(
    (d.outputs ?? []).map((o: any, i: number) => ({ key: i + 1, itemId: byCode(o.itemCode), splitPct: String(o.splitPct) })),
  );
  const [costs, setCosts] = useState<{ key: number; ledgerId: string; amount: string }[]>(
    cfg.directLedgers
      .filter((l) => (batchType === 'WASHING' ? ['WASHING_LABOUR', 'DIRECT_POWER_WATER'] : ['PLANT_LABOUR', 'PLANT_POWER']).includes(l.systemKey ?? ''))
      .map((l, i) => ({ key: i + 1, ledgerId: l.id, amount: '' })),
  );
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState<{ id: string; batchNumber: string } | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!outputs.length) setOutputs([{ key: 1, itemId: null, splitPct: '' }]);
  }, [outputs.length]);

  const rawOptions = useMemo(() => itemOptions(cfg.items as any, (i) => i.category === 'RAW_MATERIAL'), [cfg.items]);
  const fgOptions = useMemo(() => itemOptions(cfg.items as any, (i) => i.category === 'FINISHED_GOOD'), [cfg.items]);
  const input = cfg.items.find((i) => i.id === inputItemId);
  const splitTotal = outputs.reduce((s, o) => s + num(o.splitPct), 0);

  const body = {
    batchType,
    date,
    division,
    inputItemId,
    inputQty,
    wastagePct,
    outputs: outputs.filter((o) => o.itemId).map((o) => ({ itemId: o.itemId, splitPct: o.splitPct })),
    directCosts: costs.filter((c) => num(c.amount) > 0).map((c) => ({ ledgerId: c.ledgerId, amount: c.amount })),
    notes: notes || undefined,
  };
  const ready = !!inputItemId && num(inputQty) > 0 && wastagePct !== '' && body.outputs.length > 0 && Math.abs(splitTotal - 100) < 0.001;
  const preview = usePreview<any>('/production/processing/preview', body, ready);

  const [idemKey, renewKey] = useIdemKey();
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setSaveErr(null);
    try {
      const b = await erp.save<{ id: string; batchNumber: string }>('/production/processing', body as unknown as Record<string, unknown>, idemKey);
      renewKey();
      setSaved(b);
      setInputQty('');
      setCosts((cs) => cs.map((c) => ({ ...c, amount: '' })));
      setNotes('');
      onSaved();
    } catch (e) {
      setSaveErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save, Escape: () => (!inputQty || confirm('Discard this batch?')) && router.push('/erp') });

  return (
    <div data-entry-scope>
      <SavedNote saved={saved} />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <Panel>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="Date">
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Division">
              <DivisionSelect value={division} onChange={setDivision} />
            </Field>
            <Field label="Input (raw material)" className="col-span-2" hint={input ? `In stock: ${qtyFmt(input.currentStock, input.unit)} @ ₹${rateFmt(input.avgCost)}` : undefined}>
              <Picker options={rawOptions} value={inputItemId} onChange={setInputItemId} placeholder="Raw material…" />
            </Field>
            <Field label={`Input qty${input ? ` (${input.unit})` : ''}`}>
              <NumInput autoFocus value={inputQty} onChange={(e) => setInputQty(e.target.value)} />
            </Field>
            <Field label="Wastage %" hint={d.wastagePct !== undefined ? `Default ${d.wastagePct}%` : 'No default set'}>
              <NumInput value={wastagePct} onChange={(e) => setWastagePct(e.target.value)} />
            </Field>
            <Field label="Yield %">
              <div className="flex h-9 items-center rounded-md bg-muted px-2.5 text-sm tabular-nums">{wastagePct === '' ? '—' : pct(100 - num(wastagePct))}</div>
            </Field>
          </div>

          <h3 className="mb-1.5 mt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Output split (of yield, must total 100%)</h3>
          {outputs.map((o) => (
            <div key={o.key} className="mb-1.5 grid grid-cols-[1fr_7rem_2rem] gap-2">
              <Picker options={fgOptions} value={o.itemId} onChange={(id) => setOutputs((os) => os.map((x) => (x.key === o.key ? { ...x, itemId: id } : x)))} placeholder="Finished item…" />
              <NumInput aria-label="Split %" value={o.splitPct} placeholder="%" onChange={(e) => setOutputs((os) => os.map((x) => (x.key === o.key ? { ...x, splitPct: e.target.value } : x)))} />
              <button type="button" tabIndex={-1} aria-label="Remove output" className="flex h-9 w-8 items-center justify-center text-muted-foreground hover:text-red-600" onClick={() => setOutputs((os) => os.filter((x) => x.key !== o.key))}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <div className="flex items-center justify-between text-xs">
            <button type="button" className="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground" onClick={() => setOutputs((os) => [...os, { key: Date.now(), itemId: null, splitPct: '' }])}>
              <Plus className="h-3.5 w-3.5" /> Add output
            </button>
            <span className={clsx('font-semibold tabular-nums', Math.abs(splitTotal - 100) < 0.001 ? 'text-emerald-700' : 'text-amber-700')}>Split total {pct(splitTotal)}</span>
          </div>

          <h3 className="mb-1.5 mt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Direct costs absorbed into this batch</h3>
          {costs.map((c) => (
            <div key={c.key} className="mb-1.5 grid grid-cols-[1fr_9rem_2rem] gap-2">
              <SelectInput value={c.ledgerId} onChange={(e) => setCosts((cs) => cs.map((x) => (x.key === c.key ? { ...x, ledgerId: e.target.value } : x)))}>
                {cfg.directLedgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </SelectInput>
              <NumInput aria-label="Amount" placeholder="₹ 0.00" value={c.amount} onChange={(e) => setCosts((cs) => cs.map((x) => (x.key === c.key ? { ...x, amount: e.target.value } : x)))} />
              <button type="button" tabIndex={-1} aria-label="Remove cost" className="flex h-9 w-8 items-center justify-center text-muted-foreground hover:text-red-600" onClick={() => setCosts((cs) => cs.filter((x) => x.key !== c.key))}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-40"
            disabled={!cfg.directLedgers.length}
            onClick={() => setCosts((cs) => [...cs, { key: Date.now(), ledgerId: cfg.directLedgers[0].id, amount: '' }])}
          >
            <Plus className="h-3.5 w-3.5" /> Add cost
          </button>
          <Field label="Notes" className="mt-4">
            <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} onLastEnter={save} />
          </Field>
        </Panel>

        <PreviewPanel busy={preview.busy} error={preview.error} ready={ready} notReadyText="Enter input, quantity, wastage % and a split totalling 100% to see the cost.">
          {preview.data && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Wastage" value={qtyFmt(preview.data.wastageQty, input?.unit)} />
                <Stat label="Output" value={qtyFmt(preview.data.totalOutputQty, input?.unit)} />
                <Stat label="Input cost" value={`₹ ${inr(preview.data.input.value)}`} />
                <Stat label="Direct cost" value={`₹ ${inr(preview.data.directCost)}`} />
              </div>
              <Stat label="Cost per output unit (wastage absorbed)" value={`₹ ${rateFmt(preview.data.unitCost)}`} strong />
              <Table>
                <thead>
                  <tr>
                    <Th>Output</Th>
                    <Th right>Qty</Th>
                    <Th right>Value</Th>
                  </tr>
                </thead>
                <tbody>
                  {preview.data.outputs.map((o: any) => (
                    <tr key={o.itemId}>
                      <Td>
                        {o.item} <span className="text-xs text-muted-foreground">{pct(o.splitPct)}</span>
                      </Td>
                      <Td right>{qtyFmt(o.qty)}</Td>
                      <Td right>{inr(o.value)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
          <ErrorBox error={saveErr} />
          <Btn className="w-full" onClick={save} busy={busy} disabled={!ready || !preview.data}>
            Save batch (Ctrl+A)
          </Btn>
        </PreviewPanel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Blasting (Bita quarry).
// ---------------------------------------------------------------------------

function BlastingForm({ cfg, onSaved }: { cfg: Config; onSaved: () => void }) {
  const d = cfg.defaults?.blasting ?? {};
  const consumables = cfg.items.filter((i) => i.category === 'CONSUMABLE');
  const perHole = (itemId: string) => {
    const code = consumables.find((c) => c.id === itemId)?.code;
    return (d.perHole ?? []).find((h: any) => h.itemCode === code)?.qty as number | undefined;
  };
  const [date, setDate] = useState(todayIST());
  const [division, setDivision] = useState('QUARRY');
  const [holes, setHoles] = useState('');
  // Quantities follow the per-hole hints until the user types their own figure.
  const [used, setUsed] = useState<Record<string, { qty: string; manual: boolean }>>(() =>
    Object.fromEntries(consumables.map((c) => [c.id, { qty: '', manual: false }])),
  );
  const [drilling, setDrilling] = useState('');
  const [labour, setLabour] = useState('');
  const [yieldPct, setYieldPct] = useState(d.yieldRatioPct !== undefined ? String(d.yieldRatioPct) : '');
  const [actual, setActual] = useState('');
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState<{ id: string; batchNumber: string } | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const h = num(holes);
    setUsed((u) =>
      Object.fromEntries(
        Object.entries(u).map(([id, v]) => {
          const ph = perHole(id);
          return [id, v.manual || ph === undefined ? v : { qty: h > 0 ? String(+(h * ph).toFixed(3)) : '', manual: false }];
        }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holes]);

  const output = cfg.items.find((i) => i.code === (d.outputItemCode ?? 'RAW_STONE'));
  const body = {
    date,
    division,
    holesDrilled: Math.trunc(num(holes)),
    consumables: Object.entries(used)
      .filter(([, v]) => num(v.qty) > 0)
      .map(([itemId, v]) => ({ itemId, qty: v.qty })),
    drillingCost: drilling || '0',
    blastingLabourCost: labour || '0',
    yieldRatioPct: yieldPct,
    actualOutputQty: actual || undefined,
    notes: notes || undefined,
  };
  const ready = num(holes) >= 1 && Number.isInteger(num(holes)) && num(yieldPct) > 0;
  const preview = usePreview<any>('/production/blasting/preview', body, ready);

  const [idemKey, renewKey] = useIdemKey();
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setSaveErr(null);
    try {
      const b = await erp.save<{ id: string; batchNumber: string }>('/production/blasting', body as unknown as Record<string, unknown>, idemKey);
      renewKey();
      setSaved(b);
      setHoles('');
      setUsed(Object.fromEntries(consumables.map((c) => [c.id, { qty: '', manual: false }])));
      setDrilling('');
      setLabour('');
      setActual('');
      setNotes('');
      onSaved();
    } catch (e) {
      setSaveErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save, Escape: () => (!holes || confirm('Discard this blast?')) && router.push('/erp') });

  return (
    <div data-entry-scope>
      <SavedNote saved={saved} />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <Panel>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="Date">
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Division">
              <DivisionSelect value={division} onChange={setDivision} />
            </Field>
            <Field label="Holes drilled">
              <NumInput autoFocus value={holes} onChange={(e) => setHoles(e.target.value.replace('.', ''))} />
            </Field>
            <Field label="Yield ratio %" hint={d.yieldRatioPct !== undefined ? `Default ${d.yieldRatioPct}% (≈90–120 per 100 holes)` : 'No default set'}>
              <NumInput value={yieldPct} onChange={(e) => setYieldPct(e.target.value)} />
            </Field>
          </div>

          <h3 className="mb-1.5 mt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Consumables used (hint = per hole × holes, editable)</h3>
          <div className="grid gap-2 md:grid-cols-3">
            {consumables.map((c) => (
              <Field key={c.id} label={`${c.name} (${c.unit})`} hint={`${perHole(c.id) !== undefined ? `${perHole(c.id)} per hole · ` : ''}stock ${qtyFmt(c.currentStock)}`}>
                <NumInput value={used[c.id]?.qty ?? ''} onChange={(e) => setUsed((u) => ({ ...u, [c.id]: { qty: e.target.value, manual: true } }))} />
              </Field>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Field label="Drilling cost ₹">
              <NumInput value={drilling} onChange={(e) => setDrilling(e.target.value)} />
            </Field>
            <Field label="Blasting labour ₹">
              <NumInput value={labour} onChange={(e) => setLabour(e.target.value)} />
            </Field>
            <Field label={`Actual loads counted${output ? ` (${output.unit})` : ''}`} hint="Optional: overrides the estimate">
              <NumInput value={actual} onChange={(e) => setActual(e.target.value)} />
            </Field>
          </div>
          <Field label="Notes (rock / rain conditions)" className="mt-4">
            <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} onLastEnter={save} />
          </Field>
        </Panel>

        <PreviewPanel busy={preview.busy} error={preview.error} ready={ready} notReadyText="Enter holes drilled and yield % to see output and cost.">
          {preview.data && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Estimated output" value={qtyFmt(preview.data.estimatedOutputQty, preview.data.output.unit)} />
                <Stat label={preview.data.usedActualOutput ? 'Counted (used)' : 'Output used'} value={qtyFmt(preview.data.finalOutputQty, preview.data.output.unit)} />
                <Stat label="Consumables" value={`₹ ${inr(preview.data.consumablesCost)}`} />
                <Stat label="Drilling + labour" value={`₹ ${inr(num(preview.data.drillingCost) + num(preview.data.blastingLabourCost))}`} />
              </div>
              <Stat label="Total blast cost" value={`₹ ${inr(preview.data.totalCost)}`} />
              <Stat label={`Cost per ${preview.data.output.unit}`} value={`₹ ${rateFmt(preview.data.unitCost)}`} strong />
              {preview.data.consumables.length > 0 && (
                <Table>
                  <tbody>
                    {preview.data.consumables.map((c: any) => (
                      <tr key={c.item}>
                        <Td>{c.item}</Td>
                        <Td right>{qtyFmt(c.qty)}</Td>
                        <Td right>{inr(c.value)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </>
          )}
          <ErrorBox error={saveErr} />
          <Btn className="w-full" onClick={save} busy={busy} disabled={!ready || !preview.data}>
            Save blast (Ctrl+A)
          </Btn>
        </PreviewPanel>
      </div>
    </div>
  );
}

function PreviewPanel({ busy, error, ready, notReadyText, children }: { busy: boolean; error: string | null; ready: boolean; notReadyText: string; children: React.ReactNode }) {
  return (
    <Panel title="Live cost preview" right={busy ? <span className="text-[11px] text-muted-foreground">calculating…</span> : null} className="h-fit lg:sticky lg:top-0">
      <div className="space-y-3" aria-live="polite">
        {!ready && <p className="text-sm text-muted-foreground">{notReadyText}</p>}
        <ErrorBox error={ready ? error : null} />
        {children}
      </div>
    </Panel>
  );
}
