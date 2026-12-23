# Module Dependency Map

## 1. Backend modules [FACT]

```
AppModule
 ├─ ConfigModule
 ├─ PrismaModule (PrismaService)
 └─ ErpModule
     ├─ ErpController  ── guarded by ErpAuthGuard + ErpErrorInterceptor
     ├─ ErpAuthService      (login, users, company switch)
     ├─ MastersService      (divisions, ledgers, items, opening stock)
     ├─ MembersService      (employees, vehicles, machineries + their ledgers)
     ├─ VouchersService     (vouchers, purchase, sales invoice, cancel, registers via Reports)
     ├─ ProductionService   (config, washing/plant/blasting preview + post, batches)
     ├─ ReportsService      (dashboard, TB, BS, P&L, expenses, division P&L, yield, stock, ledger, balances, registers)
     └─ PostingService      ← used by Masters, Vouchers, Production
           ├─ StockBook (weighted average, row locks)
           ├─ postVoucher (validate → number → voucher + entries)
           └─ cancelVoucher
         engine/ (pure functions, unit-tested): decimal, costing, posting
```

## 2. Flow of a business event

```
Purchase (F9) ──► PostingService.postVoucher ──► vouchers + voucher_entries
              └─► StockBook.move(in) ───────────► items (stock, value, avg) + item_movements

Production ──► computeProcessingBatch / computeBlastingBatch (engine)
           ├─► StockBook.move(out inputs, in outputs)
           ├─► production_batches (+inputs, outputs, costs)
           └─► PRODUCTION voucher (stock ledgers, direct-expense ledgers credited)

Sales invoice (F8) ──► computeSalesLine ──► sales_invoices (+items)
                   ├─► StockBook.move(out) at average ──► COGS
                   └─► SALES voucher (customer, Sales, Transport Income, COGS, stock)

Payment/Receipt/Journal/Contra ──► voucher + entries only

Reports ◄── voucher_entries (POSTED) + ledgers.openingBalance + items + item_movements + production_batches
```

## 3. Database tables

**Used by the ERP (16)** [FACT]: `companies`, `users`, `number_sequences`, `divisions`, `ledgers`, `items`, `item_movements`, `production_batches`, `production_batch_inputs`, `production_batch_outputs`, `production_batch_costs`, `vouchers`, `voucher_entries`, `sales_invoices`, `sales_invoice_items`, `erp_members`.

**Legacy, no code references (34)** [FACT, grep of `src/` and `prisma/*.ts`]: Branch, Role, Permission, UserRole, Customer, Supplier, Driver, Employee, Vehicle, MaterialCategory, Unit, Material, StockLocation, WeighbridgeTicket, Dispatch, Sale, SaleItem, SalePayment, Purchase, PurchaseItem, PurchasePayment, StockMovement, StockTransfer, ProductionEntry, ProductionOutput, BankAccount, CustomerLedger, SupplierLedger, Payment, ExpenseCategory, Expense, AuditLog, Reminder, Setting.
These are empty schema left from the pre-ERP demo. They add confusion (e.g. two "Employee" concepts) but cause no runtime effect. [CONFIRM] before dropping — Weighbridge/Dispatch may be wanted later.

## 4. Key relationships

| From | To | Rule |
|---|---|---|
| Item | Ledger (STOCK) | Every item belongs to one stock ledger; ledger value = Σ item values |
| VoucherEntry | Ledger, Division, Voucher | Denormalised `companyId` and `date` for fast reports |
| ProductionBatch | Voucher (1:1) | Batch cancel = voucher cancel |
| SalesInvoice | Voucher (1:1), Ledger (customer) | |
| ItemMovement | Voucher (optional), Item | Opening stock has no voucher |
| ErpMember | Ledger (1:1) | Created together, renamed together |
| Ledger.defaultDivision | Division code | Fills the division of lines on that ledger |
| Company.productionDefaults (JSON) | Item codes | e.g. `inputItemCode: QUARRY_DUST` — renaming a code needs a JSON update (done by migration 20261222120000) |

## 5. Frontend structure

```
app/erp/*            Tally-style screens (vouchers, production, reports, masters, users, settings)
app/members|office|particulars|sale|purchase|reports/*   Classic (original-design) screens on real data
components/layout    AppShell (login gate), Sidebar (menu + perms), Header, InsideNav, CommandPalette
components/erp       ui kit, Picker (searchable + inline create), LineItems, masters dialogs,
                     ReportBar (period, print), Drill (drill-down), classic.tsx (original look),
                     MembersScreen, ItemDialogs, ErpShell (global hotkeys)
lib/erp              api client, session (me, company switch, can()), hotkeys, format, useData
components/ui        Older generic UI kit (Badge, Button, Card, Input, Modal, Select, Toast) — partly legacy
```

## 6. Cross-module coupling to watch

- **System ledger keys** (`CASH`, `BANK`, `SALES`, `TRANSPORT_INCOME`, `COGS`, `SALARIES`, `DRILLING_COST`, …) are looked up by key; they cannot be deactivated. Renaming is safe; deleting is not supported.
- **Item codes** are referenced from production defaults JSON.
- **Vehicle trips** depend on free-text `vehicleNo` on invoices matching the registration (no foreign key) — typos break the count.
