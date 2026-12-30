# 02 · Accounting Module Dependency Map

## 1. Target module graph

```
                       ┌──────────────┐
                       │  Auth/Users  │  (exists)
                       └──────┬───────┘
                              │ company scope, permissions
┌───────────┐   ┌─────────────▼─────────────┐   ┌──────────────┐
│ Fin. Year │──►│      PostingService       │◄──│  Audit Log   │
│  (new)    │   │ (exists, extended guards) │──►│   (new)      │
└───────────┘   └──┬─────┬──────┬──────┬────┘   └──────────────┘
                   │     │      │      │
        ┌──────────┘     │      │      └───────────┐
        ▼                ▼      ▼                  ▼
  ┌──────────┐   ┌──────────┐ ┌────────────┐ ┌────────────┐
  │StockBook │   │ BillWise │ │ Tax (GST)  │ │ CostCentre │
  │ (exists) │   │  (new)   │ │   (new)    │ │   (new)    │
  └────▲─────┘   └────▲─────┘ └─────▲──────┘ └─────▲──────┘
       │              │             │              │
┌──────┴──────────────┴─────────────┴──────────────┴──────────────────┐
│ Document services                                                    │
│  Purchase (exists) · Sales (exists) · Credit/Debit Note (new)        │
│  Receipt/Payment (exists, + allocation) · Contra/Journal (exists)    │
│  Production: blasting / processing (exists, + R1 check)              │
│  Stock adjustment / transfer (new) · Year close (new)                │
└──────────────────────────────────────────────────────────────────────┘
       ▲
┌──────┴───────────────────────────────────────────────────────────────┐
│ Masters: Ledgers + Groups (extend) · Items (+HSN/tax) · Parties      │
│ (+GSTIN, credit days) · Members→cost centres · Banks (+details)      │
└──────────────────────────────────────────────────────────────────────┘
Reports read everything above; they write nothing.
```

## 2. Dependency rules

| Rule | Reason |
|---|---|
| Only `PostingService` writes `vouchers`, `voucher_entries`, `item_movements`, `bill_allocations`, `voucher_tax_lines` | Single source of truth |
| Document services never call each other's write methods; shared logic lives in engine functions | Avoid hidden double posting |
| Engine (`engine/*.ts`) stays pure (no DB) | Unit-testable formulas, unchanged costing |
| Reports never write | Safe to re-run |
| Masters may be edited only through services that write `audit_logs` | Accountability |

## 3. Existing → target mapping

| Existing module | Change |
|---|---|
| `PostingService.postVoucher` | Accepts extended `PostingRequest` (FY, idempotency, bill refs, tax lines, cost centre, audit) — old callers keep working with defaults |
| `PostingService.cancelVoucher` | + FY / lock check, + reverse bill allocations, + audit row |
| `VouchersService` | Sales/purchase get tax + bill ref; payment/receipt get allocations; new CN/DN |
| `ProductionService` | Unchanged formulas; add R1 check / accrual option (08) |
| `MastersService` | + groups, party fields, item HSN/tax, audit |
| `MembersService` | Members link to cost centres (vehicle/machine) |
| `ReportsService` | + FY filter, outstanding, ageing, cash flow, GST, journal register |
| `ErpAuthGuard` | + new permissions |

## 4. Table dependency (new tables marked *)

```
companies ─┬─ financial_years* ── period lock
           ├─ ledger_groups* ── ledgers ── voucher_entries ── vouchers ─┬─ sales_invoices
           │                        │                                  ├─ purchase_invoices*
           │                        │                                  ├─ credit_notes* / debit_notes*
           │                        │                                  ├─ production_batches
           │                        │                                  ├─ stock_adjustments*
           │                        │                                  ├─ bill_refs* ── bill_allocations*
           │                        │                                  └─ voucher_tax_lines*
           ├─ cost_centres* ── voucher_entries.costCentreId*
           ├─ tax_rates* ── items.taxRateId*
           ├─ items ── item_movements ── vouchers
           └─ audit_logs*
```
