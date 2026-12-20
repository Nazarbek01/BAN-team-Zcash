# Building WebZjs (WASM)

A prebuilt WebZjs is already committed in `public/webzjs/`. Rebuild it only if you change
`webzjs/ledger.patch`.

Time: about 15 min to install the tools plus 15–40 min for the first build. You need about 10 GB of free
disk space. A Mac with Apple Silicon or a Linux machine works best.

## 1. Install the tools (once)

```bash
xcode-select --install                     # Apple clang (macOS only)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustup toolchain install nightly-2025-06-15 --component rust-src --target wasm32-unknown-unknown
cargo install wasm-pack
brew install llvm   # if the build fails on clang/wasm32 (see below)
```

## 2. Build

```bash
git clone https://github.com/Nazarbek01/BAN-team-Zcash.git
cd BAN-team-Zcash
./scripts/build-webzjs.sh
```

The script downloads the red-dev-inc/WebZjs fork at branch `feat/nu7-portable-keys`
(commit 9ad0a58, NU7 support), applies our patch `webzjs/ledger.patch` (full-transaction
download for memos, outgoing payments and fees; transparent part of the key removed) and
writes the result to `public/webzjs/`.

## 3. Check

```bash
npm install
npm run dev     # open http://localhost:5173, paste the test UFVK and birthday
npm test
```

## If the build fails

- `error: linking with ... clang` / `unable to create target wasm32`: Apple clang cannot target wasm32.
  Run `export CC_wasm32_unknown_unknown=$(brew --prefix llvm)/bin/clang AR_wasm32_unknown_unknown=$(brew --prefix llvm)/bin/llvm-ar` and try again.
- A compile error in `bindgen/wallet.rs` or `transaction_history.rs` comes from our patch.
  Fix the code in `.webzjs-build/`, then refresh the patch: `cd .webzjs-build && git diff > ../webzjs/ledger.patch`.
- `git apply` failed: delete the `.webzjs-build/` folder and run the script again.
