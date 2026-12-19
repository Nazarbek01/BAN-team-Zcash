# Роль A: Chain / сканер

Назад: [[00-Index]] · Кто: Бека (MacBook Air M5) · Ветка: `feat/chain`
Файлы: `src/chain/webzjs.ts`, `src/chain/index.ts`, `src/chain/config.ts`, `webzjs/ledger.patch`, `scripts/build-webzjs.sh`, `public/webzjs/`.
Инструкция сборки: `docs/BUILD-WASM.md` (там же промпт для Claude Code).

## Первое дело (сб)
1. ✓ NU7: форк `9ad0a58`, sync и enhance работают на свежих блоках.
2. ✓ WASM собран и закоммичен (PR 1).
3. **Теперь**: как только Назар даст UFVK тестового кошелька, проверить `RawTx[]` против `fixtures/expected.md` (суммы, типы, комиссии, мемо, пулы).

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
