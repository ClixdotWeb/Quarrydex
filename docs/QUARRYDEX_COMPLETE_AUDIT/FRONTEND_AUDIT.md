# Frontend Audit

**Scope:** Next.js 15 app: 55 `page.tsx` files, shells, session, hotkeys and API client.

**Evidence:**
- UI suite: 77/77 passed (`evidence/ui-audit.log`).
- Route crawl: 61 routes × 4 roles = 244 visits (`evidence/crawl.json`).

## 1. What was executed

| Test | Result |
|---|---|
| Production build (`next build`) | Succeeds, type-checked |
| UI suite (Edge, headless), sections A–O | 77/77. Covers login, F9 purchase by keyboard, the washing live preview, the F8 sales bundled rate, the F7 journal auto-balance line, reports, Day Book cancel, Esc navigation, operator restrictions, super-admin switch plus blasting hints, shortcut rebinding, classic screens on real data, every accounting screen by keyboard, and no console errors |
| Route crawl: every route as accountant, operator, company admin and super admin, opened by direct URL (`page.goto`, equivalent to a browser refresh) | **0 JavaScript errors, 0 API 5xx** in 244 visits. Every redirect resolves (`/`→`/erp`, `/members`→`/members/employees`, `/particulars`→`/particulars/products`, `/sale`→`/sale/bill`, `/purchase`→`/purchase/bill`, `/office`→`/erp/users`, `/reports`→`/reports/cash`). An unknown route shows Next's 404; an unknown voucher type shows the not-found UI |
| Role restrictions in the UI | The operator sidebar has 13 links, all usable. Pages the operator opens by URL show a clear message ("Your role cannot post vouchers.", "…needs reports.financial"), never data. The accountant sees 46 links; the admin and super admin 47 |
| Company switch | Super admin after switch sees the other company's data (API F21 and UI suite J) |
| Keyboard | Alt+T on an ERP page opens the Trial Balance. On a classic page it does nothing (QD-026) |

## 2. Findings

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| QD-003 | HIGH | The Day Book shows at most 100 vouchers a day with no notice, and its totals cover only those rows | API returned 100 of 4,455 |
| QD-004 | MED | The Sale Bill, Purchase Bill, Notes, Production Register and Activities lists are capped at 500/300 rows, without paging or notice | code |
| QD-013 | MED | The JWT is stored in `localStorage` | `lib/erp/api.ts:18-20` |
| QD-026 | LOW | F-keys and Alt shortcuts do not work on classic pages | crawl KEYS2 |
| QD-027 | LOW | The InsideNav "Shortcut: N" tooltip has no handler | `InsideNav.tsx:57` |
| QD-028 | LOW | Alt+3 (Office) sends an accountant to `/erp/users` → "cannot manage users" | crawl (`/office` as accountant) |
| — | LOW | `ToastProvider` is mounted, but success feedback is inline only (no toasts are used) | code |
| — | Info | Warning confirmations use `window.confirm` (works; it cannot be styled) | `lib/erp/api.ts` `save` |

## 3. Checklist from the brief

| Item | Status | Notes |
|---|---|---|
| All routes load | ✔ executed | 244/244 with no error |
| Navigation links work | ✔ executed | Sidebar links per role extracted and visited |
| Buttons perform their action | Partly | Covered for the main forms by the UI suite; not every button on every page |
| Form validation and required fields | ✔ (main forms) | Save stays disabled until valid; the server repeats every rule (API V1–V25) |
| Wrong input rejected | ✔ server-side | — |
| Loading and error states | ✔ by code review and crawl | `Loading` and `ErrorBox` pattern everywhere; server messages shown |
| Success notifications accurate | ✔ (UI suite) | e.g. "Saved RCT-000012" |
| Refresh after mutation | ✔ | Forms reset; `useData` refetches on company change; detail pages reload |
| Search and filters | ✔ partly | Period filters exercised in the crawl and UI suite; ledger search was exercised through the API |
| Pagination | ✘ | No paging anywhere (QD-003, QD-004) |
| Company switching | ✔ | — |
| Role-based UI | ✔ | Backend also enforces it (F23–F34) |
| Keyboard shortcuts | ✔ on `/erp`, ✘ on classic pages | QD-026 |
| Direct URL / refresh | ✔ | The token in `localStorage` survives a refresh; protected routes redirect to login when it is missing |

## 4. Not tested
- Mobile or narrow layouts.
- Print output of invoices and statements.
- Every individual button on secondary dialogs.
- Accessibility.
- Browsers other than Edge.
