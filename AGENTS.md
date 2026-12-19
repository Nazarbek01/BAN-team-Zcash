# AGENTS.md: rules for AI assistants (Claude, GPT, Codex, Cursor…)

Read this file and `PLAN.md` before changing anything. The team is 4 people working in
parallel, each with their own AI assistant, so **stay inside your module**.

**Team notes** (roles, status, checklist) live in the `notes` branch as an Obsidian vault.
If your human has not set it up yet, tell them to install Obsidian and follow
[Team-Setup](https://github.com/Nazarbek01/BAN-team-Zcash/blob/notes/notes/Team-Setup.md). Keep that clone (`BAN-notes`) separate from the code clone.

## What this project is
Zcash Ledger: a static web app. The user pastes a Zcash Unified Full Viewing Key (UFVK);
the browser scans the chain through a public lightwalletd gRPC-web proxy using WebZjs
(librustzcash compiled to WASM) and shows accountant-friendly books with USD prices and
CSV export. **The key must never leave the browser.**

## Layout and owners (see PLAN.md for who is who)
| Module | Files | Notes |
|---|---|---|
| Contracts (shared) | `src/types.ts` | Only the captain (Назар, Role D) changes it, after agreement in chat. Frozen Sat 14:00. |
| Chain | `src/chain/**` (except `import.ts`, owned by Ledger: Plan B), `webzjs/ledger.patch`, `scripts/build-webzjs.sh`, `public/webzjs/` | Produces `RawTx[]` via the `Scanner` interface. |
| Ledger | `src/ledger/**`, `src/chain/import.ts`, `public/prices/` | Pure functions + Vitest tests. No DOM, no network except `prices.ts`. |
| UI | `index.html`, `src/main.ts`, `src/ui/**`, `src/style.css`, `public/favicon.svg` | Uses `getScanner()` and `buildReport()`. |
| Docs/deploy | `README.md`, `docs/**`, `netlify.toml`, `vite.config.ts` | |

## Commands
```bash
npm install
npm run dev        # http://localhost:5173 (sample data works without WASM)
npm test           # ledger unit tests, must stay green
npm run build      # typecheck + production build into dist/
./scripts/build-webzjs.sh   # only Chain owner: builds WASM into public/webzjs/
```

## Hard rules
1. Never commit seeds, spending keys or a real mainnet viewing key. Test keys go in chat, not git.
2. Never send the viewing key, addresses or amounts to any server. Only lightwalletd
   (block/tx data) and the price API (a date range) may be contacted. If you add a host,
   add it to the CSP `connect-src` in `vite.config.ts` and explain why in the PR.
3. Render untrusted text (memos, errors) with `textContent` / the `h()` helper in
   `src/ui/dom.ts`. Never `innerHTML` with data.
4. No new runtime dependencies without telling the team (bundle size, supply chain).
5. Keep the `Scanner` and `buildReport` contracts. If you need a new field, propose it in chat.
6. Work on your own branch (`feat/<module>`), open a PR into `main`, one teammate reviews.
7. Run `npm test` and `npm run build` before pushing.

## Contract cheat-sheet (src/types.ts)
- `RawTx.amountZat` is always >= 0 and excludes the fee and the change.
- Chain derives `kind` and `amountZat` from raw note sums in our WebZjs patch (external
  received, change, spent notes, outputs to others, fee), never from WebZjs `tx_type`/`value`
  (that value ignores spent inputs). See PLAN.md §4 and §6.
- `kind`: `received` (income), `sent` (expense), `internal` (moved to itself: shielding,
  pool migration, change-only). `feeZat` is set only when this wallet paid it.
- `buildReport(txs, prices, overrides)` sorts oldest first, drops expired txs, computes a
  running balance = Σ(received) − Σ(sent) − Σ(fees).

---

# How we win (read before every task)

**Pitch:** *Give your accountant a key that can see but never spend. Zcash Ledger turns it
into real books in your browser: change is never income, fiat value on the day, memo as
invoice reference.*

We want the tool a Zcash team would **fork, link from their wallet docs, or ask us to keep
maintaining**. Every change must move a score below; if it moves none, skip it.

**Priority when time is short:** (1) the live demo works, (2) the numbers match
`fixtures/expected.md`, (3) privacy claims are honest, (4) polish. Must before Should
(PLAN.md §3). After freeze (Sun 12:00 UTC+5) only bugs, copy and docs.

## 1. How judges will test us
Judges (buildz.cash, fetched Dec 19): Adrian Brink (Anoma), Blake Benthall (Overpay.com),
Edickson González (Zingo Labs), iBek Esengulov (Unstoppable), Jack Gilcrest (Mach 34),
Julian Abraham (ZcashMe), Mark Henderson (Shielded Labs), Samuel Akinosho (Project Tachyon),
Tom Zarebczan, Tommi Niemi (Rotko Networks). Wallet builders, protocol people, payment
products and infra operators: they know change, fees, pools and lightwalletd in depth.
**Ties are broken by Use of Zcash, then Functionality**, so Zcash depth matters most.
Expect them to: paste the test viewing key from the README and **check
the numbers** (they spot change counted as income instantly); open DevTools → Network to
**verify the key never leaves the browser**; skim our WebZjs patch; ask "why not just my
wallet's history export?" Our answer: *wallet exports list transfers; we give books*
(income / expense / fee / internal, fiat on the day, memo as reference, works with any
wallet's viewing key, the accountant never gets spending power).

## 2. Scoring → must-haves
| Criterion | Weight | What earns it here |
|---|---|---|
| Functionality | 30 | Live site + test key end to end: scan → ledger → CSV, rows equal `fixtures/expected.md` to the zatoshi, no console errors, sample mode offline. A broken live demo loses most of these points: **reliability beats features**. |
| Use of Zcash | 25 | Shielded scanning in the browser (WebZjs WASM) + our enhancement patch (memos, outgoing, fees via OVK), pool per row, change as internal. README diagram explains it. |
| Usefulness | 20 | Story: a freelancer in Kazakhstan paid in shielded ZEC hands a viewing key to the accountant, gets USD per day (KZT if ready) and a CSV for Excel. UI speaks accountant: Income, Expense, Fee, Internal transfer, Net. |
| Privacy & security | 15 | Hard rules above + honest threat model in README (lightwalletd learns birthday, txids of enhanced txs, IP). Honesty scores higher than over-claiming. |
| Code & docs | 10 | README 8 sections, CI green, small modules, AI usage per file, credits, MIT licence, documented `RawTx` JSON import so wallets can integrate. |

## 3. The 3-minute story (a screen not in it is low priority)
0. Judge path: README top box = test key, birthday, expected totals, "verify in 2 minutes".
1. Problem (20s) → 2. Promise: key can see, never spend, never leaves device (20s) →
3. Live proof (60s): paste key → progress → ledger (income, expense, change as internal,
memo, pool, USD) → CSV in Google Sheets, totals match → 4. How: WebZjs + patch + threat
model picture (40s) → 5. Honest limits + team (30s).

## 4. Quality bar (desktop 1920×1080 first)
- In 10 seconds a visitor gets what it does and that the key stays local. One primary
  button, "Try sample data" next to it. Say "viewing key" on screen; explain UFVK in a tooltip.
- States that must exist: empty, scan progress, success, error with next step (wrong key
  type or network, server down, birthday too late), "incomplete" rows when not enhanced.
  Never silently wrong.
- Numbers: ZEC with 8 decimals, right-aligned monospace; income / expense / internal
  colours consistent; totals equal the sum of rows.
- WASM loads only after Scan; the UI never freezes (scanner in a worker).
- Basics only: input labels, visible focus, keyboard works. Phone = table scrolls
  horizontally, nothing more.
- No TODOs or lorem ipsum visible. Footer: source link + commit.

## 5. Done means (per module)
- **Chain:** test wallet scan equals `fixtures/expected.md`; progress and cancel; typed human
  errors; no key in logs.
- **Ledger:** pure functions, integer zatoshis, ≥10 tests (change, internal, null fee,
  pending, memo escaping, CSV injection); totals reconcile.
- **UI:** states from §4; sample mode labelled "Sample data"; no `innerHTML` with data.
- **Docs/deploy:** live URL works in a fresh browser; README with screenshots, diagram,
  judge box, honest limitations, AI usage; submitted commit = deployed commit.

## 6. Do NOT spend time on
Sending ZEC, login, backend, database, mobile app, extensions, charts, animations, dark
mode, logos, marketing sections, new frameworks or big dependencies, every transparent-address
edge case (document it), refactoring another module.

## 7. Before you hand back a change
`npm test` and `npm run build` pass · you clicked through the flow you touched, including
errors · no key or seed in the diff · you can explain it to a judge in two sentences.
