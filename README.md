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

## 3. Zcash integration

- **Viewing keys (ZIP 316 Unified Full Viewing Key).** The user gives a UFVK, not a seed.
  It can see but never spend.
- **WebZjs** (librustzcash compiled to WebAssembly, [red-dev-inc fork](https://github.com/red-dev-inc/WebZjs)
  with NU6.3 / Ironwood support) runs in a web worker pool in the page. It downloads
  compact blocks from a public **lightwalletd** server over gRPC-web and trial-decrypts
  them locally (Sapling, Orchard, Ironwood).
- **Our patch** ([webzjs/ledger.patch](webzjs/ledger.patch)) adds transaction
  *enhancement*: compact blocks do not contain memos or outgoing payments, so after the
  scan we fetch each wallet transaction in full and decrypt it with the incoming and
  outgoing viewing keys. This recovers memos, amounts paid to others, and fees.

**What stays private / who can access what**

| Party | Learns | Does not learn |
|---|---|---|
| This website (static files) | nothing: no backend, no analytics. Prices come from a static file shipped with the site (`public/prices/zec-daily.json`), so no price service is contacted | key, addresses, amounts, dates |
| lightwalletd server (`zjs.zec.rocks`) | your IP; which block range you scanned (≈ wallet birthday); **which txids are yours** (full-tx downloads) | key, amounts, memos, counterparties |
| Your browser storage | cached prices, your manual category changes | the key (never stored) |
| Anyone you give the CSV | full history with txids and amounts | |

Anyone holding a UFVK sees the complete history of that account, incoming and outgoing.
Give it only to people you would show your bank statement to. Use Tor / a VPN if you do
not want the lightwalletd operator to link txids to your IP.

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

- Transparent-only transactions are not shown; shielding from a transparent address may
  appear as income (mark it *Internal transfer* by hand).
- First scan of an old wallet is slow: enter a recent birthday height.
- The wallet is kept in memory only; reloading the page rescans.
- Fees are shown only for transactions this wallet paid.
- Prices are daily closes (UTC) from a snapshot bundled with the site (ZEC/USD from Kraken, USD/KZT from the National Bank of Kazakhstan via Frankfurter), refreshed with `node src/ledger/update-prices.mjs` before deploy. Transactions after the snapshot date have no fiat value until it is refreshed.
- _TODO: NU7 compatibility notes after testing on mainnet._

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
