# 10 · Keyboard Shortcut Master Plan

Baseline: `frontend/lib/erp/hotkeys.ts` (rebindable actions) and per-page `useHotkeys`. **All existing keys are preserved** unless marked "change — needs approval".

## 1. Global (anywhere)

| Key | Action | Status |
|---|---|---|
| F4 / F5 / F6 / F7 / F8 / F9 | Contra / Payment (Money Out) / Receipt (Money In) / Journal / Sales / Purchase | Exists |
| Ctrl+F8 | Credit note | New |
| Ctrl+F9 | Debit note | New |
| Alt+F7 | Production batch | Exists |
| Alt+F8 | Stock adjustment | New |
| Alt+D / T / B / O / E / P / Y / S / L / I / U / H | Day Book / TB / BS / P&L / Expenses / Division P&L / Yield / Stock / Ledgers / Items / Users / Dashboard | Exists |
| Alt+Q | Outstanding (receivables) | New |
| Alt+K | Bank reconciliation | New |
| Ctrl+K | Command palette / Go To | Exists |
| Alt+G | Settings today → **change to Go To (same as Ctrl+K)**, Settings moves to Alt+F12 | Change — needs approval |
| Alt+F2 | Change financial year / report period | Exists (period); FY added |
| `?` | Shortcut help overlay | New |

## 2. In entry screens

| Key | Action | Status |
|---|---|---|
| Enter / Shift+Enter | Next / previous field | Exists |
| F2 | Jump to date | New |
| Ctrl+A or Ctrl+Enter | Save (accept) | Exists |
| Esc | Back (asks if unsaved) | Exists |
| Alt+A | Add line | Exists |
| Alt+B | Bill allocation panel on the current party line | New |
| Alt+V | Toggle Simple / Accountant mode | New |
| Alt+N | After save: next voucher of the same type | New |
| Alt+X | Cancel this voucher (asks reason) | New |
| Ctrl+P | Print | Exists |

## 3. In lists / reports

| Key | Action | Status |
|---|---|---|
| Alt+C | Create | Exists |
| Alt+← / Alt+→ | Previous / next day (Day Book) | Exists |
| Ctrl+F | Focus search | New |
| Enter on a row | Drill down | Exists (click); keyboard row focus new |

## 4. Conflict policy

- Never bind Ctrl+W/T/N/R, Ctrl+L, F11, F12 (browser/dev-tools).
- Ctrl+A is overridden only where a save exists [EXISTS behaviour].
- F5/F7 are captured in the capture phase so the browser does not reload / prompt [EXISTS, tested].
- Rebinding moves from localStorage to the user profile (server) so it follows the user.
