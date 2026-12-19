# Zcash Ledger

**Private books for shielded money.** Paste a Zcash viewing key, get an accountant-ready
ledger (income, expenses, fees, memos as payment purpose, USD value on the day of each
payment) and export it to CSV. Everything runs in your browser: the key never leaves the tab.

Built at **Zcash Build Weekend 2026** (track: Payments, Finance & Commerce).

> **Команде:** скачайте [Obsidian](https://obsidian.md/download) и подключите заметки хакатона
> (роли, статус, чеклист) по инструкции [Team-Setup](https://github.com/Nazarbek01/BAN-team-Zcash/blob/notes/notes/Team-Setup.md).

> Live demo: _TODO link_ · Video: _TODO link_

---

## 1. Team

| Name | Role | What they build |
|---|---|---|
| **Бека** | Chain scanning | WebZjs WASM build, viewing-key sync, transaction enhancement patch |
| **Ерхан** | Ledger | Income / expense / fee classification, USD prices, CSV export, tests |
| **Арсен** | UI | Web interface, sample mode, backup WASM build |
| **Назар** | Captain | Test wallet, integration, deployment, README, demo video, submission |

## 2. Project description

**Problem.** A small business or freelancer who accepts shielded ZEC has private income,
but still has to keep books and file taxes. Today that means screenshots of a wallet app
and manual spreadsheets. Wallets show a balance, not an accounting ledger: change outputs
look like movements, memos are hidden, and there are no fiat values.

**Solution.** Zcash Ledger turns a *viewing key* (read-only, cannot spend) into books an
accountant understands:

- every transaction classified as **income**, **expense** or **internal transfer**
  (change and shielding are never counted as spending);
- **fees** as a separate column;
- the encrypted **memo** shown as the payment purpose (invoice number, client);
- **ZEC/USD price on the transaction day** and the USD amount;
- totals and a **monthly** breakdown;
- **CSV export** for Excel / Google Sheets / 1C, print to PDF;
- categories can be corrected by hand (e.g. a refund).

## 3. Zcash integration & privacy

```
 Your browser (nothing below leaves this tab except the arrows to lightwalletd)
 ┌───────────────────────────────────────────────────────────────────────────┐
 │ viewing key (UFVK) ──► WebZjs (librustzcash → WASM, worker threads)       │
 │                         1. sync: compact blocks, trial decryption         │
 │                         2. enhance: full tx, decrypt with IVK + OVK       │
 │                                    │ RawTx[] (kind, amount, fee, memo)     │
 │                                    ▼                                       │
 │                      Ledger: income / expense / fee / internal, USD, KZT  │
 │                                    ▼                                       │
 │                      Table, totals, CSV (generated locally)               │
 └───────────────────────────────────────────────────────────────────────────┘
        │ gRPC-web over HTTPS: tree state at birthday, compact blocks,
        ▼ full transactions by txid
   lightwalletd proxy (zjs.zec.rocks)
```

- **Viewing key, not a seed.** The user pastes a ZIP 316 Unified Full Viewing Key
  (`uview1…` mainnet, `uviewtest1…` testnet). It can see but never spend. Incoming-only keys
  (`uivk…`) are rejected because without the outgoing viewing key payments to others are
  invisible. The key lives only in the tab's memory and is erased after the scan.
- **WebZjs in the browser.** We use the [red-dev-inc fork](https://github.com/red-dev-inc/WebZjs)
  of WebZjs at branch `feat/nu7-portable-keys` (final NU7 librustzcash crates, Sapling,
  Orchard and Ironwood pools). It downloads compact blocks from lightwalletd and
  trial-decrypts them locally in a pool of web workers.
- **Our patch** ([`webzjs/ledger.patch`](webzjs/ledger.patch)), applied by
  [`scripts/build-webzjs.sh`](scripts/build-webzjs.sh):
  1. **Transaction enhancement** (`enhance_transactions`). Compact blocks carry neither
     memos nor what was paid to others, so a payment looks like "received <change>". After
     the scan we download each wallet transaction in full and decrypt every output with the
     UFVK (incoming and outgoing viewing keys). Outputs are summed as *incoming* (to our
     external addresses), *internal* (change) and *outgoing* (to others). If the wallet
     created change or outgoing outputs it funded the tx: outgoing > 0 → **expense** of the
     outgoing sum, otherwise **internal transfer**; the fee is then read from the
     transaction and attributed to us. Otherwise the tx is **income** with no fee. Text memos
     are kept as the payment purpose. We do not use WebZjs's own `tx_type`/`value`,
     which ignore spent inputs.
  2. **New consensus branch ids.** Testnet and mainnet already run an upgrade newer than
     the crates know (branch id `0x42e13092`). For parsing only, the patch replaces an
     unknown branch id in the v5 header with the one for that height, so decryption still
     works.
  3. **View-only build.** Sending, proving and proof verification are compiled out and the
     Sapling proving parameters are not bundled: the WASM is 5.8 MB instead of 58 MB, and
     this build cannot create a transaction even in principle.
  4. **No transparent address queries.** The transparent part of the UFVK is removed before
     import, so sync never sends the wallet's transparent addresses to the server.
- **Rows that could not be enhanced** (server error, unparsable tx) are kept from the
  compact scan and marked *incomplete* in the table instead of being silently wrong.

**What stays private / who learns what**

| Party | Learns | Does not learn |
|---|---|---|
| This website (static files on Netlify) | that someone loaded the page. No backend, no analytics; prices come from a file shipped with the site (`public/prices/zec-daily.json`) | key, addresses, amounts, dates |
| lightwalletd proxy (`zjs.zec.rocks`) | your IP; the birthday height (tree state request) and the scanned range; **which txids are yours** (full-transaction downloads) | key, amounts, memos, counterparties, transparent addresses |
| Your browser storage | cached prices and the UI language | the key, transactions, your category edits (memory only) |
| Anyone you give the CSV | full history with txids, amounts and memos | |

The Content-Security-Policy (`vite.config.ts`) allows network connections only to the page
itself and `https://zjs.zec.rocks`, so even a bug cannot send the key elsewhere: check it in
DevTools → Network. Anyone holding a UFVK sees the complete history of that account,
incoming and outgoing, including future transactions; give it only to people you would show
your bank statement to. Use Tor or a VPN if you do not want the lightwalletd operator to link
your txids to your IP.

## 4. Installation

```bash
git clone https://github.com/Nazarbek01/BAN-team-Zcash.git
cd BAN-team-Zcash
npm install
```

Real scanning needs the WASM build of WebZjs in `public/webzjs/` (sample mode works without it):

```bash
rustup toolchain install nightly-2025-06-15 --component rust-src --target wasm32-unknown-unknown
cargo install wasm-pack
./scripts/build-webzjs.sh     # 15-40 min the first time
```

## 5. Running

```bash
npm run dev        # http://localhost:5173
npm run build && npm run preview   # production build with CSP
```

The page must be served with `Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp` (WebZjs uses threads). `vite.config.ts` and
`netlify.toml` already set them.

## 6. Testing (expected results)

```bash
npm test
```
Expected: all ledger tests pass (classification, running balance, USD per day, overrides,
CSV quoting / formula-injection protection).

**Manual, sample data:** click *Try with sample data*. Expected totals:
Income **7.55 ZEC**, Expenses **2.35 ZEC**, Fees **0.0007 ZEC**, Net **5.1993 ZEC**,
9 rows, 3 months (Oct, Nov, Dec 2026).

**Manual, real wallet:** _TODO: testnet viewing key + birthday + the exact rows expected._

## 7. Limitations

- **lightwalletd sees your txids and IP.** Enhancement downloads every wallet transaction by
  txid; there is no private-retrieval option yet. Every visit rescans, so repeated visits
  from one IP repeat the same birthday and txids and can be linked.
- **Transparent funds are not covered.** The transparent part of the key is dropped (see §3),
  so transparent-only transactions are not listed and shielding from a transparent address
  shows only its shielded side. Mark such rows by hand if needed.
- **Fees** are shown only for transactions this wallet paid. If a transaction also spent
  transparent inputs, its fee cannot be computed from the shielded data and is shown as
  unknown.
- **Incomplete rows.** If the full transaction cannot be downloaded or parsed, the row keeps
  the compact-scan view (amount may be the change, no memo) and is marked *incomplete*.
- **Future network upgrades.** The WebZjs crates know upgrades up to NU7. Newer
  transactions are parsed with a branch-id substitution (§3); a future change to the
  transaction format would need a WebZjs update.
- **No real progress percentage.** WebZjs `sync()` holds the wallet until it finishes, so the
  UI shows elapsed time, not a percentage. Cancel stops waiting for the result; the
  scan itself finishes in the background.
- **Scan time** grows with the number of blocks since the birthday: enter the real wallet
  birthday, not an old height. A birthday later than the first transaction silently misses
  earlier ones.
- **Nothing is cached.** Reloading the page means a full rescan.
- **CSP needs `'unsafe-eval'`**: `wasm_thread` inside WebZjs calls `eval("self")` to detect
  workers. `connect-src` still limits where data can go.
- **Prices** are daily closes (UTC) from a snapshot bundled with the site (ZEC/USD from Kraken, USD/KZT from the National Bank of Kazakhstan via Frankfurter), refreshed with `node src/ledger/update-prices.mjs` before deploy. Transactions after the snapshot date have no fiat value until it is refreshed.

## 8. Demo links

- Live site: _TODO_
- Video (≤ 3 min): _TODO_
- Telegram submission post: _TODO_

---

### Credits and AI usage

- [WebZjs](https://github.com/ChainSafe/WebZjs) by ChainSafe and the
  [red-dev-inc fork](https://github.com/red-dev-inc/WebZjs) (MIT / Apache-2.0),
  [librustzcash](https://github.com/zcash/librustzcash).
- Code was written with AI assistants (Claude, ChatGPT) under the team's direction; every
  module owner reviewed and can explain their part. _TODO: details per module._

License: MIT.
