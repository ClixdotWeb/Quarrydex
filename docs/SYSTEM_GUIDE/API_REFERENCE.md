# API Reference

Base URL is `/api/erp`. All 73 routes live in `backend/src/erp/erp.controller.ts`.

**Common rules for every route:**

- **Authentication:** `Authorization: Bearer <JWT>` on every route except the three marked *public*.
- **Authorization:** the "Perm" column. The role → permission table is in [AUTHENTICATION_AND_PERMISSIONS.md](AUTHENTICATION_AND_PERMISSIONS.md).
- **Response:** success is `{ success: true, data, timestamp }`. Error is `{ success: false, statusCode, message, errors, path, timestamp }`.
- **Errors every route can return:**

  | Code | When |
  |---|---|
  | 400 | DTO validation, or a business rule (`EngineError`) |
  | 401 | No token, or a bad or expired token, or the user is inactive |
  | 403 | Missing permission |
  | 404 | Not found (P2025 or `NotFoundException`) |
  | 409 | Duplicate (P2002), warnings to confirm, or Idempotency-Key reuse |
  | 423 | Period locked, or financial year closed |
  | 500 | Unexpected |

- **Idempotency:** `Idem` = the route accepts an `Idempotency-Key` header (max 100 characters). The same key with the same body returns the first result; the same key with a different body returns 409.
- **Dates and numbers:** dates are `YYYY-MM-DD`. Numbers may be sent as strings or numbers. Money is returned as a decimal string.

## Auth and users

| Method | Path | Perm | Request | Service → DB | Response | Specific errors |
|---|---|---|---|---|---|---|
| POST | `/auth/login` | *public* | `{username, password}` (username or email) | `ErpAuthService.login` → `users` read, `lastLoginAt` update | `{accessToken, user, permissions, activeCompany, companies}` | 401 "Invalid username or password." |
| GET | `/auth/dev-users` | *public* | — | `devUsers` → `users` | `[{username, fullName, role, company}]` | 404 unless `ERP_DEV_LOGIN=1` and not production |
| POST | `/auth/dev-login` | *public* | `{username}` | `devLogin` | same as login | 404 when off; 401 unknown user |
| GET | `/auth/me` | login | — | `me` → `users`, `companies` | `{user, permissions, activeCompany, companies}` | — |
| POST | `/auth/switch-company` | login (super admin checked in the service) | `{companyId}` | `switchCompany` | new session | 403 not super admin; 404 company |
| POST | `/auth/change-password` | login | `{currentPassword, newPassword ≥8}` | `changePassword` → `users.passwordHash` | `{changed:true}` | 401 wrong current password; 400 same password |
| GET | `/users` | `users.manage` | — | `listUsers` → `users` of the active company | list without hashes | — |
| POST | `/users` | `users.manage` | `{username ≤60, fullName, email, password ≥8, role: COMPANY_ADMIN\|ACCOUNTANT\|OPERATOR, permissions?[], companyId? (super admin)}` | `createUser` → `users` + `audit_logs` | `{id, username, role, companyId}` | 409 duplicate username/email |
| PATCH | `/users/:id` | `users.manage` | `{fullName?, role?, isActive?, password?, permissions?}` | `updateUser` → `users` + audit | `{id, username, role, isActive}` | 403 self-deactivate, own role, or touching a super admin; 404 other company |

## Masters

| Method | Path | Perm | Request | Service → DB | Response |
|---|---|---|---|---|---|
| GET | `/divisions` | `masters.read` | — | `MastersService.divisions` | divisions of the company |
| GET | `/ledgers` | `masters.read` | `?search&group&nature` | `ledgers` | full ledger rows |
| POST | `/ledgers` | `masters.write` | `{name, group, nature?, openingBalance?, openingSide?, groupId?, gstin? (15 chars), stateCode? (2 digits), address?, phone?, creditDays?, billWise?, bankName?, bankAccountNo?, ifsc?}` | `createLedger` → `ledgers`, `bill_refs` (OPENING), audit | ledger. Errors: 400 nature/group mismatch, 409 duplicate name |
| PATCH | `/ledgers/:id` | `masters.write` | the same fields (all optional) + `isActive` | `updateLedger` → `ledgers`, `bill_refs`, audit | ledger. Errors: 400 stock-ledger opening, system ledger deactivation, books locked |
| GET | `/items` | `masters.read` | `?category` | `items` (+ stock ledger) | items |
| POST | `/items` | `masters.write` | `{code ≤30, name, category, unit, stockLedgerId}` | `createItem` | item. Error: 400 if the ledger is not STOCK |
| PATCH | `/items/:id` | `masters.write` | `{name?, saleRate?, altUnit?, altFactor?, hsnCode?, gstRate?, isActive?}` | `updateItem` + audit | item |
| POST | `/items/:id/opening` | `masters.write` | `{qty, rate, date?}` | `itemOpening` → `items`, `item_movements` (OPENING), `ledgers.openingBalance` | item. Errors: 400 if the item already has movements; 423 locked |
| GET | `/members` | `masters.read` | `?kind=EMPLOYEE\|VEHICLE\|MACHINERY&from&to` | `MembersService.list` | `{from, to, rows[]}` |
| POST | `/members` | `masters.write` | `{kind, name, code? (required for a vehicle), type?, phone?, division?, notes?}` | `create` → `ledgers`, `erp_members`, `cost_centres`, audit | member |
| PATCH | `/members/:id` | `masters.write` | `{name?, code?, type?, phone?, division?, notes?, isActive?}` | `update` | member |
| GET | `/ledger-groups` | `masters.read` | — | `AccountingService.groups` | nodes + ledger count |
| POST | `/ledger-groups` | `masters.write` | `{name, parentId}` | `createGroup` + audit | group |
| GET | `/cost-centres` | `masters.read` | — | `costCentres` | list |
| POST | `/cost-centres` | `masters.write` | `{name, kind: VEHICLE\|MACHINE\|SITE\|OTHER}` | `createCostCentre` + audit | centre |
| PATCH | `/cost-centres/:id` | `masters.write` | `{name?, isActive?}` | `updateCostCentre` + audit | centre |

## Vouchers and documents

| Method | Path | Perm | Request | Service → DB | Response | Specific errors |
|---|---|---|---|---|---|---|
| GET | `/vouchers` | `vouchers.read` | `?from&to&type&status&take (≤500, default 100)` | `listVouchers` | vouchers + division, invoice, batch, creator | — |
| GET | `/vouchers/:id` | `vouchers.read` | — | `getVoucher` | voucher + entries | 404 |
| POST | `/vouchers` *(Idem)* | `vouchers.write` | `{voucherType: PAYMENT\|RECEIPT\|JOURNAL\|CONTRA, date?, division?, referenceNo?, narration?, entries:[{ledgerId, debit?, credit?, divisionId?, costCentreId?}] (≥2), allocations?:[{ledgerId, billRefId, amount}], instrumentNo?, instrumentDate?, confirmWarnings?}` | `VouchersService.createVoucher` → `vouchers`, `voucher_entries`, `bill_allocations`, `number_sequences`, audit | voucher | 400 unbalanced, type rule, stock ledger, over-allocation; 409 warnings; 423 |
| POST | `/vouchers/:id/cancel` | `vouchers.write` | `{reason}` | `cancel` → `vouchers.status`, item rollback, audit | voucher | 400 already cancelled, YEAR_CLOSE, bill settled elsewhere, later stock entry; 423 |
| GET | `/purchases` | `vouchers.read` | `?from&to` | `ReportsService.purchaseRegister` | rows with supplier and lines (max 500) | — |
| POST | `/purchases` *(Idem)* | `vouchers.write` | `{date?, division?, partyLedgerId, supplierInvoiceNo?, narration?, lines:[{itemId, qty, rate, inAltUnit?, altFactor?, gstRate?}], confirmWarnings?}` | `createPurchase` → voucher, entries, `items`, `item_movements`, `voucher_tax_lines`, `bill_refs` | voucher | 400 party nature, alt unit not set, GST off but a rate was sent; 409 duplicate-bill warning |
| GET | `/sales-invoices` | `vouchers.read` | `?from&to` | `salesRegister` | rows (max 500) | — |
| POST | `/sales-invoices` *(Idem)* | `vouchers.write` | `{date?, division?, customerLedgerId, vehicleNo?, narration?, splitTransport? (default true), lines:[{itemId, qty, baseRate, transportRate?}], confirmWarnings?}` | `createSalesInvoice` → voucher, entries, items, movements, tax lines, `sales_invoices`, `sales_invoice_items`, `bill_refs` | invoice (customer view) | 400 not a finished good, not enough stock |
| GET | `/sales-invoices/:id` | `vouchers.read` | `?internal=true` | `getInvoice` | invoice; internal adds base/transport/cost | 404 |
| POST | `/credit-notes` *(Idem)* | `vouchers.write` | `{date?, partyLedgerId, againstRef?, againstBillRefId?, againstInvoiceId?, withGoods? (default true), reason, amount?, gstRate?, lines?:[{itemId, qty, rate, gstRate?}]}` | `NotesService.createCreditNote` → voucher, movements (SALES_RETURN), tax lines, allocation, `return_notes` | note | 400 wrong party, item not on the invoice, qty > billed |
| POST | `/debit-notes` *(Idem)* | `vouchers.write` | same shape | `createDebitNote` → movements (PURCHASE_RETURN) | note | 400 not enough stock |
| GET | `/notes` | `vouchers.read` | `?kind=CREDIT\|DEBIT&from&to` | `listNotes` (max 500) | rows + status | — |
| GET | `/notes/:id` | `vouchers.read` | — | `getNote` | note + items + voucher entries | 404 |
| POST | `/stock-adjustments` *(Idem)* | `vouchers.write` | `{date?, reason, division?, lines:[{itemId, countedQty, rate?}]}` | `createStockAdjustment` → movements ADJUSTMENT_IN/OUT | voucher | 400 nothing to adjust, no cost for the excess, item listed twice |
| GET | `/bills/open` | `vouchers.read` | `?ledgerId` (required) | `BillsService.openBills` | `{ledger, billWise, bills:[{id, refNo, date, dueDate, side, amount, settled, outstanding, overdueDays}]}` | 400 missing ledgerId |

## Production

| Method | Path | Perm | Request | Service | Response |
|---|---|---|---|---|---|
| GET | `/production/config` | `production.read` | — | `config` | `{businessType, defaults, items, directLedgers}` |
| PATCH | `/production/config` | `masters.write` | `{defaults:{washing?, plantProcessing?, blasting?}}` | `updateDefaults` → `companies.productionDefaults` | cleaned defaults |
| POST | `/production/processing/preview` | `production.write` | `{batchType: WASHING\|PLANT_PROCESSING, date?, division?, inputItemId, inputQty, wastagePct?, outputs?:[{itemId, splitPct}], directCosts?:[{ledgerId, amount}], notes?}` | `previewProcessing` (no write) | input, wastage, outputs, unit cost |
| POST | `/production/processing` *(Idem)* | `production.write` | same + `confirmWarnings?` | `createProcessing` → voucher, `production_batches` (+ inputs, outputs, costs), movements | batch |
| POST | `/production/blasting/preview` | `production.write` | `{date?, division?, holesDrilled ≥1, consumables:[{itemId, qty}], drillingCost?, blastingLabourCost?, yieldRatioPct?, actualOutputQty?, outputItemId?, drillingLedgerId?, labourLedgerId?, notes?}` | `previewBlasting` | estimate, final, costs, per-hole hints |
| POST | `/production/blasting` *(Idem)* | `production.write` | same + `confirmWarnings?` | `createBlasting` | batch |
| GET | `/production/batches` | `production.read` | `?type&from&to` | `listBatches` (max 300) | batches |
| GET | `/production/batches/:id` | `production.read` | — | `getBatch` | batch detail |

Production errors (400): no wastage or split default; splits ≠ 100; wastage outside 0–100; wrong item category; input item equals an output item; not enough stock; a cost ledger that is not a direct expense; zero cost. 409 for warnings.

## Reports and dashboard

| Method | Path | Perm | Query | Service | Notes |
|---|---|---|---|---|---|
| GET | `/dashboard` | login | `?days=7\|14\|30` | `ReportsService.dashboard` | Includes `sales`/`cash`/`bank`/`receivables` only with `reports.financial`, and `production` only with `production.read` |
| GET | `/reports/trial-balance` | `reports.financial` | `from, to, division, consolidated=true` | `trialBalance` | `consolidated` is super admin only (otherwise 403) |
| GET | `/reports/balance-sheet` | `reports.financial` | `asOf, consolidated` | `balanceSheet` | |
| GET | `/reports/profit-loss` | `reports.financial` | `from, to, division, consolidated` | `profitLoss` | `from` defaults to the day after the last closed year |
| GET | `/reports/expenses` | `reports.financial` | `from, to` | `expenseAnalysis` | default is this month |
| GET | `/reports/division-pl` | `reports.financial` | `from, to, consolidated` | `divisionPL` | |
| GET | `/reports/balances` | `reports.financial` | `from, to, nature (comma list), group` | `balances` | Used by the classic pages |
| GET | `/reports/ledger/:id` | `reports.financial` | `from, to` | `ledgerStatement` | |
| GET | `/reports/yield` | `production.read` | `from, to, type` | `yieldReport` | |
| GET | `/reports/stock-summary` | `production.read` | `from, to` | `stockSummary` | Values stripped without `reports.financial` |
| GET | `/reports/outstanding` | `reports.financial` | `side=DR\|CR, asOf` | `BillsService.outstanding` | |
| GET | `/reports/cash-flow` | `reports.financial` | `from, to` | `AccountingReportsService.cashFlow` | default is this month |
| GET | `/reports/gst` | `reports.financial` | `from, to` | `gstSummary` | |
| GET | `/reports/cost-centres` | `reports.financial` | `from, to` | `costCentrePL` | |
| GET | `/reports/production-cost` | `reports.financial` | `from, to` | `absorbedVsIncurred` | |
| GET | `/reports/books-health` | `reports.financial` | — | `booksHealth` | |
| GET | `/audit` | `audit.read` | `from, to, module, take (≤1000, default 200)` | `AccountingService.auditTrail` | Dates are taken in IST |

## Accounting setup

| Method | Path | Perm | Request | Service → DB | Errors |
|---|---|---|---|---|---|
| GET | `/accounting/settings` | `vouchers.read` | — | `getSettings` | — |
| PATCH | `/accounting/settings` | `accounts.admin` | `{warnings?:{negativeCash?, duplicateSupplierBill?, productionCost?}, productionCostMode?, gst?:{enabled?, stateCode?, gstin?}, lockedUpTo?: date\|null}` | `updateSettings` → `companies.accountingSettings`, `lockedUpTo`, audit | 400 bad state code or GSTIN, or GST on without a state code |
| GET | `/financial-years` | `vouchers.read` | — | `financialYears` | — |
| POST | `/financial-years` | `accounts.admin` | `{name, startDate, endDate}` | `createFinancialYear` → `financial_years`, stamps existing vouchers, audit | 400 overlap, longer than 18 months, end ≤ start |
| POST | `/financial-years/:id/close` | `accounts.admin` | — | `closeFinancialYear` → YEAR_CLOSE voucher, status CLOSED, audit | 400 already closed, or an earlier year is open |
| POST | `/financial-years/:id/reopen` | `accounts.admin` | `{reason}` | `reopenFinancialYear` → cancels the YEAR_CLOSE voucher, status OPEN, audit | 400 not closed, or a later year is closed |
| GET | `/bank-reco` | `vouchers.read` | `?ledgerId (required)&from&to&show=all` | `bankReco` | 400 not a bank ledger |
| PATCH | `/bank-reco` | `vouchers.write` | `{lines:[{entryId, bankDate\|null}]}` | `setBankDates` → `voucher_entries.bankDate`, audit | 400 not a bank entry, cancelled voucher, bank date before the voucher date |

Swagger (`/api/docs`) is generated from the controller. Because the DTOs have no `@ApiProperty` decorators, Swagger shows the routes but not the request bodies. This reference is the reliable source.

Next: [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md).
