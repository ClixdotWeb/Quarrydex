# Folder and File Guide

Generated folders are not described one by one: `node_modules/`, `.next/`, `.next-test/`, `dist/`, and `frontend/tests/erp-ui-shots/`.

## Root

| File | Purpose | Notes |
|---|---|---|
| `package.json` | Workspace scripts: `dev`, `build`, `start` | `npm test` runs `backend/test-e2e.js`, **which does not exist** (broken script) |
| `dev.js` | Starts the backend (`start:dev`) and frontend (`dev`) together, with coloured log prefixes. `--prod` uses `start:prod` / `start` | Used by `npm run dev` |
| `docker-compose.yml` | Coolify stack: `db` (postgres:16-alpine), `backend`, `frontend` | Only the frontend gets a domain |
| `README.md` | Setup, shortcuts, API summary, Coolify deploy | Partly outdated: it says the old screens were removed (they are back with real data), and the API table lacks the accounting endpoints |
| `.gitignore` | Ignores `.env`, builds, screenshots | — |
| `docs/` | Design notes (`audit/`, `ACCOUNTING_STEP_1_VALIDATION/`, `ACCOUNTING_ARCHITECTURE/`), the build report (`ACCOUNTING_BUILD/`), this guide (`SYSTEM_GUIDE/`), and `QuarryDex-Quick-Guide.pdf` | The design notes describe plans, not code |

## backend/

| Path | Why it exists | Depends on / used by |
|---|---|---|
| `Dockerfile` | Builds the API. On start it runs `prisma migrate deploy` (with retries), then `seed:erp` with only the super admin, then `node dist/main.js` | Coolify |
| `package.json` | Scripts: `start:dev`, `build`, `seed:erp`, `test:erp-engine`, `test:erp-accounting` | `prisma:seed` points to `prisma/seed.ts`, **which does not exist** |
| `.env.example` | Sample variables | Lists `JWT_REFRESH_*` and `COOKIE_SECRET`, which no code reads |
| `prisma/schema.prisma` | Every table. Lines 114–1013 are the original (mostly unused) QuarryDex models; lines 1014 onwards are the ERP | See [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md) |
| `prisma/migrations/` | 7 migrations. The newest, `20261224090000_accounting_system`, also has a manual `down.sql` | `prisma migrate deploy` |
| `prisma/seed-erp.ts` | Creates or updates Bita and Kohinoor, divisions, base ledgers, items, machines, number sequences and users. Never overwrites balances or passwords | Dockerfile, `npm run seed:erp` |
| `test-erp-e2e.js` | 126-check API walkthrough of the core ERP | Run against a test DB |
| `test-erp-accounting-e2e.js` | 97-check walkthrough of the accounting system (sections A–N) | Run against a test DB |
| `src/main.ts` | Bootstrap (see backend doc) | — |
| `src/app.module.ts` | Root module | — |
| `src/prisma/` | `PrismaService` (connects at start, refuses to run without a DB) and `PrismaModule` | Every service |
| `src/common/filters/http-exception.filter.ts` | `AllExceptionsFilter`: every error becomes `{success:false,statusCode,message,errors,path,timestamp}` | Global |
| `src/common/interceptors/transform.interceptor.ts` | Wraps every success as `{success:true,data,timestamp}` | Global |

### backend/src/erp/

| File | Exports | Role |
|---|---|---|
| `erp.module.ts` | `ErpModule` | Registers the JWT settings and all providers |
| `erp.controller.ts` | `ErpController`, `ErpErrorInterceptor` | All routes, and the mapping from errors to HTTP codes |
| `dto.ts` | ~45 DTO classes | Input validation (`NUM`, `DATE` regex, `NumField` turns numbers into strings so floats never appear) |
| `common/erp-auth.ts` | `ErpRole`, `ErpPermission`, `ROLE_PERMISSIONS`, `ErpAuthGuard`, `RequirePermission`, `ErpPublic`, `CurrentErpUser`, `hasPermission` | Security |
| `core/posting.service.ts` | `PostingService`, `StockBook`, `makeIdem`, `businessToday`, `dateString`, `parseDate`, `Tx` | The heart of the system |
| `core/accounting-settings.ts` | `AccountingSettings`, `DEFAULT_SETTINGS`, `readSettings` | Policy switches stored in `companies.accountingSettings` |
| `engine/decimal.ts` | `Dec`, `d`, `money`, `qty`, `rate`, `sum`, `allocate`, `EngineError`, `PeriodLockedError`, `WarningsError`, `IdempotencyConflictError` | Exact maths and error types |
| `engine/posting.ts` | `validateEntries`, `mergeEntries`, `EntryInput` | Double-entry rules |
| `engine/costing.ts` | `computeProcessingBatch`, `computeBlastingBatch`, `monthlyAverageCost`, `stockInward`, `stockOutward`, `computeSalesLine` | Quarry formulas and weighted average |
| `engine/accounting.ts` | `splitGst`, `isInterState`, `ageingBucket`, `daysBetween`, `addDays`, `yearCloseEntries`, `checkAllocation` | Pure accounting rules |
| `engine/engine.spec.ts` | 15 unit tests | `npm run test:erp-engine` |
| `services/auth-masters.service.ts` | `ErpAuthService`, `MastersService` | Login, users, ledgers, items, opening stock |
| `services/vouchers.service.ts` | `VouchersService` | Payment, receipt, journal, contra, purchase, sales, cancel, reads |
| `services/production.service.ts` | `ProductionService` | Production config and defaults, washing/plant batches, blasting, previews |
| `services/members.service.ts` | `MembersService` | Employees, vehicles and machines, each with a ledger |
| `services/reports.service.ts` | `ReportsService` | Dashboard, TB, BS, P&L, expenses, division P&L, yield, stock, ledger statement, balances, registers |
| `services/bills.service.ts` | `BillsService` | Bill-wise refs, allocations, outstanding, backfill |
| `services/tax.service.ts` | `TaxService` | GST lines |
| `services/notes.service.ts` | `NotesService` | Credit note, debit note, stock adjustment |
| `services/accounting.service.ts` | `AccountingService`, `GROUP_TREE`, `defaultGroupKey` | Startup setup, settings and lock, financial years, groups, cost centres, bank reconciliation, audit trail |
| `services/accounting-reports.service.ts` | `AccountingReportsService` | Cash flow, GST summary, cost-centre P&L, production cost check, books health |

## frontend/

| Path | Purpose |
|---|---|
| `Dockerfile` | Builds Next.js with `NEXT_PUBLIC_API_URL=/api` and serves it on port 3000 |
| `next.config.ts` | `/api/*` rewrite to the backend, plus `NEXT_DIST_DIR` for a separate test build |
| `tailwind.config.ts`, `postcss.config.mjs`, `styles/globals.css` | Styling and theme variables |
| `app/layout.tsx` | Root providers and `AppShell` |
| `app/page.tsx` | Redirects to `/erp` |
| `app/erp/**` | ERP pages (see [FRONTEND_DOCUMENTATION.md](FRONTEND_DOCUMENTATION.md)) |
| `app/members`, `app/sale`, `app/purchase`, `app/particulars`, `app/reports`, `app/office` | Classic-design pages and their redirects |
| `components/layout/` | `AppShell`, `Sidebar` (`NAV_GROUPS`), `Header` (company switch, dev user switch, theme, logout), `InsideNav` (sub-tabs), `CommandPalette` (Ctrl+K) |
| `components/erp/ui.tsx` | Basic widgets: `PageHeader`, `Panel`, `Field`, `TextInput`, `NumInput`, `Btn`, `Table`, `Tag`, `ErrorBox`, `Loading`, `Stat` |
| `components/erp/masters.tsx` | `useLedgers`, `useItems`, `CreateLedgerDialog`, `CancelVoucherDialog`, `SubGroupSelect`, `LedgerDetailFields` |
| `components/erp/accounting.tsx` | `useAccountingSettings`, `useIdemKey`, `BillAllocator`, `useOpenBills` |
| `components/erp/Picker.tsx` | Keyboard search-select used for ledgers and items |
| `components/erp/LineItems.tsx` | Reusable line grid for item entries |
| `components/erp/ReportBar.tsx` | `usePeriod` and the from/to date bar |
| `components/erp/Drill.tsx` | `LedgerLink`, `Group`, `Line`, `TotalLine`: drill-down rows on statements |
| `components/erp/classic.tsx` | Widgets for the classic design (`ClassicTop`, `Kpi`, `CTable`, `downloadCsv`, …) |
| `components/erp/MembersScreen.tsx` | One screen used for Employees, Vehicles and Machineries |
| `components/erp/ItemDialogs.tsx` | Edit-item dialog (rate, alt unit, HSN, GST) |
| `lib/erp/api.ts` | `erp.get/post/patch/save`, `ErpApiError`, the token in `localStorage`, `newIdemKey` |
| `lib/erp/session.tsx` | `ErpSessionProvider`, `useErp` |
| `lib/erp/useData.ts` | GET hook |
| `lib/erp/hotkeys.ts` | `ACTIONS` (shortcut table), `useHotkeys`, keymap stored in `localStorage`, Enter-to-next-field helpers |
| `lib/erp/format.ts` | `inr`, `qtyFmt`, `toPaise`, `todayIST`, `amountInWords`, … |
| `lib/theme-provider.tsx` | Dark mode and collapsed sidebar |
| `tests/erp-ui.test.js` | UI walkthrough (76 checks, sections A–O) |

## Unused, duplicated or outdated (evidence: no imports found by search)

| Item | Evidence | Suggestion |
|---|---|---|
| `frontend/components/ui/Badge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`, `Modal.tsx`, `Select.tsx` | Imported by no file | Leftovers from the old design. They can be removed |
| `frontend/lib/sound-effects.ts` | Imported only by the unused `Modal.tsx` | Remove with Modal |
| `frontend/components/ui/Toast.tsx` | `ToastProvider` wraps the app, but no page calls `useToast` | Use it or remove it |
| `frontend/test-routes.js` | Checks old routes (`/weighbridge`, `/dispatch`, `/sales/new` …) that no longer exist | Outdated |
| Frontend packages never imported: `@tanstack/react-query`, `@tanstack/react-table`, `react-hook-form`, `@hookform/resolvers`, `zod`, every `@radix-ui/*` | Search found 0 imports | Remove them to shrink installs |
| Backend packages never imported: `passport`, `passport-jwt`, `@nestjs/passport`, `cookie-parser`, `dotenv` | 0 imports in `src` | Remove them |
| 33 legacy Prisma models (Branch, Role, Permission, UserRole, Customer, Supplier, Driver, Employee, Vehicle, MaterialCategory, Unit, Material, StockLocation, WeighbridgeTicket, Dispatch, Sale, SaleItem, SalePayment, Purchase, PurchaseItem, PurchasePayment, StockMovement, StockTransfer, ProductionEntry, ProductionOutput, BankAccount, CustomerLedger, SupplierLedger, Payment, ExpenseCategory, Expense, Reminder, Setting) and their enums | No service uses them | They make empty tables. Removing them needs a migration and a decision |
| `User.refreshTokenHash`, `User.branchId`, `AuditLog.ipAddress` / `userAgent` | Never written | — |
| Duplicate entry points to the same data: `/sale/bill` vs `/erp/sales` register; `/particulars/products` vs `/erp/masters/items`; `/reports/inc-expenses` vs `/erp/reports/profit-loss` | Both versions call the same endpoints | This is intentional: the classic design was kept for the owner |
| `README.md` API table and the "demo screens removed" note | See above | Update after deploy |

Next: [FRONTEND_DOCUMENTATION.md](FRONTEND_DOCUMENTATION.md).
