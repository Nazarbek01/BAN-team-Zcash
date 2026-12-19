# Роль A: Chain / сканер

Назад: [[00-Index]] · Кто: _______ (Claude Opus 5.5) · Ветка: `feat/chain`
Файлы: `src/chain/webzjs.ts`, `src/chain/index.ts`, `src/chain/config.ts`, `webzjs/ledger.patch`, `scripts/build-webzjs.sh`, `public/webzjs/`.
Кого брать: того, кто на MacBook Air M5 (инструкция `docs/BUILD-WASM.md`, там же промпт для Claude Code), лучше с опытом Rust.

## Первое дело (сб)
1. **13:00**: по коду проверить, знает ли закреплённая версия librustzcash в форке red-dev параметры NU7. Нет → искать новее форк/PR, иначе testnet. Сборка для этого не нужна.
2. **До 15:30**: `./scripts/build-webzjs.sh` на своей машине (Rust nightly, wasm-pack, `add-worker-module.sh`). Собрано или ошибка в чате. C собирает параллельно.

## Дальше
- **19:00 go/no-go 1**: простой sync тестового кошелька (суммы, без мемо). Сразу записать экран для видео.
- 18:00–19:00: подключить `ImportScanner` (B) в `getScanner()`.
- Патч уже считает исходящие по выходам «чужим/себе» (`PLAN.md` §6). Проверить на тестовом кошельке; tx без загрузки полной транзакции помечать неполными.
- Загрузка полных tx (`transaction_data_requests` → `GetTransaction` → `decrypt_and_store_transaction`): мемо, исходящие, комиссии. **Вс 10:00 go/no-go 2**, иначе в Limitations.
- Прогресс: опрос `get_wallet_summary()` раз в 2 с. История с пагинацией.
- Не вызывать `detect_birthday_from_transparent_address`.
- После freeze: README разделы 3 (Zcash integration) и 7 (Limitations).

## Готово, когда
- `RawTx[]` с тестового кошелька совпадает с `fixtures/expected.md`.
- UFVK нигде не логируется и не сохраняется.
