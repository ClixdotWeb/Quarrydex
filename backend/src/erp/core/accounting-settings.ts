/**
 * Company accounting policies (companies.accountingSettings JSON). Every switch defaults to today's
 * behaviour; the business decisions still waiting for the client (docs/ACCOUNTING_BUILD) stay OFF
 * until an admin turns them on in Accounts settings.
 */
export interface AccountingSettings {
  warnings: {
    /** Warn when a payment / contra would take a cash or bank ledger below zero. */
    negativeCash: boolean;
    /** Warn when the same supplier bill number is entered twice for one supplier. */
    duplicateSupplierBill: boolean;
    /** Warn when a production batch absorbs more direct cost than has been booked on that expense ledger (R1). */
    productionCost: boolean;
  };
  /**
   * ABSORB (today): batch direct costs are credited to their expense ledgers.
   * ACCRUE: batch direct costs are credited to "Production Expenses Payable"; paying the contractor clears it.
   */
  productionCostMode: 'ABSORB' | 'ACCRUE';
  gst: {
    enabled: boolean;
    /** Company's 2-digit GST state code (32 = Kerala). Needed to choose CGST+SGST vs IGST. */
    stateCode: string | null;
    gstin: string | null;
  };
  /** Internal: bill refs for pre-existing invoices / openings were created once. */
  billRefsBackfilled?: boolean;
}

export const DEFAULT_SETTINGS: AccountingSettings = {
  warnings: { negativeCash: false, duplicateSupplierBill: false, productionCost: false },
  productionCostMode: 'ABSORB',
  gst: { enabled: false, stateCode: null, gstin: null },
};

export function readSettings(raw: unknown): AccountingSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AccountingSettings>;
  return {
    warnings: { ...DEFAULT_SETTINGS.warnings, ...(r.warnings ?? {}) },
    productionCostMode: r.productionCostMode === 'ACCRUE' ? 'ACCRUE' : 'ABSORB',
    gst: { ...DEFAULT_SETTINGS.gst, ...(r.gst ?? {}) },
    billRefsBackfilled: !!r.billRefsBackfilled,
  };
}
