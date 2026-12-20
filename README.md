# Zcash Ledger

**Private books for shielded money.** Give your accountant a key that can see but never
spend. Zcash Ledger turns a Zcash viewing key into real books in your browser: income,
expenses, fees and internal transfers (change is never income), the fiat value on the day of
each payment, the memo as the invoice reference, monthly totals, a tax summary, and CSV /
Excel export. The key never leaves the browser tab.

Built during **Zcash Build Weekend 2026** (Dec 19–20), category **I. Payments, Finance &
Commerce**. Licence: [MIT](LICENSE).

| | |
|---|---|
| **Live site** | https://ban-team-zcash.netlify.app |
| **Network of the demo** | **Zcash testnet** (TAZ). The app also scans mainnet keys. |
| **Video (≤ 3 min)** | _added at submission_ |
| **Verify in 2 minutes** | Open the live site → paste the test viewing key from §6 → birthday `4761683` → *Scan privately*. The five rows and totals must equal the table in §6 to the zatoshi. Open DevTools → Network: the only host contacted besides the site is `zjs.zec.rocks`, and the key is in no request. |

> **Demo mode is labelled.** *Try sample data* loads an invented design studio with
> illustrative prices, entirely offline. The page shows a "Demo mode: sample data" banner
> and exported files are named `…-SAMPLE`. Everything else on the page is the real scanner
> working on real chain data.

---

## 1. Team

| Name | Role | What they built |
|---|---|---|
| **Bekarys** | Chain scanning / WASM | WebZjs WASM build, viewing-key sync, transaction enhancement patch, transparent-part stripping |
| **Arsen** | UI | Web interface, scan states, sample mode, backup WASM build |
| **Erhan** | Ledger, tests, CSV, video | Income / expense / fee classification, price snapshots, CSV, tax summary, unit tests, demo video |
| **Nazar** | Captain | Test wallet and expected results, integration, currency picker and Excel export, deployment, README, submission |

## 2. Project description

**Problem.** A freelancer or small business paid in shielded ZEC still has to keep books and
file taxes. Wallets show a balance and a list of transfers, not a ledger: change outputs look
like movements, memos are hidden, and there are no fiat values on the day of payment. Today
that means screenshots and hand-made spreadsheets, or giving up privacy.

**Who it is for.** Shielded ZEC earners (our story: a freelancer in Kazakhstan paid in ZEC)
and their accountants. Also any Zcash wallet team that wants "export for my accountant":
the ledger accepts any wallet's viewing key, and a documented JSON format (§5).

**How it works.**
1. The owner pastes a **Unified Full Viewing Key** (can see, cannot spend) and the wallet
   birthday height.
2. The browser scans the chain with WebZjs (librustzcash compiled to WASM) through a public
   lightwalletd gRPC-web proxy, then downloads and decrypts the wallet's full transactions to
   recover memos, outgoing payments and fees.
3. The ledger classifies every transaction as **income**, **expense** or **internal transfer**
   (change, pool migration, shielding), keeps the **fee** separately, and prices each row in
   **USD plus one of 11 currencies** (USD, KZT, EUR, GBP, RUB, UAH, TRY, INR, BRL, CNY, JPY)
   at the rate of that UTC day.
4. The user sees totals, a journal with running balance and block height, a monthly table and
   a tax summary; can filter by period, fix a category by hand (e.g. a refund), and download
   CSV or a formatted Excel file, or print to PDF.

What existed before the weekend: nothing of this repository. The first commit is
Dec 19 2026, 12:34 (UTC+5), after the start. We build on existing open source:
[WebZjs](https://github.com/ChainSafe/WebZjs) (red-dev-inc fork) and librustzcash, see Credits.

## 3. Zcash integration

```
 Your browser (nothing below leaves this tab except the arrows to lightwalletd)
 ┌───────────────────────────────────────────────────────────────────────────┐
 │ viewing key (UFVK) ──► WebZjs (librustzcash → WASM, worker threads)       │
 │                         1. sync: compact blocks, trial decryption         │
 │                         2. enhance: full tx, decrypt with IVK + OVK       │
 │                                    │ RawTx[] (kind, amount, fee, memo)     │
 │                                    ▼                                       │
 │                      Ledger: income / expense / fee / internal, fiat/day  │
 │                                    ▼                                       │
 │                      Table, totals, CSV / Excel (generated locally)       │
 └───────────────────────────────────────────────────────────────────────────┘
        │ gRPC-web over HTTPS: tree state at birthday, compact blocks,
        ▼ full transactions by txid
   lightwalletd proxy (zjs.zec.rocks)
```

**Tools and protocols.** ZIP 316 Unified Full Viewing Keys (`uview1…` mainnet,
`uviewtest1…` testnet); [WebZjs](https://github.com/red-dev-inc/WebZjs) fork at branch
`feat/nu7-portable-keys` (NU7 librustzcash crates: Sapling, Orchard, Ironwood pools);
lightwalletd compact block protocol over gRPC-web; memos (ZIP 302).

**Our patch** ([`webzjs/ledger.patch`](webzjs/ledger.patch), built by
[`scripts/build-webzjs.sh`](scripts/build-webzjs.sh)):
1. **Transaction enhancement** (`enhance_transactions`). Compact blocks carry neither memos
   nor what was paid to others, so a payment looks like "received <change>". After the scan
   we download each wallet transaction in full and decrypt every output with the incoming and
   outgoing viewing keys. Outputs are summed as *incoming* (our external addresses),
   *internal* (change) and *outgoing* (to others). If the wallet funded the transaction,
   outgoing > 0 means **expense** of the outgoing sum, otherwise **internal transfer**, and
   the fee is attributed to us. Otherwise it is **income** with no fee. We do not use WebZjs's
   own `tx_type`/`value`, which ignore spent inputs.
2. **New consensus branch ids.** Testnet already runs an upgrade newer than the crates know
   (branch id `0x42e13092`). For parsing only, the patch replaces an unknown branch id in the
   v5 header with the one for that height, so decryption still works.
3. **View-only build.** Sending, proving and proof verification are compiled out and the
   Sapling parameters are not bundled: the WASM is 5.8 MB instead of 58 MB and cannot create a
   transaction even in principle.
4. **No transparent address queries.** The transparent part of the UFVK is removed before
   import, so sync never sends the wallet's transparent addresses to the server.

**What Zcash guarantees** (protocol): shielded amounts, addresses and memos are encrypted on
chain; a full viewing key can decrypt them but cannot authorise a spend; an incoming viewing
key alone cannot see outgoing payments (so we reject `uivk…` keys).

**What our app guarantees** (implementation, verifiable in the code and in DevTools):
- the key exists only in the tab's memory, is never stored or logged, and is erased from the
  field after the scan; spending keys and seed phrases are refused;
- the Content-Security-Policy ([`vite.config.ts`](vite.config.ts), `netlify.toml`) allows
  connections only to the site itself and `https://zjs.zec.rocks`, so even a bug cannot send
  the key elsewhere;
- prices and exchange rates are static files shipped with the site, so no price service
  learns your dates or amounts;
- untrusted text (memos, errors) is rendered as text, and CSV/Excel cells are protected
  against formula injection;
- rows that could not be enhanced are marked *incomplete*, never silently wrong.

**Who learns what**

| Party | Learns | Does not learn |
|---|---|---|
| This website (static files on Netlify) | that someone loaded the page. No backend, no analytics | key, addresses, amounts, dates |
| lightwalletd proxy (`zjs.zec.rocks`) | your IP; the birthday height and scanned range; **which txids are yours** (full-transaction downloads) | key, amounts, memos, counterparties, transparent addresses |
| Your browser storage | UI language, chosen currency, cached price files | the key, transactions, your category edits (memory only) |
| Anyone you give the CSV / Excel | full history with txids, amounts and memos | |

Anyone holding a UFVK sees the complete history of that account, including future
transactions: give it only to someone you would show your bank statement to. Use Tor or a VPN
if you do not want the lightwalletd operator to link your txids to your IP.

## 4. Installation

Prerequisites: Node.js 20+ and npm. For the scanner build only: Rust nightly and wasm-pack.

Dependencies: none at runtime besides the bundled WebZjs WASM (no framework); dev
dependencies are Vite, TypeScript and Vitest (`package.json`).

```bash
git clone https://github.com/Nazarbek01/BAN-team-Zcash.git
cd BAN-team-Zcash
npm install
```

The WebZjs WASM is committed in `public/webzjs/`. To rebuild it (Chain owner only):

```bash
rustup toolchain install nightly-2025-06-15 --component rust-src --target wasm32-unknown-unknown
cargo install wasm-pack
./scripts/build-webzjs.sh     # 15-40 min the first time, see docs/BUILD-WASM.md
```

## 5. Running the project

```bash
npm run dev                         # http://localhost:5173
npm run build && npm run preview    # production build with the CSP
```

Configuration: none required. The page must be served with
`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`
(WebZjs uses threads); `vite.config.ts` and `netlify.toml` set them. Deploy anywhere that can
set these headers (we use Netlify; GitHub Pages cannot).

Refresh the price snapshots before a deploy (adds the newest days):

```bash
node src/ledger/update-prices.mjs   # ZEC/USD and ZEC/KZT
node src/ledger/update-fx.mjs       # USD → other currencies (Frankfurter)
```

**Import without a key (for wallet integrations).** *Load JSON file* accepts an array of
`RawTx` objects (or `{ "transactions": [...] }`), validated row by row:

```json
[{ "txid": "<64 hex>", "kind": "received", "amountZat": 12500000, "feeZat": null,
   "height": 4761793, "timestamp": 1766130000, "memo": "Invoice 42",
   "pool": "orchard", "status": "confirmed", "complete": true }]
```

`kind`: `received` | `sent` | `internal`; `amountZat` ≥ 0 excluding fee and change;
`feeZat`: only when this wallet paid it, else `null`; `pool`: `orchard` | `sapling` |
`transparent` | `ironwood` | `mixed` | `unknown`; `status`: `confirmed` | `pending` |
`expired`; `height`, `timestamp` (Unix seconds) and `memo` may be `null`. Full contract:
[`src/types.ts`](src/types.ts).

## 6. Testing

```bash
npm test          # 96 unit tests: classification, running balance, fiat per day,
                  # overrides, CSV/Excel, formula injection, key checks, expected wallet
npm run build     # typecheck + production build
```

**Real wallet (testnet).** Viewing key: _test UFVK, published at submission_ ·
Birthday **4761683** · Network testnet. Expected rows (from
[`fixtures/expected.md`](fixtures/expected.md)), all in the Ironwood pool:

| Block | Category | Amount (TAZ) | Fee | Memo | Balance after |
|---|---|---|---|---|---|
| 4761793 | Income | +0.12500000 | — | _(none)_ | 0.12500000 |
| 4761796 | Expense | −0.02500000 | 0.00002000 | Оплата за дизайн (“payment for design”) | 0.09998000 |
| 4761800 | Expense | −0.01500000 | 0.00002000 | Аренда (“rent”) | 0.08496000 |
| 4761801 | Income | +0.01000000 | — | Оплата от клиента (“payment from client”) | 0.09496000 |
| 4761802 | Internal transfer | no balance change (moved 0.005 to itself) | 0.00002000 | Перевод себе (“transfer to self”) | 0.09494000 |

Totals: Income **0.135**, Expenses **0.04**, Fees **0.00006**, Net result **0.09494** = the
wallet balance. Change from the two payments and the self-transfer is never income; fees
appear only on the three transactions this wallet sent. Testnet TAZ has no market price: the
page says so and uses the ZEC rate for illustration only.

**Demo mode (offline).** *Try sample data* → Income **7.55 ZEC**, Expenses **2.15 ZEC**,
Fees **0.0006 ZEC**, Total **+5.3994 ZEC**, 9 rows over Oct–Dec 2026. One of them is pending and
undated: it is listed (and exported) but not counted in the totals until it confirms.

## 7. Project limitations

Incomplete features:
- **Fiat rates start on 29 Dec 2024.** Older transactions show "—" instead of a fiat value.
  Rates are daily closes (UTC) from a bundled snapshot (ZEC/USD Kraken; USD/KZT National Bank
  of Kazakhstan; other currencies Frankfurter, weekends reuse the last rate); days after the
  last refresh have no value until the snapshot is refreshed (§5).
- **Transparent funds are not covered.** The transparent part of the key is dropped (§3), so
  transparent-only transactions are not listed and shielding from a transparent address shows
  only its shielded side. Mark such rows by hand if needed.
- **Nothing is cached.** Reloading the page means a full rescan; no real progress
  percentage (WebZjs `sync()` holds the wallet until done, the UI shows elapsed time).
- **CSV has no fee-in-fiat column** (kept stable for integrations); the Excel file has it.

Known issues:
- **lightwalletd sees your txids and IP** (enhancement downloads each wallet transaction);
  repeated visits from one IP can be linked.
- **Fees** are known only for transactions this wallet paid; with transparent inputs the fee
  cannot be computed from shielded data and is shown as unknown.
- **Incomplete rows**: if a full transaction cannot be downloaded or parsed, the row keeps
  the compact-scan view and is marked *incomplete*.
- **A late birthday misses earlier income.** The page warns when the running balance goes
  below zero; a birthday above the chain tip gets its own error.
- **Future network upgrades** beyond the branch-id substitution (§3) need a WebZjs update.
- **CSP needs `'unsafe-eval'`**: `wasm_thread` in WebZjs calls `eval("self")`; `connect-src`
  still limits where data can go. The browser console shows harmless deprecation warnings
  from `wasm-bindgen-rayon` during a scan.
- Very large JSON imports (tens of thousands of rows) are slow.

## 8. Demo links

- Live site: https://ban-team-zcash.netlify.app
- Video (≤ 3 min) and Telegram submission post: _added at submission_

---

### Credits

- [WebZjs](https://github.com/ChainSafe/WebZjs) by ChainSafe and the
  [red-dev-inc fork](https://github.com/red-dev-inc/WebZjs) (MIT / Apache-2.0),
  [librustzcash](https://github.com/zcash/librustzcash) by the Zcash developers.
- Public lightwalletd gRPC-web proxy `zjs.zec.rocks`; exchange rates from Kraken, the National
  Bank of Kazakhstan and [Frankfurter](https://frankfurter.dev).

### AI usage disclosure

Most code and text in this repository were written with AI assistants under the team's
direction, and every module owner reviewed and can explain their part:

| Module | Files | Assistant |
|---|---|---|
| Chain / WASM (Bekarys) | `src/chain/**`, `webzjs/ledger.patch`, `scripts/` | Claude (Anthropic) |
| Ledger, tests, CSV, prices (Erhan) | `src/ledger/**`, `src/chain/import.ts`, `public/prices/` | ChatGPT (OpenAI) and Claude |
| UI (Arsen) | `index.html`, `src/main.ts`, `src/ui/**`, `src/style.css` | Claude |
| Integration, currency/Excel, deploy, docs (Nazar) | `src/ui/currency*.ts`, `src/ledger/xlsx.ts`, `README.md`, `docs/`, `netlify.toml` | Claude |

Humans chose the product, ran the testnet wallet and wrote `fixtures/expected.md` by hand,
reviewed every pull request and checked the scan result against it.

### Licence

[MIT](LICENSE) © 2026 BAN team.
