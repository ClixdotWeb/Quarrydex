# 05 · API Integration Design

Base `/api/erp`, JWT Bearer, company from the session [EXISTS]. Response envelope `{ success, data }` [EXISTS].

## 1. Compatibility rules

1. **No existing endpoint is removed or renamed.** Existing request bodies stay valid; new fields are optional with today's behaviour as default.
2. All posting endpoints accept header `Idempotency-Key` (UUID from the client per form open). Same key + same body → the first result (HTTP 200). Same key + different body → 409.
3. Posting endpoints may return `warnings: string[]` (negative cash, duplicate bill no.) and accept `confirmWarnings: true` to proceed when the company policy is WARN.
4. Errors: business rule → 400 with a human message [EXISTS]; locked period → 423; conflict → 409.

## 2. Existing endpoints — extensions

| Endpoint | Added (optional) fields |
|---|---|
| `POST purchases` | `billDate`, `dueDate`, per-line `taxRateId`, `costCentreId`; response adds `billRefId` |
| `POST sales-invoices` | per-line `taxRateId`, `vehicleId` (cost centre), `dueDate`, `placeOfSupply` |
| `POST vouchers` (payment/receipt/journal/contra) | per-line `allocations: [{billRefId|newRefNo|onAccount, amount}]`, `costCentreId`, `instrument {type,no,date}` |
| `POST vouchers/:id/cancel` | (unchanged body) — now also releases allocations; 423 when locked |
| `POST/PATCH ledgers` | `groupId`, `billWise`, `creditDays`, `creditLimit`, `gstin`, `stateCode`, `pan`, `address`, `phone`, `bankAccountNo`, `ifsc` |
| `PATCH items/:id` | `hsnSac`, `taxRateId` |
| `GET reports/*` | `fyId` (defaults to current FY), `costCentreId` |

## 3. New endpoints

| Area | Endpoints | Permission |
|---|---|---|
| Financial year | `GET/POST fy`, `PATCH fy/:id/lock {lockedUntil}`, `POST fy/:id/close/preview`, `POST fy/:id/close` | fy.manage |
| Ledger groups | `GET/POST/PATCH ledger-groups` | masters.write |
| Bill-wise | `GET bills?ledgerId&status`, `GET bills/:id` (with allocations), `POST bills/opening` | vouchers.read / masters.write |
| Credit / debit notes | `POST credit-notes`, `POST debit-notes`, `GET credit-notes/:id`, `GET debit-notes/:id` | vouchers.write |
| Stock | `POST stock-adjustments`, `POST stock-transfers` [CONFIRM] | production.write + new `stock.adjust` |
| Tax | `GET/POST/PATCH tax-rates`, `PATCH company/tax-settings` | gst.manage |
| Banking | `GET bank-reco?ledgerId&from&to`, `PATCH bank-reco {entryId, bankDate}[]` | bank.reconcile |
| Cost centres | `GET/POST/PATCH cost-centres` | masters.write |
| Audit | `GET audit-logs?entity&from&to` | reports.financial |
| Reports | `GET reports/outstanding?side`, `GET reports/ageing?side&asOf&buckets`, `GET reports/cash-flow`, `GET reports/journal-register`, `GET reports/gst/{gstr1,gstr3b,itc}`, `GET reports/cost-centre-pl` | reports.financial |

## 4. Service contract inside the backend

Every posting endpoint → document service → `PostingService.post(request: PostingRequest)` (defined in 06). Controllers stay thin; services never write accounting tables directly.

## 5. Frontend integration

- `lib/erp/api.ts`: add `Idempotency-Key` automatically for `POST` on posting paths (key created when the form mounts, reset after save).
- Warning dialog component: shows `warnings`, re-submits with `confirmWarnings: true`.
- `useData` caches nothing new; reports pass `fyId` from a global FY selector in the header.
