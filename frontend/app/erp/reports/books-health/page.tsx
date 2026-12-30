'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import { Btn, ErrorBox, Loading, PageHeader, Panel, Tag } from '@/components/erp/ui';
import { dateFmt } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';

/** The accountant's check-list: every rule that must hold for the books to be right. */
export default function BooksHealthPage() {
  const { data, error, loading, reload } = useData<any>('/reports/books-health');
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Books Health"
        subtitle="Trial balance, stock, GST and bill-wise balances checked against each other."
        actions={
          <Btn variant="outline" onClick={reload}>
            Check again
          </Btn>
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <Panel right={data.healthy ? <Tag tone="green">All good</Tag> : <Tag tone="red">Needs attention</Tag>}>
          {data.lockedUpTo && <p className="mb-2 text-xs text-muted-foreground">Books locked up to {dateFmt(data.lockedUpTo)}.</p>}
          <ul className="divide-y divide-border">
            {data.checks.map((c: any) => (
              <li key={c.key} className="flex items-start gap-3 py-2.5">
                {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-600" />}
                <div>
                  <div className="text-sm font-medium">{c.label}</div>
                  <div className="text-xs text-muted-foreground">{c.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
