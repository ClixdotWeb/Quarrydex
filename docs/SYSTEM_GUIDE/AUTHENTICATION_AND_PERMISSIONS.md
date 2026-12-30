# Authentication and Permissions

Main files: `backend/src/erp/common/erp-auth.ts`, `backend/src/erp/services/auth-masters.service.ts`, `frontend/lib/erp/session.tsx`, `frontend/lib/erp/api.ts`.

## 1. Lifecycle

| Step | Implemented? | How |
|---|---|---|
| Registration | **No self sign-up.** | Users are created by an admin (`POST /users`) or by the seed (`superadmin`, plus 6 demo users unless `ERP_SEED_ONLY_SUPERADMIN=1`) |
| Login | Yes | `POST /auth/login` with a username **or** email, case-insensitive. A dummy bcrypt compare runs for unknown users, so timing does not reveal valid usernames. Inactive users and non-ERP roles get the same 401 message |
| Password hashing | Yes | bcrypt, cost 10 (`bcrypt.hash(pw, 10)`). Minimum 8 characters (DTO) |
| Token generation | Yes | `JwtService.signAsync({sub: userId, typ: 'erp', companyId})`. Secret: `ERP_JWT_SECRET` or `JWT_SECRET` (start-up fails without one). Expiry: `ERP_JWT_EXPIRES_IN` (default `12h`; `docker-compose.yml` sets `12h`; local `.env` uses `30d`) |
| Token storage | **httpOnly, SameSite=Lax cookie `qd_session`** set by the backend on login, dev-login and company switch (since 30 Dec). Page scripts cannot read it; older `localStorage` tokens are cleared on load. `COOKIE_SECURE=1` adds the Secure flag | `withSessionCookie` in `erp.controller.ts`; `clearOldToken` in `lib/erp/api.ts` |
| Token sending | The browser sends the cookie itself (`credentials: 'include'`) plus the header `X-Requested-With: QuarryDex`. Scripts and API clients may still send `Authorization: Bearer <accessToken>` from the login response | `request()` in `api.ts` |
| Token verification | A cookie-only request that changes data must carry `X-Requested-With`, otherwise 403 (CSRF guard) |
| Refresh token | **Not implemented.** | `User.refreshTokenHash` and the `JWT_REFRESH_*` variables are unused. When the token expires, the next call gets 401 and the frontend sends the user to login |
| Logout | `POST /auth/logout` clears the cookie; the frontend then redirects to login. A token copied elsewhere stays valid until it expires; deactivating the user cuts access at once | `session.tsx` `logout()` |
| Password reset | **No email reset flow.** | An admin sets a new password (`PATCH /users/:id {password}`); a user changes their own (`POST /auth/change-password`, needs the current password) |
| Session expiry | JWT `exp` | The frontend's 401 handler clears the token and redirects |
| Dev login | Only when `ERP_DEV_LOGIN=1` **and** `NODE_ENV≠production` | `GET /auth/dev-users`, `POST /auth/dev-login`. Roles and permissions still apply. Otherwise both return 404 |

## 2. Roles and permissions

`ROLE_PERMISSIONS` in `erp-auth.ts`:

| Permission | SUPER_ADMIN | COMPANY_ADMIN | ACCOUNTANT | OPERATOR | Guards |
|---|---|---|---|---|---|
| `masters.read` | ✔ | ✔ | ✔ | ✔ | divisions, ledgers, items, members, groups, cost centres (read) |
| `masters.write` | ✔ | ✔ | ✔ | — | create/edit masters, production defaults, groups, cost centres |
| `production.read` | ✔ | ✔ | ✔ | ✔ | production config and batches, yield, stock summary (qty) |
| `production.write` | ✔ | ✔ | ✔ | ✔ | preview and post batches |
| `vouchers.read` | ✔ | ✔ | ✔ | — | vouchers, registers, notes, open bills, settings/years (read), bank reco (read) |
| `vouchers.write` | ✔ | ✔ | ✔ | — | post and cancel vouchers, purchases, sales, notes, stock count, bank dates |
| `reports.financial` | ✔ | ✔ | ✔ | — | money reports, balances, money parts of the dashboard, stock values |
| `users.manage` | ✔ | ✔ | — | — | list/create/edit users |
| `accounts.admin` | ✔ | ✔ | — | — | settings, lock, financial years, close and reopen |
| `audit.read` | ✔ | ✔ | ✔ | — | audit trail |

- **Extra grants:** `users.permissions` (text[]) adds permissions on top of the role (`hasPermission` = role OR the extra list). These strings are **not validated** against the known list when saved.
- **Super-admin-only behaviour (checked in code, not by a permission):**
  - switching company (`switchCompany`)
  - `consolidated=true` on reports (`wantsConsolidated`)
  - creating a user in another company (`createUser` with `companyId`)
  - editing a super admin (`updateUser`)
- **Company scoping:** for anyone but `SUPER_ADMIN`, the guard sets `companyId = user.companyId` whatever the token says. Services filter every query by it.
- **Self-protection:** a user cannot deactivate themselves or change their own role.

## 3. Protected routes

- **Backend:** every route in `ErpController` is protected by `@UseGuards(ErpAuthGuard)` at class level, except `auth/login`, `auth/dev-users` and `auth/dev-login` (`@ErpPublic`). The per-route permission is listed in [API_REFERENCE.md](API_REFERENCE.md). These are protected by login only: `/auth/me`, `/auth/switch-company`, `/auth/change-password`, `/dashboard`.
- **Frontend:**
  - **Every** page except `/erp/login` is login-gated (`AppShell` and `ErpShell` redirect to `/erp/login`).
  - The sidebar hides links by `perm`, and shortcuts are filtered by permission and business type (`useVisibleActions`).
  - Pages show an `ErrorBox` when the role is missing (for example, `/erp/users` without `users.manage`).
  - This is UX only. The backend repeats every check.

## 4. Security notes (evidence-based)

| Topic | Observation |
|---|---|
| Session storage | Fixed 30 Dec: httpOnly cookie, not readable by scripts (QD-013) |
| Login throttling | Fixed 30 Dec: 10 failures for one login ID in 15 min lock it for 15 min (HTTP 429). Per login ID, not per address (QD-012) |
| Swagger | Fixed 30 Dec: only outside production, or with `ERP_SWAGGER=1` (QD-025) |
| CORS | Any `http://localhost:*` is allowed. On the server the API is same-origin through the Next.js rewrite |
| Revocation | There is no token blacklist. Deactivating a user works at once because the guard reloads the user; changing a role also applies at once |
| Dev login | Disabled when `NODE_ENV=production` (set in the Dockerfile and compose). It is still important to keep `ERP_DEV_LOGIN=0` on the server |
| Seeded password | All seeded users share `ERP_SEED_PASSWORD`. The README tells you to change the super admin's at once |

Next: [INTEGRATIONS_AND_CONFIGURATION.md](INTEGRATIONS_AND_CONFIGURATION.md).
