# Complete Architecture

## 1. Runtime picture

```mermaid
flowchart LR
  U[Browser] -->|pages| FE[Next.js frontend :3000]
  U -->|"fetch /api/erp/... with Bearer token"| FE
  FE -->|"rewrite /api/* → BACKEND_INTERNAL_URL"| BE[NestJS backend :4000]
  BE -->|Prisma client| DB[(PostgreSQL)]
  subgraph Coolify / Docker Compose
    FE
    BE
    DB
  end
```

- **Locally:** `NEXT_PUBLIC_API_URL` usually points the browser straight at `http://localhost:4000/api`. CORS in `main.ts` allows any `localhost` port.
- **On the server:** the browser only talks to the frontend's own domain. `frontend/next.config.ts` rewrites `/api/:path*` to `http://backend:4000/api/:path*`. The backend has no public domain (`docker-compose.yml`).

## 2. Backend layers

```mermaid
flowchart TB
  R[HTTP request] --> G[ValidationPipe whitelist+transform]
  G --> A[ErpAuthGuard: JWT → reload user → permission check]
  A --> C[ErpController method]
  C --> S[Domain service]
  S --> P[PostingService / StockBook]
  P --> E[Pure engine: decimal, posting, costing, accounting]
  P --> DB[(Prisma transaction)]
  C --> I1[ErpErrorInterceptor: EngineError→400, PeriodLocked→423, Warnings→409, P2002→409, P2025→404]
  I1 --> I2[TransformInterceptor: wraps result as success, data, timestamp]
  I2 --> F[AllExceptionsFilter: error JSON]
```

| Layer | File(s) | Responsibility |
|---|---|---|
| Bootstrap | `backend/src/main.ts` | Prefix `/api`, CORS, global `ValidationPipe`, `TransformInterceptor`, `AllExceptionsFilter`, Swagger at `/api/docs` |
| Module wiring | `app.module.ts`, `erp/erp.module.ts` | `ConfigModule`, `PrismaModule`, `JwtModule` (secret `ERP_JWT_SECRET` or `JWT_SECRET`), all providers |
| Controller | `erp/erp.controller.ts` | All 73 routes under `/api/erp`. A thin layer: it picks the service and passes the user |
| Auth | `erp/common/erp-auth.ts` | Roles, permissions, guard, the `@CurrentErpUser` decorator |
| DTOs | `erp/dto.ts` | Request shapes and validation rules |
| Services | `erp/services/*.ts` | Business rules per area |
| Posting core | `erp/core/posting.service.ts` | Transactions, numbering, period guard, audit, idempotency, cancel, `postVoucher`, `StockBook` |
| Pure engine | `erp/engine/*.ts` | Maths with no database: decimals, double-entry validation, costing formulas, GST split, ageing, year-close lines |
| Data | `prisma/schema.prisma`, `src/prisma/prisma.service.ts` | Tables and the Prisma client |

**Service dependencies:**

```mermaid
flowchart LR
  Controller --> ErpAuthService & MastersService & VouchersService & ProductionService & ReportsService & MembersService & AccountingService & AccountingReportsService & BillsService & NotesService
  MastersService --> PostingService & BillsService
  VouchersService --> PostingService & BillsService & TaxService
  NotesService --> PostingService & BillsService & TaxService & VouchersService
  ProductionService --> PostingService
  MembersService --> AccountingService
  AccountingService --> PostingService & BillsService
  AccountingReportsService --> ReportsService & BillsService
  BillsService --> PostingService
  TaxService --> PostingService
  PostingService --> PrismaService
```

## 3. Frontend layers

```mermaid
flowchart TB
  L["app/layout.tsx: ThemeProvider → ErpSessionProvider → ToastProvider → AppShell"]
  L --> AS["AppShell: login gate, Sidebar, Header, InsideNav, CommandPalette (Ctrl+K), Alt+1..9"]
  AS --> CL["Classic pages: /members, /sale, /purchase, /particulars, /reports"]
  AS --> EL["app/erp/layout.tsx → ErpShell: login gate, Tally hotkeys F4..F9 / Alt+…, ? help"]
  EL --> EP["/erp/* pages"]
  EP & CL --> H["hooks: useErp (session), useData (GET), erp.save (POST with Idempotency-Key)"]
  H --> API["lib/erp/api.ts → fetch NEXT_PUBLIC_API_URL/erp/..."]
```

- **Session:** `lib/erp/session.tsx` keeps `me`, which holds the user, permissions, active company and companies. It calls `/auth/me` on load.
- **Data fetching:** `lib/erp/useData.ts` is a small hook built on `fetch`. It refetches when the query or the active company changes (`companyVersion`). React Query is installed but never used.
- **Two page families:**
  - **Classic** (`/members/*`, `/sale/bill`, `/purchase/bill`, `/particulars/products`, `/reports/*`): the owner's original design, now showing real data.
  - **ERP** (`/erp/*`): the keyboard-first Tally-style screens.

  Both are inside `AppShell`, but only `/erp/*` gets `ErpShell` and its F-key shortcuts.

## 4. One request end to end (example: save a Receipt)

```mermaid
sequenceDiagram
  participant UI as voucher/[type]/page.tsx
  participant API as lib/erp/api.ts (erp.save)
  participant BE as ErpController.createVoucher
  participant VS as VouchersService.createVoucher
  participant PS as PostingService
  participant BS as BillsService
  participant DB as PostgreSQL
  UI->>API: body + Idempotency-Key
  API->>BE: POST /api/erp/vouchers
  BE->>BE: ErpAuthGuard (vouchers.write)
  BE->>VS: createVoucher(user, dto, key)
  VS->>PS: idempotent(): same key already saved? return it
  VS->>PS: run(tx) → postVoucher(tx, …)
  PS->>DB: guardDate, ledgers, cost centres, number, INSERT voucher+entries, audit
  VS->>BS: allocate(tx, voucher, allocations) (locks bill rows)
  VS-->>BE: voucher with entries
  BE-->>API: {success, data}
  API-->>UI: show "Saved RCT-000012", new idem key, empty form
```

If a warning switch is on and is triggered, the backend answers 409 with `errors.warnings`. `erp.save` shows a `confirm()` dialog and resends the same key with `confirmWarnings: true`.

## 5. Multi-company isolation

- Every business table has `companyId`. Every service query filters by `u.companyId`, the company taken from the guard.
- For anyone but `SUPER_ADMIN`, the guard **ignores** the company in the token and uses the user's own `companyId` (`ErpAuthGuard.canActivate`).
- A super admin changes company with `POST /erp/auth/switch-company`, which signs a new token. Consolidated reports run the same report once per company (`ReportsService.consolidated`).
- The accounting e2e suite checks company isolation (section L).

## 6. Data integrity mechanisms

| Mechanism | Where |
|---|---|
| Debits = credits, one-sided non-zero lines | `engine/posting.ts` `validateEntries` |
| Atomic transaction, retried once on deadlock or serialization failure | `PostingService.run` |
| Item rows locked (`SELECT … FOR UPDATE`) | `StockBook.load` |
| Bill rows locked | `BillsService.allocate` |
| Stock ledgers move only through stock vouchers | `postVoucher` (`allowStockLedgers`) |
| Cancel instead of delete; later stock entries must be cancelled first | `PostingService.cancelVoucher` |
| Period lock and closed years (HTTP 423) | `PostingService.guardDate` |
| Idempotent create | `PostingService.idempotent`, unique `[companyId, idempotencyKey]` |
| Audit trail | `PostingService.audit` → `audit_logs` |
| Self-check | `AccountingReportsService.booksHealth` |

Next: [FOLDER_AND_FILE_GUIDE.md](FOLDER_AND_FILE_GUIDE.md).
