'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Btn, ErrorBox, Loading, Tag } from '@/components/erp/ui';
import { amountInWords, dateFmt, inr, qtyFmt } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useData } from '@/lib/erp/useData';

interface Invoice {
  id: string;
  invoiceNumber: string;
  voucherNumber: string;
  status: 'POSTED' | 'CANCELLED';
  cancelReason?: string | null;
  date: string;
  company: { name: string; address: string | null; taxNumber: string | null };
  customer: string;
  vehicleNo: string | null;
  totalAmount: string;
  taxAmount?: string;
  taxableAmount?: string;
  customerGstin?: string | null;
  taxes?: { kind: string; rate: string; amount: string }[];
  lines: { item: string; unit: string; qty: string; rate: string; amount: string; baseRate?: string; transportRate?: string; costValue?: string }[];
}

/** Customer copy by default (one rate per line). "Internal view" shows base / transport split and cost. */
export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get('new') === '1';
  const [internal, setInternal] = useState(false);
  const { data: inv, error, loading } = useData<Invoice>(`/sales-invoices/${id}`, internal ? { internal: 'true' } : undefined);
  useHotkeys({ 'Ctrl+P': () => window.print() });

  if (loading && !inv) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!inv) return null;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="text-sm">{isNew && <span className="font-semibold text-emerald-700">Invoice saved. </span>}</div>
        <div className="flex gap-2">
          <Btn variant="outline" onClick={() => setInternal((v) => !v)}>
            {internal ? 'Customer copy' : 'Internal view'}
          </Btn>
          <Link href="/erp/sales" className="inline-flex h-9 items-center rounded-md border border-border px-3.5 text-sm hover:bg-muted">
            New invoice (F8)
          </Link>
          <Btn onClick={() => window.print()}>Print (Ctrl+P)</Btn>
        </div>
      </div>
      <article className="relative rounded-xl border border-border bg-white p-8 text-zinc-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {inv.status === 'CANCELLED' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rotate-[-20deg] rounded-lg border-4 border-red-500 px-6 py-2 text-5xl font-black tracking-widest text-red-500/70">CANCELLED</span>
          </div>
        )}
        <header className="flex items-start justify-between border-b border-zinc-300 pb-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight">{inv.company.name}</h1>
            {inv.company.address && <p className="text-sm text-zinc-600">{inv.company.address}</p>}
            {inv.company.taxNumber && <p className="text-sm text-zinc-600">GSTIN: {inv.company.taxNumber}</p>}
          </div>
          <div className="text-right">
            <div className="text-lg font-bold uppercase tracking-wide">Invoice</div>
            <div className="text-sm">No. {inv.invoiceNumber}</div>
            <div className="text-sm">Date {dateFmt(inv.date)}</div>
          </div>
        </header>
        <section className="grid grid-cols-2 gap-4 py-4 text-sm">
          <div>
            <div className="text-xs font-semibold uppercase text-zinc-500">Bill to</div>
            <div className="font-semibold">{inv.customer}</div>
            {inv.customerGstin && <div className="text-xs">GSTIN {inv.customerGstin}</div>}
          </div>
          {inv.vehicleNo && (
            <div className="text-right">
              <div className="text-xs font-semibold uppercase text-zinc-500">Vehicle</div>
              <div className="font-semibold">{inv.vehicleNo}</div>
            </div>
          )}
        </section>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-zinc-300 text-left text-xs uppercase text-zinc-500">
              <th className="py-2">#</th>
              <th className="py-2">Item</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Rate</th>
              {internal && <th className="py-2 text-right text-amber-700">Base / Transport</th>}
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b border-zinc-200">
                <td className="py-2">{i + 1}</td>
                <td className="py-2">{l.item}</td>
                <td className="py-2 text-right tabular-nums">{qtyFmt(l.qty, l.unit)}</td>
                <td className="py-2 text-right tabular-nums">{inr(l.rate)}</td>
                {internal && (
                  <td className="py-2 text-right tabular-nums text-amber-700">
                    {inr(l.baseRate)} + {inr(l.transportRate)} · cost {inr(l.costValue)}
                  </td>
                )}
                <td className="py-2 text-right tabular-nums">{inr(l.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {Number(inv.taxAmount ?? 0) > 0 && (
              <>
                <tr>
                  <td colSpan={internal ? 5 : 4} className="pt-3 text-right text-sm">
                    Taxable value
                  </td>
                  <td className="pt-3 text-right tabular-nums">{inr(inv.taxableAmount)}</td>
                </tr>
                {(inv.taxes ?? []).map((t) => (
                  <tr key={t.kind + t.rate}>
                    <td colSpan={internal ? 5 : 4} className="text-right text-sm">
                      {t.kind} @ {Number(t.rate)}%
                    </td>
                    <td className="text-right tabular-nums">{inr(t.amount)}</td>
                  </tr>
                ))}
              </>
            )}
            <tr>
              <td colSpan={internal ? 5 : 4} className="pt-3 text-right font-semibold">
                Total
              </td>
              <td className="pt-3 text-right text-lg font-black tabular-nums">₹ {inr(inv.totalAmount)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-4 text-sm italic text-zinc-700">{amountInWords(inv.totalAmount)}</p>
        <footer className="mt-12 flex justify-between text-xs text-zinc-500">
          <span>Ref {inv.voucherNumber}</span>
          <span className="border-t border-zinc-400 pt-1">Authorised signatory</span>
        </footer>
      </article>
      {inv.status === 'CANCELLED' && (
        <p className="mt-3 text-sm print:hidden">
          <Tag tone="red">Cancelled</Tag> {inv.cancelReason}
        </p>
      )}
    </div>
  );
}
