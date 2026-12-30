# Business Workflows

Every workflow follows the same backbone:

**User action → page → `lib/erp/api.ts` → `/api/erp/...` → `ValidationPipe` (DTO) → `ErpAuthGuard` (permission) → `ErpController` → service → `PostingService.run` (one DB transaction) → response `{success, data}` → page updates.**

Below, only what is specific to each flow is listed. "Tx" means it all runs inside one transaction: if any step fails, nothing is saved.

## W1. Login and company switch
- **Start:** `/erp/login`. **Role:** anyone.
- **Sequence:**
  1. `POST /auth/login`.
  2. `ErpAuthService.login` finds the user by username or email (case-insensitive) and checks the bcrypt hash (or a dummy hash).
  3. It refuses inactive users and non-ERP roles, then signs a JWT `{sub, typ:'erp', companyId}`.
  4. The frontend stores the token in `localStorage` and sets `me`.
- **Company switch** (super admin, from the Header): `POST /auth/switch-company` returns a new token. `companyVersion` goes up, so every page refetches.
- **Fails when:** the password is wrong (401, same message for an unknown user), or the user is inactive.

## W2. Masters: ledger, item, opening balances
- **Ledger create** (`/erp/masters/ledgers`, Alt+C, or inline from a voucher):
  - Rules: nature must fit its group; the sub-group's primary must match; the opening balance is a positive amount plus a Dr/Cr side.
  - DB: `ledgers` + an OPENING `bill_refs` row (bill-wise parties) + audit.
- **Ledger edit:**
  - Refused: opening balance on a stock ledger; deactivating a system ledger; changing an opening balance while the books are locked.
  - Shrinking an opening balance below what is already settled is refused by `syncOpening`.
- **Item opening stock** (`POST /items/:id/opening`):
  - Allowed only if the item has no movements yet.
  - Writes an OPENING movement and adds qty × rate to the stock ledger's opening balance, so the TB stays balanced.

## W3. Purchase (F9)
- **Start:** `/erp/purchase`. **Perm:** `vouchers.write`. **Pre:** a supplier, cash or bank ledger; an active item; for buying by the Load, the item needs `altUnit` / `altFactor`.
- **Calculation:**
  - value = entered qty × rate.
  - If bought in the alt unit, stock qty = entered qty × factor (for example, 6 Loads × 100 = 600 CFT, while the value stays 6 × rate).
  - GST INPUT is added only when GST is on.
- **Posting:** Dr item stock ledger(s) [+ Dr Input CGST/SGST or IGST] / Cr party (grand total).
- **DB (Tx):** voucher + entries; `items` qty/value/avg; `item_movements` PURCHASE; `voucher_tax_lines`; `bill_refs` CR (bill-wise supplier, due = date + creditDays).
- **Warning (if on):** the same supplier bill number was already posted for that supplier.

## W4. Production
### W4a. Washing (Kohinoor) / plant processing (Bita)
- **Start:** `/erp/production` (Alt+F7). **Perm:** `production.write`.
- **Preview:** `POST /production/processing/preview` after each change. It computes everything in a transaction and saves nothing.
- **Formula** (`computeProcessingBatch`):
  - wastage = input × w%
  - output = input − wastage
  - output_i = output × split_i%
  - total cost = input stock value (weighted average) + direct costs
  - Values are allocated by qty, and wastage cost is absorbed into the output.
  - Example (engine test): 800 CFT dust, 25 % wastage → 600 → 420 M-Sand / 180 Clay Sand.
- **Posting:**
  - Dr each output's stock ledger / Cr input stock ledger.
  - Direct costs: Cr each direct-expense ledger (ABSORB, the default) or Cr Production Expenses Payable (ACCRUE).
- **DB (Tx):** voucher; `production_batches` + inputs, outputs, costs; movements PRODUCTION_OUT (input) and PRODUCTION_IN (outputs).
- **Rules:**
  - Input must be RAW_MATERIAL and outputs FINISHED_GOOD.
  - Input ≠ output; no duplicate outputs; enough stock; cost > 0.
  - Wastage % and the split come from the DTO or the company defaults (`companies.productionDefaults`), never hard-coded.
- **Optional warning:** "absorbs more than is booked" on a direct-cost ledger.

### W4b. Blasting (Bita)
- **Formula:**
  - estimate = holes × yield% / 100 (default 90.9 % from the seed)
  - final = actual loads, if entered, otherwise the estimate
  - cost = consumables (gel, detonator, wire at weighted average) + drilling + labour
- **Posting:** Dr Raw Stone stock / Cr consumable stock / Cr Drilling Charges and Blasting Labour (or Production Payable under ACCRUE).
- **Hints:** per-hole quantities from the defaults (2 gel, 1 detonator, 5.5 m wire per hole) pre-fill the consumables.

## W5. Sales invoice (F8)
- **Start:** `/erp/sales`. **Pre:** a FINISHED_GOOD item with stock.
- **Calculation:**
  - billed rate = base + transport.
  - line total = qty × billed rate.
  - transport part = qty × transport rate (only if "split transport" is on).
  - COGS = weighted-average value, priced before posting.
  - GST is on the billed line total (marked [CONFIRM] in the code).
- **Posting:**
  - Dr customer or cash (grand total).
  - Cr Sales (line total − transport, SALES division).
  - Cr Transport Income (VEHICLE division, tagged with the vehicle's cost centre when the vehicle number matches a vehicle's registration).
  - Cr Output GST.
  - Dr COGS / Cr stock.
- **DB (Tx):** voucher, movements SALE, `sales_invoices` (INV-) and items with `costValue`, tax lines, `bill_refs` DR.
- **Invariant:** if the value actually moved ≠ the value priced, the code throws (protects COGS accuracy).
- **Response:** the page goes to `/erp/sales/:id?new=1` for printing. The customer copy shows one rate; `?internal=true` shows base/transport and cost.

## W6. Receipt / payment / journal / contra with bill-wise settlement (F4–F7)
- **Start:** `/erp/voucher/:type`.
- **Type rules:** Contra uses only cash/bank; a Payment credits cash/bank; a Receipt debits cash/bank.
- **Bill allocation** (`BillAllocator` → `allocations[]`), checked in `BillsService.allocate`:
  1. The bill rows are locked (`FOR UPDATE`).
  2. The bill belongs to that ledger; the bill's voucher is not cancelled.
  3. The voucher must move the party on the settling side (credit for a DR bill, debit for a CR bill).
  4. No bill is settled above its open amount (`checkAllocation`).
  5. The total allocated per ledger and side cannot exceed the voucher's amount on that party.
- **Unallocated money** stays "On Account" (balance − open bills).
- **Concurrency:** two receipts racing for the last ₹15,000 — only one wins. The accounting e2e (section C) tests this.
- **Warning (if on):** a cash or bank ledger would go negative. This compares against today's balance, not the balance on the voucher date.

## W7. Credit note (sales return, Ctrl+F8)
- **With goods:**
  - Each line's cost rate is the original invoice's `costValue / qty` (when "From invoice" is chosen), otherwise today's average cost.
  - Posting: Dr Sales (taxable) [+ Dr Output GST] / Cr customer; Dr stock / Cr COGS at that cost.
  - Movement: SALES_RETURN.
- **Amount only:** Dr Sales [+ GST] / Cr customer.
- **Settle a bill:** `againstBillRefId` allocates the whole note total to that bill.
- **DB:** voucher, movements, tax lines (sign −1), allocation, `return_notes` + items.
- **Edge case (bug):** the check "qty ≤ billed qty" does not subtract earlier returns on the same invoice, so the same goods can be returned twice. See the audit doc.

## W8. Debit note (purchase return, Ctrl+F9)
- **With goods:**
  - Stock goes out at today's average cost.
  - The agreed value minus the stock value goes to Purchase Rate Difference.
  - Posting: Dr supplier (grand) / Cr stock / Cr Input GST / Cr or Dr Purchase Rate Difference.
- **Amount only:** Dr supplier / Cr Purchase Rate Difference [/ Cr Input GST].
- There is no check against the original purchase.

## W9. Stock adjustment (physical count, Alt+F8)
- For each item, diff = counted − today's book stock.
  - **Shortage:** goes out at the average cost; Dr Stock Shortage / Excess, Cr stock.
  - **Excess:** comes in at the average cost (or the given rate if the item has no cost); Dr stock, Cr Stock Shortage / Excess.
- Movements: ADJUSTMENT_IN/OUT.
- The comparison is with **today's** stock even if the voucher is backdated.

## W10. Cancel a voucher (Day Book → voucher → Cancel)
- **Perm:** `vouchers.write`. **A reason is required.**
- **Refused when:**
  - It is already cancelled, or it is a YEAR_CLOSE voucher (reopen the year instead).
  - The date is locked or the year is closed (423).
  - A bill this voucher raised is settled by another posted voucher (cancel that one first).
  - Any item has a later movement, from a later posted voucher or an opening (cancel newest first).
- **Effect (Tx):**
  - For each item: qty and value are reversed from this voucher's movements; avg = value / qty. Refused if this would go negative.
  - The voucher becomes CANCELLED (cancelledAt, cancelledById, cancelReason), plus an audit row.
  - Movements and entries stay in the DB and are filtered out of every report.
  - Bills it raised drop out; allocations it made stop counting, so the bills re-open.

## W11. Members: employee, vehicle, machine
- **Create:** ledger → member → cost centre (vehicle or machine) → audit, all in one transaction.
- **Pay or spend:** the "Pay"/"Spend" link opens `/erp/voucher/payment?dr=<member ledger>&division=…&narration=…`.
  - The member's ledger lines are auto-tagged with its cost centre in `postVoucher`.
  - Vehicle trips = sales invoices whose vehicle number matches the registration (spaces and dashes ignored).

## W12. GST (switch, off by default)
- **Turn on:** Accounts Setup → Policies. Needs the company's 2-digit state code; the GSTIN is optional (15 characters).
- **Rate per line:** the explicit rate, else the item's `gstRate`. While GST is off, any rate > 0 sent is refused.
- **Split:**
  - Inter-state only when both state codes are known and differ; an unknown party state counts as local.
  - Intra-state: CGST and SGST each at half the rate, rounded per half.
- **Ledgers:** OUTPUT_* (credit on a sale) and INPUT_* (debit on a purchase); returns flip the side.
- **Report:** `/reports/gst` gives output/input by kind and rate, net payable, B2B (customers with a GSTIN), B2C totals, and an HSN list.

## W13. Financial year, year close, period lock
- **Create a year:** no overlap, at most 18 months; stamps `financialYearId` on the vouchers already in range.
  - **From then on:** every posting must fall inside some year.
- **Close a year:**
  1. Earlier open years must be closed first.
  2. The cumulative balance of every INCOME and expense ledger up to the end date is computed.
  3. The code writes one YEAR_CLOSE voucher that zeroes those ledgers, with the net going to Reserves & Surplus. It passes `systemPosting`, so the lock is not checked for this voucher.
  4. Status becomes CLOSED and the year's dates are refused (423).
  5. P&L and Division P&L leave YEAR_CLOSE out and start the day after the last closed year.
- **Reopen:** latest closed year first; a reason is required; the YEAR_CLOSE voucher is cancelled.
- **Lock** (`lockedUpTo`): refuses posting, cancelling and opening-balance changes on or before that date. Unlocking needs `accounts.admin` and is audited.

## W14. Bank reconciliation (Alt+K)
- Choose a bank ledger and a period. The lines show deposits and withdrawals with their cheque/UTR number.
- Enter the bank date. It cannot be before the voucher date and is only allowed on POSTED bank lines; each change is audited.
- **Result:** bank balance = book balance − deposits not cleared + payments not cleared, all as on `to`.

## W15. Reports (read only)
Every report reads posted vouchers live. The important rules:
- **TB:** the difference can only come from unmatched opening balances.
- **BS:** stock is listed item by item from the stock summary.
- **P&L:** direct expenses are shown as incurred − absorbed into stock; the absorbed cost reaches P&L later through COGS.
- **Stock summary:** inward = every qtyIn; consumed = PRODUCTION_OUT; outward = every other qtyOut.
- **Cash flow:** each cash/bank voucher is classified by its counter-ledgers and split in proportion (`allocate`); it reconciles opening + in − out = closing.
- **Books health:**
  - TB balanced
  - stock ledgers = item values
  - GST ledgers = document tax
  - bills check (see the audit doc: it always passes)
  - every voucher inside a year

## W16. Hidden / automatic workflows
- **On every backend start:** `AccountingService.ensure()` (group tree, system ledgers, grouping, cost centres, a one-time bill backfill).
- **On every container start:** `prisma migrate deploy` + the super-admin-only seed.
- **On every posting:**
  - Automatic division tag from the ledger's `defaultDivision`.
  - Automatic cost-centre tag for a member's ledger.
  - An audit row.
  - Number generation.
- **On every request:** the guard reloads the user, so deactivating a user locks them out at once.

Next: [AUTHENTICATION_AND_PERMISSIONS.md](AUTHENTICATION_AND_PERMISSIONS.md).
