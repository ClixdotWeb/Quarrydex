# Database Integrity Audit

## 1. Migrations
- **7 migrations** applied cleanly to fresh databases, three times (`qd_audit`, `qd_audit2`, `qd_audit3`).
- **No drift:** `prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url …/qd_shadow --exit-code` → exit 0.
- The newest migration (`20261224090000_accounting_system`) is additive. `down.sql` exists, but it cannot drop the new enum values; this is documented in the file.

## 2. Executed integrity SQL (on `qd_audit` after the existing suites and UI run, and on `qd_audit3` after the probe and load test)

| Check | qd_audit | qd_audit3 |
|---|---|---|
| Entries whose ledger is in another company | 0 | 0 |
| Entry company/date ≠ its voucher | 0 | 0 |
| Entries tagged with another company's division | 0 | 0 |
| Entries tagged with another company's cost centre | 0 | 0 |
| Allocations whose bill is in another company or ledger | 0 | 0 |
| Vouchers with no entries | 0 | 0 |
| Movements whose item is in another company | 0 | 0 |
| Bills over-allocated by POSTED vouchers | 0 | 0 |
| FY close voucher missing | 0 | 0 |
| Vouchers inside a FY but not stamped | 0 | 0 |
| `avgCost` ≠ `stockValue/currentStock` | 0 | 0 |
| Value without quantity | 0 | 0 |

The per-scenario invariants (ΣDr = ΣCr; stock ledger = items; items = movements; no negatives; ΣTB = 0) also stayed at 0 violations throughout. See the end-to-end results.

## 3. Constraints vs business rules

| Rule | Enforced by DB? | Enforced in code? |
|---|---|---|
| Unique voucher number per company and type | ✔ unique | ✔ |
| Unique idempotency key per company | ✔ unique | ✔ |
| Unique ledger name / system key, item code / name, per company | ✔ | ✔ |
| Foreign keys between core tables | ✔ (14 tables checked; e.g. `voucher_entries` has 5 FKs) | — |
| Debit = credit | ✘ | ✔ `validateEntries` |
| A line is one-sided and > 0 | ✘ (no CHECK) | ✔ |
| Same-company ledger/division/cost centre on an entry | ✘ (no composite FK) | ✔ (F3, F13; 0 violations) → QD-031 |
| Stock never negative | ✘ (no CHECK) | ✔ (`stockOutward`, row locks) |
| Bill never over-allocated | ✘ | ✔ (row lock + check; E9) |
| `financial_years.closeVoucherId`, `vouchers.cancelledById`, `closedById` | ✘ no FK | set only by the service |
| Company deletion | Cascades through 54 relations | No API deletes companies → QD-031 |

**Decimal precision:** money `Decimal(14,2)` (max 999,999,999,999.99), qty `(14,3)`, rate `(14,4)`, GST rate `(5,2)`. The code rounds to the same scales. An overflow is not validated → 500 (QD-008).

**Legacy tables:** 33 unused models create empty tables (QD-034).

**Conclusion:** referential integrity is good and no orphans or cross-company rows exist. The critical accounting rules live in the posting service, not in DB constraints. They held in every test, but a direct SQL edit could break them; Books Health would show most such breaks, except the bills check (QD-006).
