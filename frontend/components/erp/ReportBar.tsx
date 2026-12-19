'use client';

import { Printer } from 'lucide-react';
import { useState } from 'react';
import { firstOfMonthIST, todayIST } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { Btn, Field, TextInput } from './ui';

/** Period selector shared by reports: Alt+F2 jumps to the period like Tally. */
export function usePeriod(initial: 'month' | 'all' | 'today' = 'month') {
  const [from, setFrom] = useState(initial === 'month' ? firstOfMonthIST() : initial === 'today' ? todayIST() : '');
  const [to, setTo] = useState(todayIST());
  return { from, to, setFrom, setTo };
}

export function ReportBar({
  period,
  showFrom = true,
  toLabel = 'To',
  children,
}: {
  period: ReturnType<typeof usePeriod>;
  showFrom?: boolean;
  toLabel?: string;
  children?: React.ReactNode;
}) {
  useHotkeys({
    'Alt+F2': () => document.querySelector<HTMLInputElement>('[data-period-from], [data-period-to]')?.focus(),
    'Ctrl+P': () => window.print(),
  });
  return (
    <div className="mb-3 flex flex-wrap items-end gap-3 print:hidden" data-entry-scope>
      {showFrom && (
        <Field label="From">
          <TextInput data-period-from="" type="date" value={period.from} onChange={(e) => period.setFrom(e.target.value)} className="w-40" />
        </Field>
      )}
      <Field label={toLabel}>
        <TextInput data-period-to="" type="date" value={period.to} onChange={(e) => period.setTo(e.target.value)} className="w-40" />
      </Field>
      {children}
      <Btn variant="outline" onClick={() => window.print()} className="ml-auto">
        <Printer className="h-3.5 w-3.5" /> Print (Ctrl+P)
      </Btn>
    </div>
  );
}
