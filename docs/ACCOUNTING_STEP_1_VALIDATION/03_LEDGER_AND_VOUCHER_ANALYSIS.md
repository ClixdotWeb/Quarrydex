# 03 · Ledger and Voucher Analysis

## 1. Ledger model [FACT, `prisma/schema.prisma` model `Ledger`]

| Field | Meaning |
|---|---|
| `group` | ASSET, LIABILITY, EQUITY, INCOME, DIRECT_EXPENSE, INDIRECT_EXPENSE (fixed, 6) |
| `nature` | GENERAL, CASH, BANK, CUSTOMER, SUPPLIER, STOCK — drives validation |
| `systemKey` | Stable key used by the engine (CASH, BANK, SALES, TRANSPORT_INCOME, COGS, FG_STOCK, RM_STOCK, RAW_STONE_STOCK, CONSUMABLES_STOCK, DRILLING_COST, BLASTING_LABOUR, PLANT_LABOUR, PLANT_POWER, WASHING_LABOUR, DIRECT_POWER_WATER, SALARIES, …). Cannot be deactivated |
| `defaultDivision` | Lines on this ledger take this division (e.g. Drilling → QUARRY) |
| `openingBalance` | Signed: + Dr, − Cr. Entered on the ledger, not as a voucher |
| `isActive` | Inactive ledgers disappear from pickers; history stays |
| Unique | (company, name), (company, systemKey) |

Rules enforced when creating [FACT, `MastersService.createLedger`]: CASH/BANK/CUSTOMER → ASSET, SUPPLIER → LIABILITY. Stock ledgers' opening comes only from item opening stock.

Not present: parent group / sub-group, party address, GSTIN, PAN, credit period, credit limit, bank account number / IFSC, cost-centre applicability.

## 2. How Tally-style headings are produced without sub-groups [FACT, `ReportsService.balanceSheet`]

| Balance sheet heading | Derived from |
|---|---|
| Capital Account | group EQUITY |
| Sundry Creditors | nature SUPPLIER |
| Other liabilities (incl. Staff A/c) | group LIABILITY, not SUPPLIER |
| Sundry Debtors | nature CUSTOMER |
| Cash-in-hand / Bank Accounts | nature CASH / BANK |
| Stock-in-hand (item-wise) | nature STOCK + items |
| Profit & Loss A/c | income − expenses since the beginning (cumulative) |

Consequence: "Fixed Assets", "Loans (Liability)", "Duties & Taxes", "Deposits" cannot be shown as separate headings — they fall into generic asset / liability lists.

## 3. Voucher model [FACT]

| Field | Note |
|---|---|
| `voucherType` | PURCHASE, SALES, PAYMENT, RECEIPT, JOURNAL, CONTRA, PRODUCTION |
| `voucherNumber` | Per company + type, `PREFIX-000001`, never resets |
| `date` | DATE, any real date accepted |
| `referenceNo`, `narration` | Free text |
| `totalAmount` | Display amount (invoice total for sales) |
| `status` | POSTED / CANCELLED (+ cancelledAt, cancelledById, cancelReason) |
| `createdById`, `createdAt` | Who and when |
| `divisionId` | Header division; each line also has a division |

Lines (`voucher_entries`): ledger, debit **or** credit (never both, never zero), division, denormalised company and date.

## 4. Validation by voucher type [FACT, `VouchersService.createVoucher`, `PostingService.postVoucher`]

| Type | Who creates | Rule |
|---|---|---|
| PAYMENT | User (F5) | At least one Cr line on cash/bank |
| RECEIPT | User (F6) | At least one Dr line on cash/bank |
| CONTRA | User (F4) | All lines cash/bank |
| JOURNAL | User (F7) | Any non-stock ledgers |
| PURCHASE | Engine (F9) | Party = supplier/cash/bank; stock ledgers allowed |
| SALES | Engine (F8) | Customer = customer/cash/bank; stock + COGS |
| PRODUCTION | Engine (Alt+F7) | Stock + direct-expense ledgers |
| All | Engine | Σ Dr = Σ Cr; ≥ 2 lines; ledgers belong to the company; STOCK ledgers only when the engine allows (`allowStockLedgers`) |

Also validated: every ledger must belong to the company and be active (`PostingService.ledgers`) [FACT].
Not validated: cash/bank going negative, duplicate references, date inside a financial year.

## 5. Party ledgers today

- Customers and suppliers are plain ledgers with nature CUSTOMER / SUPPLIER.
- Balance = opening + Σ Dr − Σ Cr (Parties screen, ledger statement).
- No invoice-level tracking: a receipt cannot say "against INV-000123"; partial payments are visible only as a smaller running balance.

## 6. Auto-created ledgers

| Source | Ledger | Group |
|---|---|---|
| Employee | "<name> – Staff A/c" | LIABILITY |
| Vehicle | "Vehicle Running – <reg>" | INDIRECT_EXPENSE |
| Machine | "Machinery Maintenance – <name>" | INDIRECT_EXPENSE |
| Inline create in pickers | user-chosen | user-chosen |

## 7. Observations

1. Two ways to post similar costs (generic Fuel / Diesel vs per-vehicle ledger) can split the same expense across ledgers.
2. Employee advances and salary payable share one ledger per person (fine; sign shows which).
3. COGS is a DIRECT_EXPENSE with a system key and is excluded from the production direct-cost picker [FACT].
4. Opening balances are not vouchers — they never appear in the Day Book; a later edit of an opening balance changes history silently (no audit) [FACT].
