#!/usr/bin/env bash
# Builds the WebZjs wallet (librustzcash -> WASM) with the Zcash Ledger patch and
# copies it to public/webzjs/, where the app loads it from as plain ES modules
# (no-bundler feature: workers are started from import.meta.url, Vite does not touch it).
#
# Needs: git, rustup, clang (for some crypto crates), ~10 GB disk, 15-40 min first time.
#   rustup toolchain install nightly-2025-06-15 --component rust-src --target wasm32-unknown-unknown
#   cargo install wasm-pack
#
# Upstream: red-dev-inc/WebZjs (maintained fork of ChainSafe/WebZjs with NU6.3 / Ironwood / NU7).
set -euo pipefail

REPO=https://github.com/red-dev-inc/WebZjs.git
# Branch feat/nu7-portable-keys, 2026-11-12. NU7 is live (mainnet 3,543,405, testnet 4,465,026);
# main (317d790, librustzcash 0a2c6d1a) has no NU7 activation height and cannot parse NU7 blocks/txs.
COMMIT=9ad0a589f65e767c34334a2992c76bd9c07c2e68
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${WEBZJS_WORKDIR:-$ROOT/.webzjs-build}"

if [ ! -d "$WORK/.git" ]; then
  git clone "$REPO" "$WORK"
fi
cd "$WORK"
git fetch --quiet origin
git checkout --quiet --force "$COMMIT"
git apply "$ROOT/webzjs/ledger.patch"

(
  cd crates/webzjs-wallet
  wasm-pack build -t web --release --scope zcashcommunitygrants \
    --out-dir ../../packages/webzjs-wallet \
    --no-default-features --features="wasm wasm-parallel no-bundler" \
    -Z build-std="panic_abort,std"
)

rm -rf "$ROOT/public/webzjs"
mkdir -p "$ROOT/public/webzjs"
cp -R packages/webzjs-wallet/. "$ROOT/public/webzjs/"
rm -f "$ROOT/public/webzjs/.gitignore" "$ROOT/public/webzjs/package.json" "$ROOT/public/webzjs/README.md"
echo "Done: $(du -sh "$ROOT/public/webzjs" | cut -f1) in public/webzjs/"
