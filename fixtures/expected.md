# Expected result for the team test wallet (testnet)

Network: **testnet**, lightwalletd `https://zjs.zec.rocks/testnet`.
Birthday: **4761683**. Viewing key: shared in the team chat (not in git until the captain
agrees to publish it for judges). All notes are in the **Ironwood** pool.

| Block | Category | Amount ZEC (TAZ) | Fee | Memo | Balance after |
|---|---|---|---|---|---|
| 4761793 | Income | +0.12500000 | — | _(none)_ | 0.12500000 |
| 4761796 | Expense | −0.02500000 | 0.00002000 | Оплата за дизайн (“payment for design”) | 0.09998000 |
| 4761800 | Expense | −0.01500000 | 0.00002000 | Аренда (“rent”) | 0.08496000 |
| 4761801 | Income | +0.01000000 | — | Оплата от клиента (“payment from client”) | 0.09496000 |
| 4761802 | Internal transfer | 0.00000000 (moved 0.005) | 0.00002000 | Перевод себе (“transfer to self”) | 0.09494000 |

Totals: Income **0.135**, Expenses **0.04**, Fees **0.00006**, Net **0.09494** = final balance.

Checks a judge can make:
- Change from the two payments and the self-transfer is **never** shown as income.
- Fees appear only on the three transactions this wallet sent.
- Final balance equals the wallet's balance (0.09494 TAZ).

## What the scanner returns without enhancement (bug guard)
Compact-block scanning alone reports every row as *Received* with the change amount
(e.g. 4761796 → +0.09998). If you see that, `enhance_transactions()` did not run.
