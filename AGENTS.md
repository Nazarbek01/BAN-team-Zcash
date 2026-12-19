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
| Contracts (shared) | `src/types.ts` | Do not change without team agreement in chat. |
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
