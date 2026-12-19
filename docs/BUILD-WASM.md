# Сборка WebZjs (WASM) на MacBook — инструкция для роли A (Бека; запасной — Арсен)

Время: ~15 мин установка + 15–40 мин первая сборка. Нужно ~10 ГБ свободного места.
Лучше на MacBook Air M5 (Apple Silicon собирает Rust быстро). На Windows не собирать.

## 1. Установить инструменты (один раз)

```bash
xcode-select --install                     # компилятор clang от Apple (если ещё нет)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustup toolchain install nightly-2025-06-15 --component rust-src --target wasm32-unknown-unknown
cargo install wasm-pack
brew install llvm   # если сборка ругается на clang/wasm32 (см. ниже)
```

## 2. Собрать

```bash
git clone https://github.com/Nazarbek01/BAN-team-Zcash.git
cd BAN-team-Zcash
git checkout claude/project-thread-nfppuo     # или main, когда смержим
# Готовая сборка уже лежит в public/webzjs (PR 1). Пересобирать нужно, только если меняется патч.
./scripts/build-webzjs.sh
```

Скрипт скачает форк red-dev-inc/WebZjs, наложит наш патч `webzjs/ledger.patch`
(загрузка полных транзакций: memo, исходящие платежи, комиссии) поверх ветки
`feat/nu7-portable-keys` (коммит 9ad0a58, поддержка NU7) и положит результат в
`public/webzjs/`.

## 3. Проверить

```bash
npm install
npm run dev     # открыть http://localhost:5173, вставить тестовый UFVK + birthday
```

## 4. Отправить результат команде

```bash
git checkout -b feat/chain
git add public/webzjs
git commit -m "Add prebuilt WebZjs WASM"
git push -u origin feat/chain
```

## Если сборка упала

- `error: linking with ... clang` / `unable to create target wasm32`: Apple clang не умеет wasm32.
  Запустить так: `export CC_wasm32_unknown_unknown=$(brew --prefix llvm)/bin/clang AR_wasm32_unknown_unknown=$(brew --prefix llvm)/bin/llvm-ar` и повторить.
- Ошибка компиляции в `bindgen/wallet.rs` или `transaction_history.rs`: это наш патч.
  Скопируйте **весь** текст ошибки в чат проекта — Claude исправит патч.
- `git apply` не применился: удалите папку `.webzjs-build/` и запустите снова.

## Промпт для вашего Claude Code
> Прочитай AGENTS.md и docs/BUILD-WASM.md. Выполни шаги 1–3 на этом Mac. Если сборка Rust
> падает на нашем патче (webzjs/ledger.patch), исправь код в .webzjs-build, затем обнови
> патч командой `cd .webzjs-build && git diff > ../webzjs/ledger.patch`. Не трогай другие файлы.
