# Роль B: Ledger / учёт, импорт, цены (GPT Astra 6.3)

Назад: [[00-Index]] · Кто: Ерхан (ASUS ROG Strix, **GPT Astra 6.3**) · Ветка: `feat/ledger`
Файлы: `src/ledger/**` (`report.ts`, `csv.ts`, `prices.ts`, тесты), `src/chain/import.ts`, `public/prices/`.

Самый независимый модуль: чистые функции и тесты, без WASM и UI. Дай GPT: `AGENTS.md`, `PLAN.md`, этот файл, `notes/Interfaces.md`, `src/types.ts`, `src/chain/mock.ts`, `src/ledger/*`.

## Первое дело (сб, до 17:00)
1. Прочитать каркас `src/ledger/` (9 тестов уже зелёные). Добавить тесты: internal, `feeZat = null`, pending/expired, пустое мемо, большие суммы.
2. `csv.ts`: BOM, экранирование кавычек и переводов строк, защита от формул (`= + - @` → `'`), колонки из [[Interfaces]].

## Дальше
- **17:00–18:00**: `src/chain/import.ts` (`ImportScanner implements Scanner`): читает JSON `RawTx[]`, проверяет поля, понятная ошибка. Эталон `fixtures/testwallet.json` от D. Это План Б.
- **Вс утро**: `prices.ts` с USD и KZT. Основной источник `public/prices/zec-daily.json` (сделать файл и скрипт обновления), онлайн только фиксированный диапазон.
- Тест на `fixtures/expected.md`, когда D его выложит.
- После freeze: README раздел 6 (Testing), проверка сайта в чистом браузере.

## Готово, когда
- ≥ 10 тестов Vitest зелёные.
- Итоги на данных тестового кошелька совпадают с ожиданием.
