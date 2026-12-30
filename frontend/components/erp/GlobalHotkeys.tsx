'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ACTIONS, useHotkeys, useKeymap } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { Kbd } from './ui';

/** Actions this user may use in the active company. */
export function useVisibleActions() {
  const { me, can } = useErp();
  const bt = me?.activeCompany?.businessType ?? undefined;
  return ACTIONS.filter((a) => can(a.permission) && (!a.businessTypes || (bt && a.businessTypes.includes(bt))));
}

/**
 * Tally-style shortcuts (F4–F9, Alt+F7, Alt+letters, Alt+H) and the "?" help overlay on EVERY page after
 * login, the classic screens included (QD-026). Rendered once by AppShell.
 */
export function GlobalHotkeys() {
  const router = useRouter();
  const keymap = useKeymap();
  const actions = useVisibleActions();

  const bindings: Record<string, () => void> = {};
  for (const a of actions) {
    const combo = keymap[a.id];
    if (combo) bindings[combo] = () => router.push(a.href);
  }
  bindings['Alt+H'] = () => router.push('/erp');
  useHotkeys(bindings, true);

  // "?" (outside a text box) shows every shortcut, like Tally's help bar.
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (e.key === '?' && !typing && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setHelp((h) => !h);
      } else if (e.key === 'Escape' && help) {
        e.stopPropagation();
        setHelp(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [help]);

  if (!help) return null;
  return (
    <div role="dialog" aria-label="Keyboard shortcuts" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden" onClick={() => setHelp(false)}>
      <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-card p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold">Keyboard shortcuts</h2>
          <span className="text-xs text-muted-foreground">
            <Kbd>?</Kbd> or <Kbd>Esc</Kbd> to close · change keys in Settings
          </span>
        </div>
        <div className="grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">
          {actions.map((a) => (
            <div key={a.id} className="flex items-center justify-between border-b border-border/50 py-1">
              <span>{a.label}</span>
              {keymap[a.id] ? <Kbd>{keymap[a.id]}</Kbd> : <span className="text-xs text-muted-foreground">—</span>}
            </div>
          ))}
          {[
            ['Save (accept) the screen', 'Ctrl+A'],
            ['Next / previous field', 'Enter / Shift+Enter'],
            ['Add a line', 'Alt+A'],
            ['Back', 'Esc'],
            ['Period / date', 'Alt+F2'],
            ['Print', 'Ctrl+P'],
            ['Dashboard', 'Alt+H'],
          ].map(([l, k]) => (
            <div key={l} className="flex items-center justify-between border-b border-border/50 py-1">
              <span>{l}</span>
              <Kbd>{k}</Kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
