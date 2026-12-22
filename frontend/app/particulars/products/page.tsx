'use client';

import { useMemo, useState } from 'react';
import { ClassicNote, ClassicTop, CTable, CTd, Kpi, KpiGrid, matches, Pill, RowButton, RowLink, Toolbar } from '@/components/erp/classic';
import { EditItemDialog } from '@/components/erp/ItemDialogs';
import { Item, useItems } from '@/components/erp/masters';
import { ErrorBox, Loading } from '@/components/erp/ui';
import { inr, num, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';

const CAT: Record<Item['category'], { label: string; tone: 'green' | 'amber' | 'blue' }> = {
  FINISHED_GOOD: { label: 'Product', tone: 'green' },
  RAW_MATERIAL: { label: 'Raw material', tone: 'amber' },
  CONSUMABLE: { label: 'Consumable', tone: 'blue' },
};

/** Products with live stock, average cost, usual sale rate and buying units. */
export default function ProductsPage() {
  const { can } = useErp();
  const { items, loading, error, reload } = useItems();
  const [tab, setTab] = useState<'FINISHED_GOOD' | 'RAW_MATERIAL' | 'CONSUMABLE' | 'ALL'>('FINISHED_GOOD');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const money = can('reports.financial');

  const count = (c: Item['category']) => items.filter((i) => i.category === c).length;
  const shown = useMemo(() => items.filter((i) => (tab === 'ALL' || i.category === tab) && matches(search, i.name, i.code)), [items, tab, search]);
  const products = items.filter((i) => i.category === 'FINISHED_GOOD');
  const value = (list: Item[]) => list.reduce((s, i) => s + num(i.stockValue), 0);
  const priced = products.filter((i) => i.saleRate).length;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      <ClassicTop
        layoutId="productsTab"
        tabs={[
          { id: 'FINISHED_GOOD', label: 'Products', count: count('FINISHED_GOOD') },
          { id: 'RAW_MATERIAL', label: 'Raw materials', count: count('RAW_MATERIAL') },
          { id: 'CONSUMABLE', label: 'Consumables', count: count('CONSUMABLE') },
          { id: 'ALL', label: 'All', count: items.length },
        ]}
        active={tab}
        onTab={(t) => setTab(t as typeof tab)}
        action={{ label: 'ADD ITEM', href: '/erp/masters/items', hidden: !can('masters.write') }}
      />
      <KpiGrid>
        <Kpi label="Products" value={products.length} sub={`${priced} with a sale rate`} />
        <Kpi label="Products in stock" value={products.filter((i) => num(i.currentStock) > 0).length} sub="Ready to sell" />
        {money ? (
          <>
            <Kpi label="Product stock value" value={`₹ ${inr(value(products))}`} sub="At weighted-average cost" accent />
            <Kpi label="All stock value" value={`₹ ${inr(value(items))}`} sub="Products + raw material + consumables" />
          </>
        ) : (
          <>
            <Kpi label="Raw materials" value={count('RAW_MATERIAL')} />
            <Kpi label="Consumables" value={count('CONSUMABLE')} />
          </>
        )}
      </KpiGrid>
      <Toolbar
        count={shown.length}
        search={search}
        setSearch={setSearch}
        csv={{
          name: 'products',
          rows: () => [
            ['Code', 'Name', 'Category', 'Stock', 'Unit', 'Avg cost', 'Value', 'Sale rate'],
            ...shown.map((i) => [i.code, i.name, i.category, i.currentStock, i.unit, money ? i.avgCost : '', money ? i.stockValue : '', i.saleRate ?? '']),
          ],
        }}
      />
      {loading && !items.length ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <CTable
          head={[
            '#',
            'Product',
            'Code',
            { label: 'Category', center: true },
            { label: 'In stock', right: true },
            'Bought in',
            ...(money ? [{ label: 'Avg cost', right: true }, { label: 'Stock value', right: true }] : []),
            { label: 'Sale rate', right: true },
            ...(money ? [{ label: 'Margin / unit', right: true }] : []),
            { label: 'Action', center: true },
          ]}
          empty={!shown.length && 'Nothing here.'}
        >
          {shown.map((i, n) => {
            const margin = i.saleRate && num(i.avgCost) > 0 ? num(i.saleRate) - num(i.avgCost) : null;
            return (
              <tr key={i.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50">
                <CTd center className="font-mono text-zinc-400 text-[11px]">{n + 1}</CTd>
                <CTd className="font-bold text-zinc-950 dark:text-white">{i.name}</CTd>
                <CTd className="font-mono text-[11px]">{i.code}</CTd>
                <CTd center>
                  <Pill tone={CAT[i.category].tone}>{CAT[i.category].label}</Pill>
                </CTd>
                <CTd right className={num(i.currentStock) > 0 ? 'font-bold' : 'text-zinc-400'}>{qtyFmt(i.currentStock, i.unit)}</CTd>
                <CTd className="text-zinc-500">{i.altUnit ? `${i.unit} or ${i.altUnit} (1 = ${num(i.altFactor)} ${i.unit})` : i.unit}</CTd>
                {money && <CTd right>{num(i.avgCost) ? rateFmt(i.avgCost) : '—'}</CTd>}
                {money && <CTd right>{inr(i.stockValue, { blankZero: true })}</CTd>}
                <CTd right className="font-bold">{i.saleRate ? rateFmt(i.saleRate) : '—'}</CTd>
                {money && (
                  <CTd right className={margin === null ? 'text-zinc-400' : margin >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                    {margin === null ? '—' : rateFmt(margin)}
                  </CTd>
                )}
                <CTd center>
                  <div className="flex items-center justify-center gap-3">
                    {can('masters.write') && <RowButton onClick={() => setEditing(i)}>Edit rate / unit</RowButton>}
                    {can('production.read') && <RowLink href="/erp/reports/stock-summary">Stock</RowLink>}
                  </div>
                </CTd>
              </tr>
            );
          })}
        </CTable>
      )}
      <ClassicNote>
        <b>Sale rate</b> is filled in automatically when you pick the product on a Sales Invoice (F8); you can still change it per bill. <b>Avg cost</b> comes from purchases and
        production (weighted average), so <b>Margin / unit</b> = sale rate − cost. <b>Bought in</b>: an item kept in CFT can also be bought by the Load (set it with Edit).
      </ClassicNote>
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
    </div>
  );
}
