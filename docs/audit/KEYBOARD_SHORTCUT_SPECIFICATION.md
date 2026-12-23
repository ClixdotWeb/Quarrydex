# Keyboard Shortcut Specification

## 1. Current shortcuts [FACT, `frontend/lib/erp/hotkeys.ts`, page `useHotkeys` calls]

Global (rebindable per user in Settings, stored in the browser):

| Key | Action | Permission |
|---|---|---|
| F4 | Contra | vouchers.write |
| F5 | Payment | vouchers.write |
| F6 | Receipt | vouchers.write |
| F7 | Journal | vouchers.write |
| F8 | Sales invoice | vouchers.write |
| F9 | Purchase | vouchers.write |
| Alt+F7 | Production batch | production.write |
| Alt+R | Production register | production.read |
| Alt+D | Day Book | vouchers.read |
| Alt+T / Alt+B / Alt+O / Alt+E / Alt+P | Trial Balance / Balance Sheet / P&L / Expense Analysis / Division P&L | reports.financial |
| Alt+Y / Alt+S | Yield report / Stock summary | production.read |
| Alt+L / Alt+I | Ledgers / Items | masters.read |
| Alt+U | Users | users.manage |
| Alt+G | Settings | production.read |
| Alt+H | Dashboard (Gateway) | any |
| Alt+1…9 | Sidebar groups | any |
| Ctrl+K | Command palette (search any screen) | any |

In forms and pages:

| Key | Action |
|---|---|
| Enter / Shift+Enter | Next / previous field (`data-entry` fields) |
| **Ctrl+A** or Ctrl+Enter | Save (Ctrl+A only where a save exists; elsewhere it stays "select all") |
| Esc | Close dialog / back to Gateway (asks before discarding) |
| Alt+A | Add line (purchase, sales, vouchers) |
| Alt+C | Create (ledgers, items, members lists) |
| Alt+1 / Alt+2 | Production tabs |
| Alt+F2 | Jump to report period |
| Alt+← / Alt+→ | Day Book previous / next day |
| Ctrl+P | Print (reports, invoice) |

Implementation: one capture-phase `keydown` listener per binding set, `preventDefault` + `stopPropagation`, works inside inputs, paused while recording a new key. F5 does not reload the page (verified by UI test "F5 opens Payment (no reload)").

## 2. Requested shortcuts — status

| Requested | Status | Notes |
|---|---|---|
| F2 change date | **Missing** | Proposal: F2 focuses the voucher/batch date field; in reports Alt+F2 already focuses the period |
| F4–F9 | Done | |
| Ctrl+A save | Done (22 Dec 2026) | |
| Esc back | Done | |
| Alt+G global navigation | **Conflict** | Alt+G is Settings today; Ctrl+K already gives global navigation. Proposal: Alt+G → Go To (command palette), Settings → Alt+F12 [CONFIRM] |

## 3. Browser conflicts to respect

| Key | Browser default | Handling |
|---|---|---|
| F5 / Ctrl+R | Reload | F5 captured (safe); Ctrl+R left to the browser |
| Ctrl+A | Select all | Only overridden on screens that save |
| Ctrl+P | Print | Same intent — reused |
| F7 | Caret browsing prompt (Edge/Chrome) | Captured before the browser; verified in UI test |
| Alt+D | Focus address bar (some browsers) | Captured inside the app page; [ASSUMPTION] works in Chrome/Edge (UI test passes in Edge) |
| Ctrl+W / Ctrl+T / Ctrl+N | Tabs/windows | Never used |

## 4. Proposed additions

| Key | Action | Why |
|---|---|---|
| F2 | Focus date field | Tally habit |
| Alt+X | Cancel current voucher (on a voucher/invoice screen, asks reason) | Tally-like "delete" |
| Ctrl+F | Search in current list | Lists already have search boxes |
| Alt+N | Next voucher of the same type after save | Fast repeated entry |
| `?` | Shortcut help overlay | Discoverability |

Rebinding should move from browser storage to the user record so it follows the user across computers.
