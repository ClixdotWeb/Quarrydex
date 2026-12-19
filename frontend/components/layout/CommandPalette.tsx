'use client';

import { ArrowRight, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavGroups } from './Sidebar';

/** Ctrl+K: type a screen name and press Enter to open it. Lists only screens this user may open. */
export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const groups = useNavGroups();
  const [query, setQuery] = useState('');
  const [hi, setHi] = useState(0);

  const all = useMemo(() => groups.flatMap((g) => g.items.map((it) => ({ ...it, group: g.name }))), [groups]);
  const q = query.trim().toLowerCase();
  const filtered = all.filter((a) => !q || a.name.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setHi(0);
    }
  }, [isOpen]);
  useEffect(() => setHi(0), [q]);

  if (!isOpen) return null;

  const open = (href: string) => {
    router.push(href);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-50 w-full max-w-lg rounded-2xl border border-black/[0.08] bg-white p-3 shadow-2xl dark:border-white/[0.12] dark:bg-zinc-950">
        <div className="flex items-center gap-2 border-b border-black/[0.06] px-3 py-2 dark:border-white/[0.08]">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Type a screen name (e.g. sales, payment, trial balance)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHi((h) => Math.min(h + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHi((h) => Math.max(h - 1, 0));
              } else if (e.key === 'Enter' && filtered[hi]) {
                open(filtered[hi].href);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            autoFocus
            className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-white"
          />
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-80 space-y-1 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400">No matching screen.</div>
          ) : (
            filtered.map((item, i) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  onClick={() => open(item.href)}
                  onMouseEnter={() => setHi(i)}
                  className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs ${i === hi ? 'bg-zinc-100 dark:bg-zinc-900' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg border border-black/[0.04] bg-zinc-100 p-1.5 text-zinc-700 dark:border-white/[0.08] dark:bg-zinc-800 dark:text-zinc-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="font-semibold text-zinc-900 dark:text-white">{item.name}</span>
                      <span className="text-[10px] text-zinc-400">{item.group}</span>
                    </div>
                  </div>
                  <span className="flex items-center gap-2">
                    {item.keys && <kbd className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[10px] text-zinc-500 dark:bg-zinc-800">{item.keys}</kbd>}
                    <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                  </span>
                </button>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-black/[0.06] px-2 pt-2 text-[10px] text-zinc-400 dark:border-white/[0.08]">
          <span>↑ ↓ move</span>
          <span>Enter open</span>
          <span>Esc close</span>
        </div>
      </div>
    </div>
  );
}
