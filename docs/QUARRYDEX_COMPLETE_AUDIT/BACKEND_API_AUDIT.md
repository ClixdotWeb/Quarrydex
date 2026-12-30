# Backend and API Audit

**Scope:** `ErpController` (73 routes), DTOs, `ErpAuthGuard`, the interceptors, 11 services and `PostingService`.

**Evidence:** the existing e2e suites (127 + 107 checks), audit probe sections F, API and H, and code review.

## 1. Executed checks per category

| Category | Tests (probe IDs) | Result |
|---|---|---|
| Valid requests | Every create flow in scenarios A–H, notes, GST, bank, production, FY | Pass |
| Invalid / missing fields, wrong types | V1–V7, V14, B16–B23, P8–P12 | 400 with clear messages |
| Unauthorized | F38–F42 (no, garbage, expired, wrong-typ, wrong-secret token) | 401 |
| Insufficient permission | F23–F31 | 403 naming the missing permission |
| Wrong company context | F1–F20 | 404/400. **No cross-company read or write succeeded** |
| Nonexistent ids | V11, V19, F-series | 400/404 (V19 malformed id → 404) |
| Duplicates | V21 (ledger name) → 409; H1–H3 (idempotency) | Pass |
| Boundary values | V12 (3-decimal rounding), V13 (overflow), V15/V16 (take), B24 (0.001 qty) | **V13 → 500 (QD-008)**, **V15 accepted (QD-023)** |
| Unexpected DB failure | Not simulated | — |
| Response matches frontend | UI suite and crawl: no JS errors | Pass |

## 2. Code-review findings

| Area | Observation | Finding |
|---|---|---|
| Validation | Global `ValidationPipe({whitelist, transform})`. Extra fields are stripped (V20 confirmed: `companyId` and `systemKey` in the body were ignored) | ✔ |
| Number DTOs | `NUM` regex has no digit limit | QD-008 |
| Enum query params | `ReportsService.divisionId` passes raw strings to a Prisma enum | QD-009 |
| HTTP codes | Business errors → 400, lock → 423, warnings and duplicates → 409, missing → 404. Exception: cancelling a missing voucher → 400 | QD-024 |
| Response format | Always `{success, data, timestamp}` or `{success:false, statusCode, message, errors, path, timestamp}`. 500 bodies are generic and leak no stack (V17b) | ✔ |
| Transactions | Every write that touches money or stock runs in `PostingService.run` (one `$transaction`, retried once on deadlock). Master writes that touch bills (`createLedger`/`updateLedger`) are also transactional | ✔ |
| Race conditions | Item rows and bill rows are locked `FOR UPDATE`; numbering is upserted inside the transaction. Races in H5, H6, H8 and E9 all behaved correctly | ✔ |
| Pagination limits | Lists are capped (100/300/500/1000) but cannot page | QD-003, QD-004 |
| Data exposure | Users list has no hashes (F53). Operators can read ledger balances (F35) | QD-011 |
| Unhandled promises | None found; all service calls are awaited inside Nest handlers | ✔ |
| Swagger | Public; DTOs carry no `@ApiProperty`, so request bodies are not documented | QD-025 |
| Rate limiting | None | QD-012 |

## 3. Endpoint coverage
- Nearly every route was called by at least one of the executed suites (existing e2e, UI suite, audit probe or route crawl). No exact per-route count was kept.
- The probe itself did **not** call these routes; their coverage comes only from the existing suites:
  - `PATCH /production/config` (existing UI and API suites)
  - `POST /ledger-groups` (existing accounting e2e, section A)
  - `GET /notes/:id`
  - `POST /auth/change-password`

  All four follow the same pattern as their tested neighbours.
