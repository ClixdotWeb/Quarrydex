'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Group, LedgerLink, Line, TotalLine } from '@/components/erp/Drill';
import { ReportBar, usePeriod } from '@/components/erp/ReportBar';
import { Btn, ErrorBox, Loading, PageHeader, Panel, Table, Tag, Th } from '@/components/erp/ui';
import { dateFmt, inr, qtyFmt, rateFmt } from '@/lib/erp/format';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface BsLedger {
  ledgerId: string | null;
  ledger: string;
  amount: string;
}
interface BsGroup {
  name: string;
  total: string;
  ledgers: BsLedger[];
  items?: { item: string; unit: string; qty: string; rate: string; value: string }[];
}

export default function BalanceSheetPage() {
  const { me } = useErp();
  const period = usePeriod('month');
  const [consolidated, setConsolidated] = useState(false);
  const [openAll, setOpenAll] = useState(true);
  const { data, error, loading } = useData<any>('/reports/balance-sheet', { asOf: period.to, consolidated: consolidated ? 'true' : undefined });
  const reports: { company?: { name: string }; report: any }[] = data ? (Array.isArray(data) ? data : [{ report: data }]) : [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Balance Sheet"
        subtitle="What the business owns (assets) = what it owes (liabilities) + the owner's capital and profit. Click a group to open or close it; click a ledger for every entry behind it."
      />
      <ReportBar period={period} showFrom={false} toLabel="As on">
        <Btn variant="outline" onClick={() => setOpenAll((o) => !o)}>
          {openAll ? 'Groups only' : 'Show all detail'}
        </Btn>
        {me?.user.role === 'SUPER_ADMIN' && (
          <label className="flex h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={consolidated} onChange={(e) => setConsolidated(e.target.checked)} /> Both companies
          </label>
        )}
      </ReportBar>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="space-y-4">
          {reports.map(({ company, report: r }) => {
            const diff = Number(r.differenceInOpeningBalances);
            return (
              <Panel
                key={(company?.name ?? 'one') + String(openAll)}
                title={`${company ? company.name + ' — ' : ''}as on ${dateFmt(r.asOf)}`}
                right={r.balanced ? <Tag tone="green">Balanced</Tag> : <Tag tone="red">Opening difference ₹ {inr(diff)}</Tag>}
              >
                <div className="grid gap-6 md:grid-cols-2">
                  <Side title="Liabilities & Capital">
                    {r.groups.capital.map((g: BsGroup) => (
                      <Group key={g.name} name={g.name} total={g.total} defaultOpen={openAll} negativeRed>
                        {g.ledgers.map((l) =>
                          l.ledgerId ? (
                            <Line key={l.ledger} label={<LedgerLink ledgerId={l.ledgerId}>{l.ledger}</LedgerLink>} amount={l.amount} />
                          ) : (
                            <Line key={l.ledger} label={<Link className="underline-offset-2 hover:text-[#FF5A36] hover:underline" href="/erp/reports/profit-loss">{l.ledger} — see Profit &amp; Loss</Link>} amount={l.amount} />
                          ),
                        )}
                      </Group>
                    ))}
                    {r.groups.liabilities.map((g: BsGroup) => (
                      <Group key={g.name} name={g.name} total={g.total} defaultOpen={openAll}>
                        {g.ledgers.map((l) => (
                          <Line key={l.ledger} label={<LedgerLink ledgerId={l.ledgerId}>{l.ledger}</LedgerLink>} amount={l.amount} />
                        ))}
                      </Group>
                    ))}
                    {diff > 0 && <Line label="Difference in opening balances" amount={diff} indent={0} />}
                    <TotalLine label="Total" amount={Number(r.totals.liabilitiesAndEquity) + Math.max(0, diff)} />
                  </Side>
                  <Side title="Assets">
                    {r.groups.assets.map((g: BsGroup) => (
                      <Group key={g.name} name={g.name} total={g.total} defaultOpen={openAll}>
                        {g.items
                          ? g.items.map((i) => (
                              <Line key={i.item} label={i.item} sub={`${qtyFmt(i.qty, i.unit)} @ ₹${rateFmt(i.rate)}`} amount={i.value} />
                            ))
                          : g.ledgers.map((l) => <Line key={l.ledger} label={<LedgerLink ledgerId={l.ledgerId}>{l.ledger}</LedgerLink>} amount={l.amount} />)}
                      </Group>
                    ))}
                    {diff < 0 && <Line label="Difference in opening balances" amount={-diff} indent={0} />}
                    <TotalLine label="Total" amount={Number(r.totals.assets) + Math.max(0, -diff)} />
                  </Side>
                </div>
                {r.groups.assets.some((g: BsGroup) => g.items) && (
                  <p className="mt-3 text-xs text-muted-foreground print:hidden">
                    Stock is valued at weighted average cost. Full movement per item: <Link className="underline" href="/erp/reports/stock-summary">Stock Summary</Link>.
                  </p>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Side({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold">{title}</h3>
      <Table>
        <thead>
          <tr>
            <Th>Particulars</Th>
            <Th right>Amount (₹)</Th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </Table>
    </div>
  );
}
