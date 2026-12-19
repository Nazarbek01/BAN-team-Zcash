/**
 * All interface strings in ru / en. No UI text lives anywhere else.
 * Terms that stay untranslated: UFVK, ZEC, txid, CSV, JSON, Orchard, Sapling.
 * Placeholders: {name} is replaced by vars passed to t().
 */

export type Lang = 'ru' | 'en';
export const LANGS: Lang[] = ['ru', 'en'];
export const LANG_LABEL: Record<Lang, string> = { ru: 'RU', en: 'EN' };
const LOCALE: Record<Lang, string> = { ru: 'ru-RU', en: 'en-US' };

const en = {
  'meta.title': 'Zcash Ledger: books from a viewing key',
  'brand.tagline': 'Private books for shielded money',
  'lang.label': 'Interface language',

  'intro.eyebrow': 'For Zcash shielded wallets',
  'intro.chip.any': 'Any Zcash wallet',
  'intro.chip.ufvk': 'Unified viewing key',
  'intro.title': 'Accountant-ready books from a Zcash viewing key',
  'intro.lead': 'Income, expenses and fees, with change kept apart from real spending, the memo as payment purpose and the value in your currency on the day. Export to CSV for your accountant.',

  'key.label': 'Viewing key (UFVK)',
  'key.what': 'What is a UFVK?',
  'key.whatText': 'A Unified Full Viewing Key shows all incoming and outgoing payments of one wallet account, but it cannot spend money. In Zodl (formerly Zashi): ⋯ → Settings → Advanced Settings → Export Viewing Key. In YWallet look for “Export viewing key”.',
  'key.placeholder': 'uview1…',
  'key.show': 'Show',
  'key.hide': 'Hide',
  'key.showAria': 'Show the key',
  'key.hideAria': 'Hide the key',
  'key.hint': 'Starts with uview1 (mainnet) or uviewtest1 (testnet). It sees history but cannot spend. Never enter a seed phrase.',
  'privacy.line': 'Your key never leaves this device.',
  'privacy.how': 'How it works',
  'privacy.browser': 'Your browser',
  'privacy.browserText': 'Holds the key in memory, downloads blocks and decrypts them locally. Nothing is stored.',
  'privacy.server': 'Block server (lightwalletd)',
  'privacy.serverText': 'Sends blocks. Sees your IP, the birthday height and which transactions we download in full. Never sees the key or amounts.',
  'privacy.prices': 'Daily prices',
  'privacy.pricesText': 'Your browser loads the same price and exchange-rate files from this site for everyone.',
  'privacy.more': 'Full threat model in the README',
  'forget.button': 'Forget key',
  'forget.done': 'Key removed from this tab.',

  'birthday.label': 'Wallet birthday (block height)',
  'birthday.hint': 'The block height when the wallet was created. Scanning starts there, so use your real one.',
  'birthday.how': 'How do I find it?',
  'birthday.howText': 'Your wallet shows it next to the viewing key or in the backup info. If you are not sure, enter an earlier height: the scan takes longer but misses nothing. A height that is too late hides older payments.',
  'birthday.estimate': 'About {date}; payments before this date will not appear.',
  'calc.title': 'How it was counted',
  'calc.arrived': 'Reached the wallet',
  'calc.senderFee': 'The sender paid the network fee, so it is not in your books.',
  'calc.moved': 'Moved to itself',
  'calc.internal': 'Money moved between your own addresses or pools. Not income or expense; only the fee is a cost.',
  'calc.left': 'Left the wallet',
  'calc.inBooks': 'In the books',
  'calc.expense': 'Expense',
  'calc.booked': 'Amount',
  'calc.fee': 'Network fee',
  'calc.change': 'If the wallet spent a larger note, the rest came back as change. Change is your own money, so it is never counted as income.',
  'calc.wallets': 'Many wallets show {total}. In the books it is the expense {amount} and the fee {fee}.',
  'calc.rate': 'Rate on {date}: {usd}{local} per 1 ZEC.',
  'calc.noRate': 'No rate for {date} in the built-in price file.',
  'bh.intro': 'The birthday is the block height when the wallet was created. The scan starts there: too late hides older payments, too early only makes the scan longer. Pick one of three ways.',
  'bh.wallet.title': 'From your wallet app (most exact)',
  'bh.wallet.s1': 'Zodl (formerly Zashi): tap ⋯ at the top right, then Settings.',
  'bh.wallet.s2': 'Open Advanced Settings, then Zodl Recovery Phrase, and confirm with your phone lock. (Export Viewing Key on the same screen gives the key for the field above.)',
  'bh.wallet.s3': 'Under the words you see "Wallet Birthday Height". Copy only that number into the field above. Other wallets (Zingo, YWallet, Zkool) show it next to the seed backup or in wallet info.',
  'bh.wallet.warn': 'Never type the recovery words on any website, including this one. We only need the number.',
  'bh.explorer.title': 'From your first transaction',
  'bh.explorer.s1': 'In your wallet, open the oldest transaction in the history and copy its transaction ID.',
  'bh.explorer.s2': 'Paste it into a block explorer search box.',
  'bh.explorer.s3': 'The page shows the "Block" (height). Enter a number a little lower than that, for example minus 1000.',
  'bh.explorer.links': 'Explorers:',
  'bh.date.title': 'Only know the date?',
  'bh.date.text': 'Choose the day the wallet was created (or a bit earlier). We estimate the height from the date, one week earlier to be safe.',
  'bh.date.label': 'Wallet creation date',
  'bh.date.use': 'Use this height',
  'bh.date.result': 'Estimated height: {height}.',
  'bh.outro': 'Not sure? An earlier height is always safe: the scan just takes longer.',
  'bh.shot.menu': 'Zodl home screen: the ⋯ button',
  'bh.shot.settings': 'Zodl Settings: Advanced Settings',
  'bh.shot.advanced': 'Zodl Advanced Settings: Zodl Recovery Phrase and Export Viewing Key',
  'bh.mock.phrase': 'Recovery Phrase',
  'bh.mock.bdayLabel': 'Wallet Birthday Height',
  'bh.mock.tx': 'Transaction',
  'bh.mock.block': 'Block',
  'bh.mock.time': 'Time',
  'bh.mock.note': 'Screenshots: Zodl 3.23.0 on Android. The last screen is a drawing so that no recovery words are shown.',

  'sample.button': 'Try sample data',
  'scan.button': 'Scan privately',
  'scan.busy': 'Scanning…',
  'scan.busyPct': 'Scanning… {pct}%',
  'import.button': 'Load JSON file',
  'import.hint': 'No viewing key at hand? Load a RawTx JSON export (the format is in the README).',

  'err.prefix': 'Error:',
  'err.keyChars': 'This key has invalid characters or mixed case. Copy the entire UFVK again from your wallet.',
  'err.row': 'Check row {row}, field “{field}”. Correct the file and choose it again.',
  'err.period': 'Choose an end date on or after the start date.',
  'row.partial': 'Incomplete',
  'row.undated': 'Date unknown',
  'row.noRate': 'No {cur} rate',
  'totals.partial': 'Incomplete transactions ({n}). Amounts or memos may be missing. Rescan or check the source file.',
  'tax.title': 'Tax summary, {cur}',
  'tax.month': 'Monthly',
  'tax.year': 'Yearly',
  'tax.period': 'Period',
  'tax.count': 'Transactions',
  'tax.csv': 'Excel',
  'tax.pdf': 'Print / PDF',
  'tax.range': 'Confirmed transactions · {dates} UTC',
  'tax.excluded': 'Not in this summary: {n} (undated or not yet confirmed).',
  'tax.missing': 'No {cur} rate for {n}. Built-in daily rates cover 29 Dec 2024 to the last update; older days stay blank.',
  'tax.draft': 'Partial data. A dash marks a total that cannot be calculated reliably.',
  'tax.none': 'The summary needs confirmed transactions with a date.',
  'tax.rates': 'Kraken daily quote × USD/KZT from the National Bank of Kazakhstan (official feed or Frankfurter).',
  'price.provisional': 'Provisional rate',
  'price.provisionalNote': 'Provisional rate ({n}). Calculated using an open ZEC daily candle. Refresh the report after the price snapshot is updated.',
  'tax.fallback': 'Frankfurter reference rate used for {n}.',
  'tax.sample': 'Sample data · Illustrative rates.',
  'tax.net': 'Net after fees',
  'err.keyEmpty': 'Paste the viewing key. It starts with uview1 or uviewtest1.',
  'err.keyFormat': 'The key must start with uview1 or uviewtest1.',
  'err.keyIvk': 'This is an incoming viewing key (uivk). It cannot see outgoing payments. Export the full viewing key (uview1…).',
  'err.keySapling': 'This is an old Sapling key (zxview…). Export the unified viewing key (uview1…) from your wallet.',
  'err.keySpend': 'This looks like a spending key. Never paste it anywhere. Export the viewing key (uview1…) instead.',
  'err.keyShort': 'The key looks cut off. Copy it again in full.',
  'err.seed': 'This looks like a seed phrase. We cleared the field. Never enter a seed phrase on websites.',
  'err.bdEmpty': 'Enter the wallet birthday height. “How do I find it?” below shows where to look.',
  'err.bdNumber': 'The birthday must be a whole number of blocks, digits only.',
  'err.bdLow': 'The birthday cannot be below 419200 (the start of shielded Sapling payments).',
  'err.bdHigh': 'This height is in the future. The chain is now near {tip}.',

  'progress.title': 'Scanning the chain in your browser',
  'progress.long': 'This can take a few minutes. You can keep the tab open in the background.',
  'progress.cancel': 'Cancel',
  'progress.cancelled': 'Scan cancelled. The key was removed from memory; paste it again to start over.',
  'progress.prices': 'Loading daily rates…',
  'progress.init': 'Loading Zcash cryptography…',
  'progress.sync': 'Scanning {blocks} blocks…',
  'progress.syncTime': 'Scanning {blocks} blocks… {s} s',
  'progress.enhance': 'Downloading full transactions for memos and fees…',
  'progress.read': 'Reading history…',
  'progress.done': 'Found {n}',
  'progress.sample': 'Preparing sample data…',
  'progress.file': 'Reading the file…',

  'fail.title.network': 'The block server is not answering',
  'fail.do.network': 'Check your internet connection and press “Try again”. If it keeps failing, the public server may be down: try sample data.',
  'fail.title.wasm': 'The scanner is not installed on this site yet',
  'fail.do.wasm': 'Try sample data or load a JSON file instead.',
  'fail.title.isolation': 'The browser blocked the scanner',
  'fail.do.isolation': 'Open the site from the link in the README (it needs special security headers), then try again.',
  'fail.title.key': 'The wallet did not accept this key',
  'fail.do.key': 'Check that the key is a full viewing key for the right network and copy it again in full.',
  'fail.title.birthday': 'The birthday is above the current chain height',
  'fail.do.birthday': 'That block does not exist yet. Enter the block height when the wallet was created (or a bit earlier) and scan again.',
  'fail.title.import': 'This file cannot be read',
  'fail.do.import': 'Select a UTF-8 JSON file containing an array of wallet transactions.',
  'fail.title.generic': 'Something went wrong during the scan',
  'fail.do.generic': 'Press “Try again”. If it repeats, try sample data and tell us what happened.',
  'fail.keyErased': 'For safety the key was removed from the field: paste it again before trying.',
  'fail.details': 'Technical details',
  'fail.retry': 'Try again',

  'res.source.sample': 'Source: sample data',
  'res.source.webzjs': 'Source: chain scan ({net})',
  'res.source.import': 'Source: file {file}',
  'res.keyErased': 'The key was removed from memory after the scan.',
  'res.new': 'New scan',
  'net.main': 'mainnet',
  'net.test': 'testnet',
  'sample.banner': 'Demo mode: sample data.',
  'sample.bannerText': 'An invented design studio with illustrative prices. Paste a real viewing key to see your own books.',

  'totals.title': 'Totals for the period',
  'income': 'Income',
  'expense': 'Expense',
  'expenses': 'Expenses',
  'fee': 'Fee',
  'fees': 'Fees',
  'transfer': 'Internal transfer',
  'transfer.short': 'Internal',
  'net': 'Net result',
  'totals.missing': 'USD or {cur} rate missing for {n}. Each currency total includes only rows with a known rate.',
  'totals.missingUsd': 'USD rate missing for {n}. The USD total includes only rows with a known rate.',
  'totals.incomplete': 'Unknown fees ({n}). Check the marked payments against your wallet.',
  'totals.transfers': 'Internal transfers (change, shielding): {n}, not counted as income or expense.',

  'filter.legend': 'Period',
  'filter.from': 'From',
  'filter.to': 'To',
  'filter.reset': 'Reset period',
  'preset.month': 'This month',
  'preset.quarter': 'This quarter',
  'preset.year': 'This year',
  'preset.all': 'All time',
  'preset.label': 'Quick period',
  'csv.button': 'CSV',
  'csv.warn': 'The file contains txids. Share it only with your accountant.',
  'csv.done': 'CSV downloaded: {file}',
  'export.label': 'Export',
  'xlsx.button': 'Excel',
  'xlsx.done': 'Excel file downloaded: {file}',
  'xl.sheet': 'Ledger',
  'xl.date': 'Date',
  'xl.type': 'Type',
  'xl.amountZec': 'Amount, ZEC',
  'xl.feeZec': 'Fee, ZEC',
  'xl.priceUsd': 'ZEC price, USD',
  'xl.amountUsd': 'Amount, USD',
  'xl.priceFiat': 'ZEC price, {cur}',
  'xl.amountFiat': 'Amount, {cur}',
  'xl.balanceZec': 'Balance, ZEC',
  'xl.feeUsd': 'Fee, USD',
  'xl.feeFiat': 'Fee, {cur}',
  'xl.memo': 'Memo (payment purpose)',
  'xl.txid': 'Transaction ID',
  'xl.height': 'Block',
  'xl.pool': 'Pool',
  'xl.status': 'Status',
  'xl.complete': 'Complete',
  'xl.provisional': 'Provisional rate',
  'xl.confirmed': 'confirmed',
  'xl.pending': 'pending',
  'xl.yes': 'yes',
  'xl.no': 'no',
  'xl.total': 'Total (confirmed)',

  'journal.title': 'Transaction journal',
  'col.date': 'Date',
  'col.type': 'Type',
  'col.amount': 'Amount, ZEC',
  'col.usd': 'Amount, USD',
  'col.fiat': 'Amount, {cur}',
  'col.incomeFiat': 'Income, {cur}',
  'col.expenseFiat': 'Expenses, {cur}',
  'col.fee': 'Fee, ZEC',
  'row.height': 'block {n}',
  'row.internalAmount': 'no balance change',
  'row.internalHint': 'Moved to itself: change, pool migration or shielding. Not income or expense.',
  'col.memo': 'Memo',
  'col.pool': 'Pool',
  'col.balance': 'Balance, ZEC',
  'col.txid': 'txid',
  'row.pending': 'pending',
  'row.noMemo': 'no memo',
  'row.feeUnknown': 'fee unknown',
  'row.typeAria': 'Type of this transaction',
  'row.copy': 'Copy txid',
  'row.copied': 'txid copied',
  'total.row': 'Total before fees',
  'pool.mixed': 'mixed',
  'pool.unknown': 'unknown',

  'empty.title': 'No transactions found',
  'empty.why': 'Most often the birthday is later than the first payment of the wallet, or the key belongs to another network.',
  'empty.action': 'Change birthday',
  'warn.negative': 'The running balance goes below zero. The birthday is probably too late, so some earlier income was not scanned.',
  'warn.testnet': 'This is testnet: TAZ coins have no value. Money amounts use the ZEC rate for illustration only.',
  'empty.period': 'No transactions in this period.',

  'months.title': 'By month',
  'months.undated': 'Undated (pending)',
  'col.month': 'Month',
  'col.incomeZec': 'Income, ZEC',
  'col.incomeUsd': 'Income, USD',
  'col.expenseZec': 'Expenses, ZEC',
  'col.expenseUsd': 'Expenses, USD',
  'col.feesZec': 'Fees, ZEC',

  'foot.source': 'Source code',
  'foot.commit': 'commit {sha}',
  'foot.local': 'Runs entirely in your browser. Built at Zcash Build Weekend 2026.',
  'tax.ratesUsd': 'Kraken daily ZEC/USD close.',
  'tax.ratesFx': 'Kraken daily ZEC/USD close × USD/{cur} reference rate of the same day (Frankfurter, central bank data). Weekends use the last published rate.',
  'cur.label': 'Currency',
  'cur.hint': 'Value of each transaction on its day. Saved in this browser.',
};

type Dict = typeof en;
export type Key = keyof Dict;
type Plural = Partial<Record<Intl.LDMLPluralRule, string>>;

const ru: Dict = {
  'meta.title': 'Zcash Ledger: бухгалтерия по ключу просмотра',
  'brand.tagline': 'Приватная бухгалтерия для скрытых ZEC',
  'lang.label': 'Язык интерфейса',

  'intro.eyebrow': 'Для скрытых (shielded) кошельков Zcash',
  'intro.chip.any': 'Любой кошелёк Zcash',
  'intro.chip.ufvk': 'Ключ просмотра (UFVK)',
  'intro.title': 'Бухгалтерский журнал по ключу просмотра Zcash',
  'intro.lead': 'Доходы, расходы и комиссии. Сдача отдельно от настоящих трат, мемо как назначение платежа, сумма в вашей валюте по курсу дня операции. Выгрузка CSV для бухгалтера.',

  'key.label': 'Ключ просмотра (UFVK)',
  'key.what': 'Что такое UFVK?',
  'key.whatText': 'Unified Full Viewing Key показывает все входящие и исходящие платежи одного счёта кошелька, но не может тратить деньги. В Zodl (раньше Zashi): ⋯ → Settings → Advanced Settings → Export Viewing Key. В YWallet ищите «Экспорт ключа просмотра».',
  'key.placeholder': 'uview1…',
  'key.show': 'Показать',
  'key.hide': 'Скрыть',
  'key.showAria': 'Показать ключ',
  'key.hideAria': 'Скрыть ключ',
  'key.hint': 'Начинается с uview1 (mainnet) или uviewtest1 (testnet). Видит историю, но не может тратить. Никогда не вводите seed-фразу.',
  'privacy.line': 'Ключ не покидает устройство.',
  'privacy.how': 'Как это работает',
  'privacy.browser': 'Ваш браузер',
  'privacy.browserText': 'Держит ключ в памяти, скачивает блоки и расшифровывает их здесь. Ничего не сохраняет.',
  'privacy.server': 'Сервер блоков (lightwalletd)',
  'privacy.serverText': 'Отдаёт блоки. Видит ваш IP, высоту birthday и какие транзакции мы загружаем целиком. Ключ и суммы не видит.',
  'privacy.prices': 'Дневные курсы',
  'privacy.pricesText': 'Браузер получает с сайта общие для всех файлы цен и курсов валют.',
  'privacy.more': 'Полная модель угроз в README',
  'forget.button': 'Забыть ключ',
  'forget.done': 'Ключ удалён из памяти вкладки.',

  'birthday.label': 'Высота создания кошелька (birthday)',
  'birthday.hint': 'Высота блока, когда кошелёк создан. Скан начинается с неё, поэтому укажите настоящую.',
  'birthday.how': 'Как узнать birthday?',
  'birthday.howText': 'Кошелёк показывает её рядом с ключом просмотра или в данных резервной копии. Если не уверены, укажите более раннюю высоту: скан будет дольше, но ничего не пропустит. Слишком поздняя высота скроет старые платежи.',
  'birthday.estimate': 'Примерно {date}; операции раньше этой даты не попадут в журнал.',
  'calc.title': 'Как посчитано',
  'calc.arrived': 'Пришло в кошелёк',
  'calc.senderFee': 'Комиссию сети платил отправитель, поэтому её нет в вашей книге.',
  'calc.moved': 'Перемещено себе',
  'calc.internal': 'Деньги переехали между вашими адресами или пулами. Это не доход и не расход, расход здесь только комиссия.',
  'calc.left': 'Ушло из кошелька',
  'calc.inBooks': 'В книге',
  'calc.expense': 'Расход',
  'calc.booked': 'Сумма',
  'calc.fee': 'Комиссия сети',
  'calc.change': 'Если кошелёк потратил ноту побольше, остаток вернулся сдачей. Сдача это ваши же деньги, поэтому доходом она не считается.',
  'calc.wallets': 'Многие кошельки покажут {total}. В книге это расход {amount} и комиссия {fee}.',
  'calc.rate': 'Курс на {date}: {usd}{local} за 1 ZEC.',
  'calc.noRate': 'Курса на {date} нет во встроенном файле курсов.',
  'bh.intro': 'Birthday это высота блока, когда кошелёк был создан. Скан начинается с неё: слишком поздняя скроет старые платежи, слишком ранняя только удлинит скан. Выберите один из трёх способов.',
  'bh.wallet.title': 'В приложении кошелька (точнее всего)',
  'bh.wallet.s1': 'Zodl (раньше Zashi): нажмите ⋯ справа вверху, затем Settings.',
  'bh.wallet.s2': 'Откройте Advanced Settings, затем Zodl Recovery Phrase и подтвердите разблокировкой телефона. (Там же пункт Export Viewing Key даёт ключ для поля выше.)',
  'bh.wallet.s3': 'Под словами написано «Wallet Birthday Height». Скопируйте в поле выше только это число. Другие кошельки (Zingo, YWallet, Zkool) показывают его рядом с резервной копией фразы или в сведениях о кошельке.',
  'bh.wallet.warn': 'Никогда не вводите слова фразы восстановления на сайтах, в том числе здесь. Нам нужно только число.',
  'bh.explorer.title': 'По первой операции',
  'bh.explorer.s1': 'В кошельке откройте самую старую операцию в истории и скопируйте её ID транзакции.',
  'bh.explorer.s2': 'Вставьте его в поиск обозревателя блоков.',
  'bh.explorer.s3': 'На странице указан «Блок» (высота). Введите число чуть меньше, например на 1000.',
  'bh.explorer.links': 'Обозреватели:',
  'bh.date.title': 'Знаете только дату?',
  'bh.date.text': 'Выберите день, когда создали кошелёк (или чуть раньше). Мы оценим высоту по дате и для надёжности возьмём на неделю раньше.',
  'bh.date.label': 'Дата создания кошелька',
  'bh.date.use': 'Подставить высоту',
  'bh.date.result': 'Примерная высота: {height}.',
  'bh.outro': 'Не уверены? Более ранняя высота всегда безопасна: скан просто будет дольше.',
  'bh.shot.menu': 'Главный экран Zodl: кнопка ⋯',
  'bh.shot.settings': 'Настройки Zodl: Advanced Settings',
  'bh.shot.advanced': 'Advanced Settings в Zodl: Zodl Recovery Phrase и Export Viewing Key',
  'bh.mock.phrase': 'Recovery Phrase',
  'bh.mock.bdayLabel': 'Wallet Birthday Height',
  'bh.mock.tx': 'Транзакция',
  'bh.mock.block': 'Блок',
  'bh.mock.time': 'Время',
  'bh.mock.note': 'Скриншоты: Zodl 3.23.0 на Android. Последний экран нарисован схемой, чтобы не показывать слова фразы.',

  'sample.button': 'Показать на примере',
  'scan.button': 'Сканировать',
  'scan.busy': 'Сканирую…',
  'scan.busyPct': 'Сканирую… {pct}%',
  'import.button': 'Загрузить JSON-файл',
  'import.hint': 'Нет ключа под рукой? Загрузите выгрузку RawTx в JSON (формат описан в README).',

  'err.prefix': 'Ошибка:',
  'err.keyChars': 'В ключе есть лишние символы или смешаны заглавные и строчные буквы. Скопируйте UFVK из кошелька целиком.',
  'err.row': 'Проверьте строку {row}, поле «{field}». Исправьте файл и выберите его заново.',
  'err.period': 'Укажите дату окончания не раньше даты начала.',
  'row.partial': 'Данные неполные',
  'row.undated': 'Нет даты',
  'row.noRate': 'Нет курса {cur}',
  'totals.partial': 'Неполные данные ({n}). Могут отсутствовать суммы или назначения платежей. Повторите сканирование или проверьте файл.',
  'tax.title': 'Сводка для налоговой, {cur}',
  'tax.month': 'По месяцам',
  'tax.year': 'По годам',
  'tax.period': 'Период',
  'tax.count': 'Операции',
  'tax.csv': 'Excel',
  'tax.pdf': 'Печать / PDF',
  'tax.range': 'Подтверждённые операции · {dates} UTC',
  'tax.excluded': 'Не вошли в сводку: {n} (без даты или ещё не подтверждены).',
  'tax.missing': 'Нет курса {cur}: {n}. Встроенные курсы есть с 29 декабря 2024 по последнее обновление, более ранние дни остаются пустыми.',
  'tax.draft': 'Данные неполные. Прочерк означает, что для расчёта не хватает данных.',
  'tax.none': 'Для сводки нужны подтверждённые операции с датой.',
  'tax.rates': 'Дневная котировка Kraken × курс USD/KZT Нацбанка Казахстана (официальный источник или Frankfurter).',
  'price.provisional': 'Предварительный курс',
  'price.provisionalNote': 'Предварительный курс ({n}). Расчёт по незакрытой дневной свече ZEC. Обновите отчёт после обновления файла курсов.',
  'tax.fallback': 'Для части операций применён справочный курс Frankfurter ({n}).',
  'tax.sample': 'Пример данных · Условные курсы.',
  'tax.net': 'Итого за вычетом комиссий',
  'err.keyEmpty': 'Вставьте ключ просмотра. Он начинается с uview1 или uviewtest1.',
  'err.keyFormat': 'Ключ должен начинаться с uview1 или uviewtest1.',
  'err.keyIvk': 'Это ключ только для входящих (uivk), исходящие платежи по нему не видны. Экспортируйте полный ключ просмотра (uview1…).',
  'err.keySapling': 'Это старый ключ Sapling (zxview…). Экспортируйте единый ключ просмотра (uview1…) в кошельке.',
  'err.keySpend': 'Это похоже на ключ для трат. Никогда его не вставляйте. Нужен ключ просмотра (uview1…).',
  'err.keyShort': 'Ключ выглядит обрезанным. Скопируйте его ещё раз целиком.',
  'err.seed': 'Это похоже на seed-фразу. Мы очистили поле. Никогда не вводите seed-фразу на сайтах.',
  'err.bdEmpty': 'Укажите высоту создания кошелька. Где её взять, показано в «Как узнать?» ниже.',
  'err.bdNumber': 'Высота должна быть целым числом блоков, только цифры.',
  'err.bdLow': 'Высота не может быть меньше 419200 (запуск скрытых платежей Sapling).',
  'err.bdHigh': 'Такого блока ещё нет. Сейчас сеть около высоты {tip}.',

  'progress.title': 'Сканирую блокчейн в вашем браузере',
  'progress.long': 'Это может занять несколько минут. Вкладку можно не закрывать и заниматься другим.',
  'progress.cancel': 'Отменить',
  'progress.cancelled': 'Скан отменён. Ключ удалён из памяти: вставьте его снова, чтобы начать заново.',
  'progress.prices': 'Загружаю курсы…',
  'progress.init': 'Загружаю криптографию Zcash…',
  'progress.sync': 'Сканирую {blocks} блоков…',
  'progress.syncTime': 'Сканирую {blocks} блоков… {s} с',
  'progress.enhance': 'Загружаю полные транзакции для заметок и комиссий…',
  'progress.read': 'Читаю историю…',
  'progress.done': 'Найдено: {n}',
  'progress.sample': 'Готовлю пример данных…',
  'progress.file': 'Читаю файл…',

  'fail.title.network': 'Сервер блоков не отвечает',
  'fail.do.network': 'Проверьте интернет и нажмите «Повторить». Если не помогает, публичный сервер может быть недоступен: посмотрите пример данных.',
  'fail.title.wasm': 'Сканер ещё не установлен на этом сайте',
  'fail.do.wasm': 'Посмотрите пример данных или загрузите JSON-файл.',
  'fail.title.isolation': 'Браузер заблокировал сканер',
  'fail.do.isolation': 'Откройте сайт по ссылке из README (ему нужны особые заголовки безопасности) и попробуйте снова.',
  'fail.title.key': 'Кошелёк не принял этот ключ',
  'fail.do.key': 'Проверьте, что это полный ключ просмотра нужной сети, и скопируйте его ещё раз целиком.',
  'fail.title.birthday': 'Birthday выше текущей высоты сети',
  'fail.do.birthday': 'Такого блока ещё нет. Укажите высоту блока, когда кошелёк был создан (или чуть раньше), и сканируйте снова.',
  'fail.title.import': 'Не удалось прочитать файл',
  'fail.do.import': 'Выберите файл JSON в кодировке UTF-8 с массивом операций кошелька.',
  'fail.title.generic': 'Во время скана что-то пошло не так',
  'fail.do.generic': 'Нажмите «Повторить». Если повторится, посмотрите пример данных и напишите нам, что произошло.',
  'fail.keyErased': 'Для безопасности ключ удалён из поля: вставьте его снова перед повтором.',
  'fail.details': 'Технические подробности',
  'fail.retry': 'Повторить',

  'res.source.sample': 'Источник: пример данных',
  'res.source.webzjs': 'Источник: скан блокчейна ({net})',
  'res.source.import': 'Источник: файл {file}',
  'res.keyErased': 'Ключ удалён из памяти после скана.',
  'res.new': 'Новый скан',
  'net.main': 'mainnet',
  'net.test': 'testnet',
  'sample.banner': 'Демо-режим: пример данных.',
  'sample.bannerText': 'Вымышленная дизайн-студия, курсы для примера. Вставьте настоящий ключ просмотра, чтобы увидеть свои операции.',

  'totals.title': 'Итоги за период',
  'income': 'Доход',
  'expense': 'Расход',
  'expenses': 'Расходы',
  'fee': 'Комиссия',
  'fees': 'Комиссии',
  'transfer': 'Внутренний перевод',
  'transfer.short': 'Внутренний',
  'net': 'Чистый результат',
  'totals.missing': 'Не хватает курса USD или {cur} ({n}). В итоги по каждой валюте вошли только операции с известным курсом.',
  'totals.missingUsd': 'Не хватает курса USD ({n}). В итог в USD вошли только операции с известным курсом.',
  'totals.incomplete': 'Комиссия неизвестна ({n}). Сверьте отмеченные операции с кошельком.',
  'totals.transfers': 'Переводы самому себе (сдача, перенос между пулами): {n}. Это не доход и не расход.',

  'filter.legend': 'Период',
  'filter.from': 'С',
  'filter.to': 'По',
  'filter.reset': 'Сбросить период',
  'preset.month': 'Этот месяц',
  'preset.quarter': 'Этот квартал',
  'preset.year': 'Этот год',
  'preset.all': 'Всё время',
  'preset.label': 'Быстрый выбор периода',
  'csv.button': 'CSV',
  'csv.warn': 'В файле есть txid. Делитесь им только с бухгалтером.',
  'csv.done': 'CSV скачан: {file}',
  'export.label': 'Скачать',
  'xlsx.button': 'Excel',
  'xlsx.done': 'Файл Excel скачан: {file}',
  'xl.sheet': 'Журнал',
  'xl.date': 'Дата',
  'xl.type': 'Тип',
  'xl.amountZec': 'Сумма, ZEC',
  'xl.feeZec': 'Комиссия, ZEC',
  'xl.priceUsd': 'Курс ZEC, USD',
  'xl.amountUsd': 'Сумма, USD',
  'xl.priceFiat': 'Курс ZEC, {cur}',
  'xl.amountFiat': 'Сумма, {cur}',
  'xl.balanceZec': 'Остаток, ZEC',
  'xl.feeUsd': 'Комиссия, USD',
  'xl.feeFiat': 'Комиссия, {cur}',
  'xl.memo': 'Назначение платежа (memo)',
  'xl.txid': 'ID транзакции',
  'xl.height': 'Блок',
  'xl.pool': 'Пул',
  'xl.status': 'Статус',
  'xl.complete': 'Полные данные',
  'xl.provisional': 'Предварительный курс',
  'xl.confirmed': 'подтверждена',
  'xl.pending': 'ожидает',
  'xl.yes': 'да',
  'xl.no': 'нет',
  'xl.total': 'Итого (подтверждённые)',

  'journal.title': 'Журнал операций',
  'col.date': 'Дата',
  'col.type': 'Тип',
  'col.amount': 'Сумма, ZEC',
  'col.usd': 'Сумма, USD',
  'col.fiat': 'Сумма, {cur}',
  'col.incomeFiat': 'Доход, {cur}',
  'col.expenseFiat': 'Расходы, {cur}',
  'col.fee': 'Комиссия, ZEC',
  'row.height': 'блок {n}',
  'row.internalAmount': 'баланс не меняется',
  'row.internalHint': 'Перевод самому себе: сдача, перенос между пулами или защита средств. Доходом или расходом не считается.',
  'col.memo': 'Назначение платежа',
  'col.pool': 'Пул',
  'col.balance': 'Баланс, ZEC',
  'col.txid': 'txid',
  'row.pending': 'ожидает',
  'row.noMemo': 'без мемо',
  'row.feeUnknown': 'комиссия неизвестна',
  'row.typeAria': 'Тип этой операции',
  'row.copy': 'Копировать txid',
  'row.copied': 'txid скопирован',
  'total.row': 'Итого до комиссий',
  'pool.mixed': 'смешанный',
  'pool.unknown': 'неизвестно',

  'empty.title': 'Операций не найдено',
  'empty.why': 'Чаще всего birthday указан позже первой операции кошелька или ключ от другой сети.',
  'empty.action': 'Изменить birthday',
  'warn.negative': 'Остаток где-то уходит ниже нуля. Скорее всего, birthday слишком поздний и часть ранних поступлений не попала в скан.',
  'warn.testnet': 'Это testnet: монеты TAZ ничего не стоят. Суммы в валюте посчитаны по курсу ZEC только для наглядности.',
  'empty.period': 'За этот период операций нет.',

  'months.title': 'По месяцам',
  'months.undated': 'Без даты (в ожидании)',
  'col.month': 'Месяц',
  'col.incomeZec': 'Доход, ZEC',
  'col.incomeUsd': 'Доход, USD',
  'col.expenseZec': 'Расходы, ZEC',
  'col.expenseUsd': 'Расходы, USD',
  'col.feesZec': 'Комиссии, ZEC',

  'foot.source': 'Исходный код',
  'foot.commit': 'коммит {sha}',
  'foot.local': 'Работает целиком в вашем браузере. Сделано на Zcash Build Weekend 2026.',
  'tax.ratesUsd': 'Дневная цена закрытия ZEC/USD на Kraken.',
  'tax.ratesFx': 'Дневная цена ZEC/USD на Kraken × справочный курс USD/{cur} того же дня (Frankfurter, данные центробанков). В выходные берётся последний опубликованный курс.',
  'cur.label': 'Валюта',
  'cur.hint': 'Сумма каждой операции по курсу её дня. Выбор запоминается в браузере.',
};

const DICTS: Record<Lang, Dict> = { en, ru };

/** Plural nouns for counts ("5 операций"). */
const PLURALS: Record<Lang, Record<'tx' | 'row', Plural>> = {
  en: {
    tx: { one: '{n} transaction', other: '{n} transactions' },
    row: { one: '{n} row', other: '{n} rows' },
  },
  ru: {
    tx: { one: '{n} операция', few: '{n} операции', many: '{n} операций', other: '{n} операции' },
    row: { one: '{n} строка', few: '{n} строки', many: '{n} строк', other: '{n} строки' },
  },
};

const LANG_KEY = 'zl.lang';
let current: Lang = initialLang();

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
  } catch { /* storage disabled */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase();
  if (nav.startsWith('ru')) return 'ru';
  return 'en';
}

export const getLang = (): Lang => current;

export const locale = (): string => LOCALE[current];

export function setLang(lang: Lang) {
  current = lang;
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* fine */ }
  document.documentElement.lang = lang;
  document.title = t('meta.title');
}

const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return fill(DICTS[current][key] ?? en[key], vars);
}

/** "5 операций" with the right plural form. */
export function plural(kind: 'tx' | 'row', n: number): string {
  const forms = PLURALS[current][kind];
  const rule = new Intl.PluralRules(locale()).select(n);
  return fill(forms[rule] ?? forms.other ?? '{n}', { n: fmtInt(n) });
}

// ---------- formatting (always through Intl) ----------

export const fmtInt = (n: number): string => new Intl.NumberFormat(locale()).format(n);

/** ZEC always with 8 decimals. signed: "+1,00000000" / "−1,00000000". */
export function fmtZec(n: number, signed = false): string {
  const s = new Intl.NumberFormat(locale(), {
    minimumFractionDigits: 8, maximumFractionDigits: 8,
  }).format(Math.abs(n));
  if (n === 0) return s;
  if (n < 0) return `−${s}`;
  return signed ? `+${s}` : s;
}

export function fmtUsd(n: number | null): string {
  if (n == null) return '—';
  return new Intl.NumberFormat(locale(), {
    style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  }).format(n).replace('-', '−');
}

/** "1 234 567,50 ₸" in ru, "€1,234.50" in en. Any ISO 4217 code. */
export function fmtFiat(n: number | null, currency: string): string {
  if (n == null) return '—';
  return new Intl.NumberFormat(locale(), {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol',
  }).format(n).replace('-', '−'); // same minus sign as ZEC amounts
}

export const fmtKzt = (n: number | null): string => fmtFiat(n, 'KZT');

/** "2026-12-19" (UTC) → "19 дек. 2026 г." / "Dec 19, 2026". */
export function fmtDate(isoDay: string): string {
  if (!isoDay) return '';
  const d = new Date(`${isoDay}T00:00:00Z`);
  const out = new Intl.DateTimeFormat(locale(), {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(d);
  return current === 'ru' ? out.replace(/\s*г\.$/, '') : out; // "19 дек. 2026" (G5)
}

/** "2026-12" → "Декабрь 2026" / "December 2026". */
export function fmtMonth(ym: string): string {
  const d = new Date(`${ym}-01T00:00:00Z`);
  const out = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  // ru: "Октябрь 2026", not "октябрь 2026 г."
  return current === 'ru' ? out.replace(/\s*г\.$/, '').replace(/^./, (c) => c.toUpperCase()) : out;
}
