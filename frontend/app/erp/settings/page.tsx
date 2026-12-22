'use client';

import { clsx } from 'clsx';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useVisibleActions } from '@/components/erp/ErpShell';
import { Btn, ErrorBox, Field, Kbd, Loading, NumInput, PageHeader, Panel, SelectInput, TextInput } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { num } from '@/lib/erp/format';
import { ACTIONS, eventToCombo, loadKeymap, pauseHotkeys, saveKeymap } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

export default function SettingsPage() {
  const { can } = useErp();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader title="Settings" />
      {can('masters.write') && <ProductionDefaults />}
      <Shortcuts />
      <ChangePassword />
    </div>
  );
}

// ---------------------------------------------------------------------------

interface Split {
  itemCode: string;
  splitPct: string;
}

function ProductionDefaults() {
  const { me } = useErp();
  const washing = me?.activeCompany?.businessType === 'WASHING_PLANT';
  const { data: cfg, loading, error, reload } = useData<any>('/production/config');
  const [proc, setProc] = useState<{ inputItemCode: string; wastagePct: string; outputs: Split[] }>({ inputItemCode: '', wastagePct: '', outputs: [] });
  const [blast, setBlast] = useState<{ yieldRatioPct: string; outputItemCode: string; perHole: { itemCode: string; qty: string }[] }>({ yieldRatioPct: '', outputItemCode: '', perHole: [] });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const procKey = washing ? 'washing' : 'plantProcessing';

  useEffect(() => {
    if (!cfg) return;
    const p = cfg.defaults?.[procKey] ?? {};
    setProc({
      inputItemCode: p.inputItemCode ?? '',
      wastagePct: p.wastagePct !== undefined ? String(p.wastagePct) : '',
      outputs: (p.outputs ?? []).map((o: any) => ({ itemCode: o.itemCode, splitPct: String(o.splitPct) })),
    });
    const b = cfg.defaults?.blasting ?? {};
    const consumables = cfg.items.filter((i: any) => i.category === 'CONSUMABLE');
    setBlast({
      yieldRatioPct: b.yieldRatioPct !== undefined ? String(b.yieldRatioPct) : '',
      outputItemCode: b.outputItemCode ?? '',
      perHole: consumables.map((c: any) => ({ itemCode: c.code, qty: String((b.perHole ?? []).find((h: any) => h.itemCode === c.code)?.qty ?? '') })),
    });
  }, [cfg, procKey]);

  if (loading && !cfg) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!cfg) return null;
  const raw = cfg.items.filter((i: any) => i.category === 'RAW_MATERIAL');
  const fg = cfg.items.filter((i: any) => i.category === 'FINISHED_GOOD');
  const splitTotal = proc.outputs.reduce((s, o) => s + num(o.splitPct), 0);

  const save = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const defaults: any = { ...cfg.defaults };
      defaults[procKey] = {
        inputItemCode: proc.inputItemCode || undefined,
        wastagePct: proc.wastagePct === '' ? undefined : proc.wastagePct,
        outputs: proc.outputs.filter((o) => o.itemCode),
      };
      if (!washing) {
        defaults.blasting = {
          yieldRatioPct: blast.yieldRatioPct === '' ? undefined : blast.yieldRatioPct,
          outputItemCode: blast.outputItemCode || undefined,
          perHole: blast.perHole.filter((h) => h.qty !== '').map((h) => ({ itemCode: h.itemCode, qty: h.qty })),
        };
      }
      await erp.patch('/production/config', { defaults });
      setMsg('Saved. New batches start with these values; each batch can still change them.');
      reload();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Production defaults (editable per batch)">
      <div className="space-y-5" data-entry-scope>
        <div>
          <h3 className="mb-2 text-sm font-semibold">{washing ? 'Washing' : 'Plant processing'}</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Default input">
              <SelectInput value={proc.inputItemCode} onChange={(e) => setProc({ ...proc, inputItemCode: e.target.value })}>
                <option value="">—</option>
                {raw.map((i: any) => (
                  <option key={i.code} value={i.code}>
                    {i.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Wastage %">
              <NumInput value={proc.wastagePct} onChange={(e) => setProc({ ...proc, wastagePct: e.target.value })} />
            </Field>
          </div>
          <div className="mt-2 space-y-1.5">
            {proc.outputs.map((o, i) => (
              <div key={i} className="grid grid-cols-[1fr_7rem_2rem] gap-2">
                <SelectInput value={o.itemCode} onChange={(e) => setProc({ ...proc, outputs: proc.outputs.map((x, j) => (j === i ? { ...x, itemCode: e.target.value } : x)) })}>
                  <option value="">Output item…</option>
                  {fg.map((it: any) => (
                    <option key={it.code} value={it.code}>
                      {it.name}
                    </option>
                  ))}
                </SelectInput>
                <NumInput aria-label="Split %" placeholder="%" value={o.splitPct} onChange={(e) => setProc({ ...proc, outputs: proc.outputs.map((x, j) => (j === i ? { ...x, splitPct: e.target.value } : x)) })} />
                <button type="button" aria-label="Remove" className="flex h-9 w-8 items-center justify-center text-muted-foreground hover:text-red-600" onClick={() => setProc({ ...proc, outputs: proc.outputs.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <div className="flex justify-between text-xs">
              <button type="button" className="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground" onClick={() => setProc({ ...proc, outputs: [...proc.outputs, { itemCode: '', splitPct: '' }] })}>
                <Plus className="h-3.5 w-3.5" /> Add output
              </button>
              {proc.outputs.length > 0 && <span className={clsx('font-semibold', Math.abs(splitTotal - 100) < 0.001 ? 'text-emerald-700' : 'text-amber-700')}>Split total {splitTotal}%</span>}
            </div>
          </div>
        </div>

        {!washing && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Blasting</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Yield ratio %" hint="e.g. 90.9 (≈55 holes → 50 loads)">
                <NumInput value={blast.yieldRatioPct} onChange={(e) => setBlast({ ...blast, yieldRatioPct: e.target.value })} />
              </Field>
              <Field label="Output item">
                <SelectInput value={blast.outputItemCode} onChange={(e) => setBlast({ ...blast, outputItemCode: e.target.value })}>
                  <option value="">—</option>
                  {raw.map((i: any) => (
                    <option key={i.code} value={i.code}>
                      {i.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              {blast.perHole.map((h, i) => (
                <Field key={h.itemCode} label={`${cfg.items.find((x: any) => x.code === h.itemCode)?.name} per hole`}>
                  <NumInput value={h.qty} onChange={(e) => setBlast({ ...blast, perHole: blast.perHole.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)) })} />
                </Field>
              ))}
            </div>
          </div>
        )}
        <ErrorBox error={err} />
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        <div className="flex justify-end">
          <Btn onClick={save} busy={busy}>
            Save defaults
          </Btn>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------

function Shortcuts() {
  const actions = useVisibleActions();
  const [map, setMap] = useState<Record<string, string>>(() => loadKeymap());
  const [capturing, setCapturing] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  useEffect(() => {
    pauseHotkeys(!!capturing);
    return () => pauseHotkeys(false);
  }, [capturing]);

  const assign = (id: string, combo: string) => {
    const clash = Object.entries(map).find(([k, v]) => k !== id && v === combo);
    setWarning(clash ? `${combo} was on “${ACTIONS.find((a) => a.id === clash[0])?.label}”; that one is now unassigned.` : null);
    const next = { ...map, [id]: combo, ...(clash ? { [clash[0]]: '' } : {}) };
    setMap(next);
    saveKeymap(next);
    setCapturing(null);
  };

  return (
    <Panel title="Keyboard shortcuts (this browser)">
      <p className="mb-3 text-xs text-muted-foreground">
        Click a shortcut, then press the new key combination. F-keys and Alt+letter work best; some browsers keep F6 / Alt+D for themselves — rebind those if they do not respond.
      </p>
      <div className="grid gap-1.5 md:grid-cols-2">
        {actions.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-md px-2 py-1 hover:bg-muted">
            <span className="text-sm">{a.label}</span>
            <button
              className={clsx('min-w-[6rem] rounded border px-2 py-1 text-right font-mono text-xs', capturing === a.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}
              onClick={() => setCapturing(a.id)}
              onKeyDown={(e) => {
                if (capturing !== a.id) return;
                e.preventDefault();
                e.stopPropagation();
                if (e.key === 'Escape') return setCapturing(null);
                const combo = eventToCombo(e);
                if (combo) assign(a.id, combo);
              }}
              onBlur={() => capturing === a.id && setCapturing(null)}
            >
              {capturing === a.id ? 'press keys…' : map[a.id] || '—'}
            </button>
          </div>
        ))}
      </div>
      {warning && <p className="mt-2 text-xs text-amber-700">{warning}</p>}
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Inside forms: <Kbd>Enter</Kbd> next field · <Kbd>Ctrl+A</Kbd> (or <Kbd>Ctrl+Enter</Kbd>) save · <Kbd>Esc</Kbd> back · <Kbd>Alt+H</Kbd> Gateway
        </span>
        <Btn
          variant="outline"
          onClick={() => {
            const d = Object.fromEntries(ACTIONS.map((a) => [a.id, a.defaultKey]));
            setMap(d);
            saveKeymap(d);
          }}
        >
          Reset to Tally defaults
        </Btn>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await erp.post('/auth/change-password', { currentPassword: current, newPassword: next });
      setMsg('Password changed.');
      setCurrent('');
      setNext('');
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Change my password">
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end" data-entry-scope>
        <Field label="Current password">
          <TextInput type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password (8+ characters)">
          <TextInput type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} onLastEnter={save} />
        </Field>
        <Btn onClick={save} busy={busy} disabled={!current || next.length < 8}>
          Change
        </Btn>
      </div>
      <div className="mt-2">
        <ErrorBox error={err} />
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      </div>
    </Panel>
  );
}
