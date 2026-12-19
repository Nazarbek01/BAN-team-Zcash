# Interfaces

Назад: [[00-Index]] · Источник правды: `src/types.ts` (владелец [[Role-D-Captain]]), заморожен сб 14:00. Контракт и правила классификации: `PLAN.md` §6.

## Почему не используем tx_type из WebZjs
В `bindgen/transaction_history.rs` value = полученные ноты − `sent_notes`, потраченные входы не учтены, fee не заполняется. Поэтому патч A (`webzjs/ledger.patch`) считает свои суммы: ноты на внешние адреса, сдачу, потраченные ноты, выходы чужим, комиссию. Из них `src/chain/webzjs.ts` выставляет `kind` и `amountZat` (правила в `PLAN.md` §6). Ledger получает уже готовый `RawTx`.

## Комиссия
Считаем, только если потрачены наши ноты (`spentZat > 0`). Без прозрачных входов: fee = сумма shielded valueBalance − сумма прозрачных выходов. С прозрачными входами нужны предыдущие выходы, иначе `null`.

## CSV
- UTF-8 с BOM, разделитель `,`, даты ISO 8601 UTC.
- Колонки: `date,type,amount_zec,fee_zec,price_usd,amount_usd,price_kzt,amount_kzt,memo,txid,height,pool,status,complete`.
- Экранирование кавычек и переводов строк, ячейки с `= + - @` в начале получают префикс `'`.

## Импорт (План Б)
JSON-массив `RawTx` как в `src/types.ts`. `ImportScanner` ([[Role-B-Ledger]]) проверяет поля и даёт понятную ошибку. Эталон: `fixtures/testwallet.json` ([[Role-D-Captain]]).

## Цены
`src/ledger/prices.ts` → `PriceTable` (`YYYY-MM-DD` → цена). KZT добавляет D в `src/types.ts` до заморозки в 14:00. Основной источник: `public/prices/zec-daily.json`. Онлайн-запрос только на фиксированный диапазон.

## Ожидаемые данные
`fixtures/expected.md`: каждая tx тестового кошелька с type, amount, fee, memo, pool.
