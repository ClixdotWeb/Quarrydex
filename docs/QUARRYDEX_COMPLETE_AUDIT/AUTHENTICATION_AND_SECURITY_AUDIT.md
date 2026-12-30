# Authentication and Security Audit

All attacks were safe and local: forged tokens signed with the local test secret, against a test DB. Nothing external was attacked.

| Topic | Verdict | Evidence |
|---|---|---|
| JWT validation | ✔ | No token, garbage, expired, `typ≠erp` or wrong secret → 401 (F38–F42) |
| Company pinning | ✔ | A token re-signed with the other company's id is ignored for non-super-admins (F19, F20) |
| Live revocation | ✔ | A deactivated user is refused at once (F43); a permission grant applies at once (F37) |
| Password hashing | ✔ | bcrypt cost 10 (`auth-masters.service.ts`). No hash in any response (F53) |
| Username enumeration | ✔ | Timing 95 ms vs 86 ms (F47); one message for all failures |
| Authorization (decorators) | ✔ | Role matrix F23–F34. Super-admin-only actions refused for others (F16–F18) |
| IDOR | ✔ | 15 cross-company id probes, all refused (F1–F15) |
| Prisma / SQL injection | ✔ | Raw SQL uses tagged templates and `Prisma.join`; a search string such as `' OR 1=1 --` is treated as text (F52) |
| Input validation | ✔ / ⚠ | Whitelisted DTOs (V20); oversize amount → 500 (QD-008) |
| Error exposure | ✔ | 500 bodies are generic (V17b) |
| CORS | ✔ / Info | Unknown origin gets no ACAO (F50); any `localhost:*` allowed (F51, dev convenience). On the server the API is same-origin |
| Rate limiting | ✘ | 25 bad passwords, no lockout (F46) → **QD-012** |
| Token storage | ⚠ | `localStorage` → **QD-013** |
| Data exposure by role | ⚠ | Operators can read ledger balances through the API → **QD-011** |
| Permission strings | ⚠ | Arbitrary strings stored → **QD-021** |
| Swagger | ⚠ | Public (F49) → **QD-025** |
| Dev login | ✔ | 404 when off (F48); forced off by `NODE_ENV=production` |
| Secrets | ⚠ (process) | `.env` is git-ignored. `.env.example` holds realistic-looking placeholders. Earlier sessions noted the GitHub repo is public and an admin password was shared in chat: make the repo private and rotate the password |
| Refresh tokens, logout, reset | Info | Not implemented (see `docs/SYSTEM_GUIDE/AUTHENTICATION_AND_PERMISSIONS.md`). Logout is client-side only; the token lives up to `ERP_JWT_EXPIRES_IN` (12h on the server) |

**Verdict:** company isolation and authorization held under every executed attack. The remaining issues are hardening items (QD-011, QD-012, QD-013, QD-021, QD-025), not bypasses.
