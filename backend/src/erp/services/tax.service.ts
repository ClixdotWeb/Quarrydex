import { Injectable } from '@nestjs/common';
import { Ledger, TaxDirection, TaxKind } from '@prisma/client';
import { AccountingSettings } from '../core/accounting-settings';
import { PostingService, Tx } from '../core/posting.service';
import { isInterState, splitGst } from '../engine/accounting';
import { Dec, EngineError, ZERO, d, sum } from '../engine/decimal';
import { EntryInput } from '../engine/posting';

export interface TaxableLine {
  taxable: Dec;
  rate: Dec;
  hsnCode?: string | null;
}

export interface PendingTaxLine {
  ledgerId: string;
  kind: TaxKind;
  direction: TaxDirection;
  rate: Dec;
  taxable: Dec;
  amount: Dec;
  sign: number;
  hsnCode?: string | null;
}

/**
 * GST postings for one document. OUTPUT tax (sales) is credited to Output CGST/SGST/IGST; INPUT tax
 * (purchases) is debited to Input CGST/SGST/IGST. Returns (sign -1) reverse the side. Nothing happens
 * unless the company has turned GST on.
 */
@Injectable()
export class TaxService {
  constructor(private readonly posting: PostingService) {}

  /** The GST rate a line uses: explicit line rate, else the item's rate; refused when GST is off. */
  lineRate(settings: AccountingSettings, explicit: string | undefined | null, itemRate: any): Dec {
    if (!settings.gst.enabled) {
      if (explicit && d(explicit).gt(0)) throw new EngineError('GST is turned off for this company (Accounts settings).');
      return ZERO;
    }
    const r = explicit !== undefined && explicit !== null && explicit !== '' ? d(explicit) : d(itemRate ?? 0);
    if (r.lt(0) || r.gt(100)) throw new EngineError('GST rate must be between 0 and 100.');
    return r;
  }

  async build(tx: Tx, companyId: string, settings: AccountingSettings, direction: TaxDirection, party: Ledger, lines: TaxableLine[], sign: 1 | -1 = 1) {
    const perLine: Dec[] = [];
    const pending: PendingTaxLine[] = [];
    if (!settings.gst.enabled || !lines.some((l) => l.rate.gt(0))) {
      return { entries: [] as EntryInput[], taxLines: pending, total: ZERO, perLine: lines.map(() => ZERO) };
    }
    const inter = isInterState(settings.gst.stateCode, party.stateCode);
    const prefix = direction === 'OUTPUT' ? 'OUTPUT_' : 'INPUT_';
    const ledgerFor = new Map<TaxKind, string>();
    for (const k of inter ? (['IGST'] as TaxKind[]) : (['CGST', 'SGST'] as TaxKind[])) {
      ledgerFor.set(k, (await this.posting.ledgerByKey(tx, companyId, prefix + k)).id);
    }
    for (const l of lines) {
      const t = splitGst(l.taxable, l.rate, inter);
      perLine.push(t.total);
      const parts: [TaxKind, Dec][] = inter ? [['IGST', t.igst]] : [['CGST', t.cgst], ['SGST', t.sgst]];
      for (const [kind, amount] of parts) {
        if (amount.gt(0)) {
          pending.push({ ledgerId: ledgerFor.get(kind)!, kind, direction, rate: inter ? l.rate : l.rate.dividedBy(2), taxable: l.taxable, amount, sign, hsnCode: l.hsnCode });
        }
      }
    }
    // OUTPUT tax is a credit on a sale, INPUT tax a debit on a purchase; returns flip it.
    const creditSide = (direction === 'OUTPUT') === (sign === 1);
    const entries: EntryInput[] = pending.map((p) => (creditSide ? { ledgerId: p.ledgerId, credit: p.amount } : { ledgerId: p.ledgerId, debit: p.amount }));
    return { entries, taxLines: pending, total: sum(perLine), perLine };
  }

  async save(tx: Tx, companyId: string, voucherId: string, lines: PendingTaxLine[]) {
    if (!lines.length) return;
    await tx.voucherTaxLine.createMany({
      data: lines.map((l) => ({ companyId, voucherId, ledgerId: l.ledgerId, kind: l.kind, direction: l.direction, rate: l.rate, taxable: l.taxable, amount: l.amount, sign: l.sign, hsnCode: l.hsnCode ?? null })),
    });
  }
}
