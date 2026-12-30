# QuarryDex System Guide

This folder explains the whole QuarryDex codebase as it stands on 25 Dec 2026, including the accounting work that is not committed yet. Every statement comes from reading the code. Where something could not be checked, the document says so.

**Read in this order:**

| # | Document | What it answers |
|---|---|---|
| 1 | [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | What the software is, who uses it, the stack, and what is finished |
| 2 | [COMPLETE_ARCHITECTURE.md](COMPLETE_ARCHITECTURE.md) | How the browser, Next.js, NestJS and PostgreSQL connect |
| 3 | [FOLDER_AND_FILE_GUIDE.md](FOLDER_AND_FILE_GUIDE.md) | Every folder and important file, plus unused and outdated files |
| 4 | [FRONTEND_DOCUMENTATION.md](FRONTEND_DOCUMENTATION.md) | Every page and route, what it shows, and which API it calls |
| 5 | [BACKEND_DOCUMENTATION.md](BACKEND_DOCUMENTATION.md) | Bootstrap, guard, interceptors, services, and the posting engine |
| 6 | [API_REFERENCE.md](API_REFERENCE.md) | All 73 endpoints |
| 7 | [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md) | Tables, fields, constraints, migrations, and an ER diagram |
| 8 | [BUSINESS_WORKFLOWS.md](BUSINESS_WORKFLOWS.md) | Each business flow traced from click to database and back |
| 9 | [AUTHENTICATION_AND_PERMISSIONS.md](AUTHENTICATION_AND_PERMISSIONS.md) | Login, tokens, roles, and permissions |
| 10 | [INTEGRATIONS_AND_CONFIGURATION.md](INTEGRATIONS_AND_CONFIGURATION.md) | Environment variables, Docker and Coolify, external services |
| 11 | [TESTING_AND_QUALITY_AUDIT.md](TESTING_AND_QUALITY_AUDIT.md) | Tests, gaps, bugs, security, and performance |
| 12 | [DEVELOPER_ONBOARDING_GUIDE.md](DEVELOPER_ONBOARDING_GUIDE.md) | Running it locally, then a step-by-step learning path |
| 13 | [GLOSSARY.md](GLOSSARY.md) | Accounting, quarry and code terms |

## Progress tracker (investigation coverage)

| Area | Files | Status |
|---|---|---|
| Root config, Docker, Coolify | `package.json`, `dev.js`, `docker-compose.yml`, both Dockerfiles, `next.config.ts` | Read in full |
| Backend bootstrap and common | `main.ts`, `app.module.ts`, `prisma/*`, `common/*` | Read in full |
| Backend ERP module | controller, DTOs, auth guard, posting service, engine (5 files), 11 services | Read in full |
| Prisma schema and migrations | `schema.prisma` (1,657 lines), 7 migrations, `down.sql`, seed | ERP part read in full. The legacy part was read for structure only (it is unused) |
| Frontend shell and libs | layouts, `AppShell`, `ErpShell`, `Sidebar`, `Header`, `CommandPalette`, `InsideNav`, `lib/erp/*` | Read in full |
| Frontend pages | 55 `page.tsx` files | Every API call, permission check and shortcut was mapped. The longest pages (Dashboard, Production) were read for structure, not line by line |
| Tests | engine spec, 2 API e2e scripts, UI script, `test-routes.js` | Structure and sections read. Last pass results are from 24 Dec runs (see the audit doc). They were not re-run for this guide |
| Older docs | `docs/audit`, `docs/ACCOUNTING_*` | Not used as a source. They are design notes, not the implementation |

Nothing in the application code or database was changed to write this guide.

> **Update 30 Dec 2026:** the audit findings were fixed (httpOnly cookie session, login throttling, repeat-return limits, opening-balance rules, year-close guards, whole-period lists, real Books Health bill checks, global shortcuts, dead code removed…). Where this guide and the code differ, the code and `docs/QUARRYDEX_COMPLETE_AUDIT/AUDIT_FIX_REPORT.md` are current.
