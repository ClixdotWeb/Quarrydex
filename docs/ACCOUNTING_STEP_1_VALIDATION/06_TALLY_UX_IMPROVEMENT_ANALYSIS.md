# 06 · Tally-Inspired UX Improvement Analysis

Evidence: `frontend/lib/erp/hotkeys.ts`, `components/erp/Picker.tsx`, `LineItems.tsx`, `app/erp/voucher/[type]/page.tsx`, UI tests (58 checks). The full shortcut list is in `docs/audit/KEYBOARD_SHORTCUT_SPECIFICATION.md`.

| Area | Current state [FACT] | Opportunity |
|---|---|---|
| Fast voucher entry | F4–F9 open vouchers anywhere (no page reload); form autofocus on the first field | Keep. Add **Alt+N** "next voucher" after save |
| Keyboard-only navigation | Enter / Shift+Enter move between fields; Enter on last line adds a line; Alt+A adds line | Keep. Add **F2** = jump to date |
| Ledger search & selection | `Picker`: type-to-filter, arrow keys, Enter selects, shows nature/group, inline "create" with the typed name | Add recent / frequent ledgers first; show current balance next to the ledger |
| Automatic field focus | First field focused; after an amount, cursor goes to the next ledger on the short side | Keep |
| Smart defaults | Today's date (IST); division per voucher type; ledger default division per line; item sale rate on invoices; per-hole consumables; wastage/split defaults | Remember last-used cash/bank per user |
| Simple Money In / Money Out | **Not available** — Payment/Receipt use the Dr/Cr grid; "Pay"/"Spend" buttons on Members prefill the Dr side | Add Simple mode (Paid to · From · Amount · For) that builds the same voucher |
| Dr/Cr visibility | Every row shows Dr/Cr, running Dr total, Cr total, difference | Keep for accountants; hide behind "Show Dr/Cr" in Simple mode |
| Voucher validation | Server: balance, ledger active & in company, cash/bank rules, stock rules; client: Save disabled until balanced | Add non-blocking warnings: negative cash, duplicate supplier bill, unknown vehicle |
| Shortcut conflicts | F5/F7/Ctrl+A captured safely; **Alt+G = Settings** while Tally uses Alt+G for "Go To"; no F2 | Decide Alt+G (Ctrl+K palette already does Go To) |
| Quick navigation | Ctrl+K command palette; Alt+letter reports; Alt+1–9 sidebar groups; inside-nav pills | Add `?` shortcut help overlay |
| Rebinding | Per browser (localStorage) | Store per user on the server |

## Preserve (working, tested)

F4–F9, Alt+F7, Alt+D/T/B/O/E/P/Y/S/L/I/U/H, Ctrl+K, Enter navigation, Ctrl+A / Ctrl+Enter save, Esc back with discard prompt, inline ledger creation, auto-balancing line.

## Do not copy

Tally's screen layout and exact configuration (e.g. its group tree and F11 feature flags) are not assumed suitable; only the speed principles (keyboard-first, fewest fields, smart defaults) are applied.
