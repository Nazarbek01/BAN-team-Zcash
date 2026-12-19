# Роль D: Капитан (кошелёк, интеграция, деплой, сдача)

Назад: [[00-Index]] · Кто: Назар · Ветка: `feat/docs`
Файлы: `README.md`, `docs/**`, `notes/**`, `PLAN.md`, `AGENTS.md`, `CLAUDE.md`, `src/types.ts`, `package.json`, `vite.config.ts`, `.github/`, `netlify.toml`, `fixtures/`, `LICENSE`.

Ноутбук слабый, поэтому ничего не компилируем локально: деплой собирает Netlify, сборку WASM делают Бека и Арсен.

## Первое дело (сб)
1. **12:30**: начать покупку ZEC (~0.2) для нового тестового кошелька. Не пришёл к 15:00 → testnet faucet.
2. **До 14:00**: смержить каркас и этот план в `main`, у всех `npm run dev`. Добавить KZT в `PriceTable` и заморозить `src/types.ts`.
3. **До 16:00**: деплой на Netlify, проверить COOP/COEP, CSP (`'wasm-unsafe-eval'`, `worker-src`, `connect-src` = прокси + API цен) и CORS прокси с этого домена.
4. **До 17:00**: кошелёк (Zodl; если нет экспорта UFVK, то Zingo / YWallet), ≥ 3 tx с мемо: входящий, исходящий со сдачей, перевод себе. Записать birthday. Seed офлайн, **не в репо и не в чате**. Пополнять с одноразового источника. Написать `fixtures/expected.md` (type, amount, fee, memo, pool) и `fixtures/testwallet.json`. UFVK отдать A и C.
5. **До 20:00**: репо публичное, все в Luma, email и номер +7 собраны, текст «Project challenge» ([[Submission]]).

## Дальше
- Интеграции (сб 19:00, 23:00, вс 10:00, 12:00), ревью PR от A.
- README по [[Submission]], AI usage по файлам, Credits.
- Вс: 18:00 видео в Telegram → 18:15 ссылка в README, коммит, хеш → форма до 20:00.
- Перед сдачей просмотреть историю git на seed и ключи.

## Готово, когда
- Чеклист `PLAN.md` §11 закрыт.
