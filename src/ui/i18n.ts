/**
 * All interface strings in ru / en / kk. No UI text lives anywhere else.
 * Kazakh (kk) is a draft: it needs a check by a native speaker before the demo.
 * Terms that stay untranslated: UFVK, ZEC, txid, CSV, JSON, Orchard, Sapling.
 * Placeholders: {name} is replaced by vars passed to t().
 */

export type Lang = 'ru' | 'en' | 'kk';
export const LANGS: Lang[] = ['ru', 'en', 'kk'];
export const LANG_LABEL: Record<Lang, string> = { ru: 'RU', en: 'EN', kk: 'ҚАЗ' };
// Numbers for kk use ru-RU: same separators as in Kazakhstan ("1 234,50"), and some browsers
// ship incomplete kk-KZ data. Kazakh dates are formatted by hand below.
const LOCALE: Record<Lang, string> = { ru: 'ru-RU', en: 'en-US', kk: 'ru-RU' };

const en = {
  'meta.title': 'Zcash Ledger: books from a viewing key',
  'brand.tagline': 'Private books for shielded money',
  'lang.label': 'Interface language',

  'intro.eyebrow': 'For Zcash shielded wallets',
  'intro.chip.any': 'Any Zcash wallet',
  'intro.chip.ufvk': 'Unified viewing key',
  'intro.title': 'Accountant-ready books from a Zcash viewing key',
  'intro.lead': 'Income, expenses and fees, with change kept apart from real spending, the memo as payment purpose and the USD and KZT value on the day. Export to CSV for your accountant.',

  'key.label': 'Viewing key (UFVK)',
  'key.what': 'What is a UFVK?',
  'key.whatText': 'A Unified Full Viewing Key shows all incoming and outgoing payments of one wallet account, but it cannot spend money. In Zashi or Ywallet look for “Export viewing key”.',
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
  'privacy.pricesText': 'Your browser loads the same USD and KZT price file from this site for everyone.',
  'privacy.more': 'Full threat model in the README',
  'forget.button': 'Forget key',
  'forget.done': 'Key removed from this tab.',

  'birthday.label': 'Wallet birthday (block height)',
  'birthday.hint': 'The block height when the wallet was created. Scanning starts there. Example: 2800000.',
  'birthday.how': 'How do I find it?',
  'birthday.howText': 'Your wallet shows it next to the viewing key or in the backup info. If you are not sure, enter an earlier height: the scan takes longer but misses nothing. A height that is too late hides older payments.',
  'birthday.estimate': 'About {date}; payments before this date will not appear.',

  'sample.button': 'Try sample data',
  'scan.button': 'Scan privately',
  'scan.busy': 'Scanning…',
  'import.button': 'Load JSON file',
  'import.hint': 'No viewing key at hand? Load a RawTx JSON export (the format is in the README).',

  'err.prefix': 'Error:',
  'err.keyChars': 'This key has invalid characters or mixed case. Copy the entire UFVK again from your wallet.',
  'err.row': 'Check row {row}, field “{field}”. Correct the file and choose it again.',
  'err.period': 'Choose an end date on or after the start date.',
  'row.partial': 'Incomplete',
  'row.undated': 'Date unknown',
  'row.noRate': 'No KZT rate',
  'totals.partial': 'Incomplete transactions ({n}). Amounts or memos may be missing. Rescan or check the source file.',
  'tax.title': 'Tax summary in tenge',
  'tax.month': 'Monthly',
  'tax.year': 'Yearly',
  'tax.period': 'Period',
  'tax.count': 'Transactions',
  'tax.csv': 'Excel CSV',
  'tax.pdf': 'Print / PDF',
  'tax.range': 'Confirmed transactions · {dates} UTC',
  'tax.excluded': 'Excluded (pending or undated) — {n}.',
  'tax.missing': 'Missing KZT rates ({n}). Refresh the price snapshot and reopen the report.',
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
  'err.bdEmpty': 'Enter the wallet birthday height, for example 2800000.',
  'err.bdNumber': 'The birthday must be a whole number of blocks, for example 2800000.',
  'err.bdLow': 'The birthday cannot be below 419200 (the start of shielded Sapling payments).',
  'err.bdHigh': 'This height is in the future. The chain is now near {tip}.',

  'progress.title': 'Scanning the chain in your browser',
  'progress.long': 'This can take a few minutes. You can keep the tab open in the background.',
  'progress.cancel': 'Cancel',
  'stage.init': 'Loading the Zcash cryptography (WASM)…',
  'stage.syncing': 'Scanning blocks and decrypting your notes…',
  'stage.enhancing': 'Downloading full transactions for memos and fees…',
  'stage.reading': 'Reading the history…',
  'stage.done': 'Building the books…',
  'progress.cancelled': 'Stopped waiting. A wallet scan may continue in the background.',
  'progress.prices': 'Loading daily rates…',

  'fail.title.network': 'The block server is not answering',
  'fail.do.network': 'Check your internet connection and press “Try again”. If it keeps failing, the public server may be down: try sample data.',
  'fail.title.wasm': 'The scanner is not installed on this site yet',
  'fail.do.wasm': 'Try sample data or load a JSON file instead.',
  'fail.title.isolation': 'The browser blocked the scanner',
  'fail.do.isolation': 'Open the site from the link in the README (it needs special security headers), then try again.',
  'fail.title.key': 'The wallet did not accept this key',
  'fail.do.key': 'Check that the key is a full viewing key for the right network and copy it again in full.',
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
  'sample.banner': 'Sample data',
  'sample.bannerText': 'An invented design studio with illustrative prices. Paste a real viewing key to see your own books.',

  'totals.title': 'Totals for the period',
  'income': 'Income',
  'expense': 'Expense',
  'expenses': 'Expenses',
  'fee': 'Fee',
  'fees': 'Fees',
  'transfer': 'Internal transfer',
  'transfer.short': 'Internal',
  'net': 'Net',
  'totals.missing': 'USD or KZT rate missing for {n}. Each currency total includes only rows with a known rate.',
  'totals.incomplete': 'Unknown fees ({n}). Check the marked payments against your wallet.',
  'totals.transfers': 'Internal transfers (change, shielding): {n}, not counted as income or expense.',

  'filter.legend': 'Period',
  'filter.from': 'From',
  'filter.to': 'To',
  'filter.reset': 'Reset period',
  'csv.button': 'Download CSV',
  'csv.warn': 'The file contains txids. Share it only with your accountant.',
  'csv.done': 'CSV downloaded: {file}',

  'journal.title': 'Transaction journal',
  'col.date': 'Date',
  'col.type': 'Type',
  'col.amount': 'Amount, ZEC',
  'col.usd': 'Amount, USD',
  'col.fiat': 'Amount, USD / KZT',
  'col.incomeFiat': 'Income, USD / KZT',
  'col.expenseFiat': 'Expenses, USD / KZT',
  'col.fee': 'Fee, ZEC',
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
  'total.row': 'Total for the period',
  'pool.mixed': 'mixed',
  'pool.unknown': 'unknown',

  'empty.title': 'No transactions found',
  'empty.why': 'Most often the birthday is later than the first payment of the wallet, or the key belongs to another network.',
  'empty.action': 'Change birthday',
  'empty.whyImport': 'The file has no transactions. Check that you exported the right wallet account.',
  'empty.actionImport': 'Load another file',
  'empty.keyAgain': 'The key was removed after the scan: paste it again with an earlier birthday.',
  'empty.period': 'No transactions in this period.',

  'months.title': 'By month',
  'col.month': 'Month',
  'col.incomeZec': 'Income, ZEC',
  'col.incomeUsd': 'Income, USD',
  'col.expenseZec': 'Expenses, ZEC',
  'col.expenseUsd': 'Expenses, USD',
  'col.feesZec': 'Fees, ZEC',

  'foot.source': 'Source code',
  'foot.commit': 'commit {sha}',
  'foot.local': 'Runs entirely in your browser. Built at Zcash Build Weekend 2026.',
  'kk.draft': '',
};

type Dict = typeof en;
export type Key = keyof Dict;
type Plural = Partial<Record<Intl.LDMLPluralRule, string>>;

const ru: Dict = {
  'meta.title': 'Zcash Ledger: бухгалтерия по ключу просмотра',
  'brand.tagline': 'Приватная бухгалтерия для shielded ZEC',
  'lang.label': 'Язык интерфейса',

  'intro.eyebrow': 'Для shielded-кошельков Zcash',
  'intro.chip.any': 'Любой кошелёк Zcash',
  'intro.chip.ufvk': 'Unified viewing key',
  'intro.title': 'Бухгалтерский журнал по ключу просмотра Zcash',
  'intro.lead': 'Доходы, расходы и комиссии. Сдача отдельно от настоящих трат, мемо как назначение платежа, курс KZT и USD на день операции. Выгрузка CSV для бухгалтера.',

  'key.label': 'Ключ просмотра (UFVK)',
  'key.what': 'Что такое UFVK?',
  'key.whatText': 'Unified Full Viewing Key показывает все входящие и исходящие платежи одного счёта кошелька, но не может тратить деньги. В Zashi или Ywallet ищите «Экспорт ключа просмотра».',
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
  'privacy.pricesText': 'Браузер получает с сайта общий файл курсов USD и KZT для всех дат.',
  'privacy.more': 'Полная модель угроз в README',
  'forget.button': 'Забыть ключ',
  'forget.done': 'Ключ удалён из памяти вкладки.',

  'birthday.label': 'Высота создания кошелька (birthday)',
  'birthday.hint': 'Высота блока, когда кошелёк создан. Скан начинается с неё. Пример: 2800000.',
  'birthday.how': 'Как узнать?',
  'birthday.howText': 'Кошелёк показывает её рядом с ключом просмотра или в данных резервной копии. Если не уверены, укажите более раннюю высоту: скан будет дольше, но ничего не пропустит. Слишком поздняя высота скроет старые платежи.',
  'birthday.estimate': 'Примерно {date}; операции раньше этой даты не попадут в журнал.',

  'sample.button': 'Показать на примере',
  'scan.button': 'Сканировать',
  'scan.busy': 'Сканирую…',
  'import.button': 'Загрузить JSON-файл',
  'import.hint': 'Нет ключа под рукой? Загрузите выгрузку RawTx в JSON (формат описан в README).',

  'err.prefix': 'Ошибка:',
  'err.keyChars': 'В ключе есть лишние символы или смешаны заглавные и строчные буквы. Скопируйте UFVK из кошелька целиком.',
  'err.row': 'Проверьте строку {row}, поле «{field}». Исправьте файл и выберите его заново.',
  'err.period': 'Укажите дату окончания не раньше даты начала.',
  'row.partial': 'Данные неполные',
  'row.undated': 'Нет даты',
  'row.noRate': 'Нет курса KZT',
  'totals.partial': 'Неполные данные ({n}). Могут отсутствовать суммы или назначения платежей. Повторите сканирование или проверьте файл.',
  'tax.title': 'Налоговая сводка в тенге',
  'tax.month': 'По месяцам',
  'tax.year': 'По годам',
  'tax.period': 'Период',
  'tax.count': 'Операции',
  'tax.csv': 'CSV для Excel',
  'tax.pdf': 'Печать / PDF',
  'tax.range': 'Подтверждённые операции · {dates} UTC',
  'tax.excluded': 'Без даты или в ожидании подтверждения — {n}. Эти операции исключены.',
  'tax.missing': 'Нет курса KZT ({n}). Обновите файл курсов и откройте отчёт снова.',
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
  'err.bdEmpty': 'Укажите высоту создания кошелька, например 2800000.',
  'err.bdNumber': 'Высота должна быть целым числом блоков, например 2800000.',
  'err.bdLow': 'Высота не может быть меньше 419200 (начало shielded-платежей Sapling).',
  'err.bdHigh': 'Такого блока ещё нет. Сейчас сеть около высоты {tip}.',

  'progress.title': 'Сканирую блокчейн в вашем браузере',
  'progress.long': 'Это может занять несколько минут. Вкладку можно не закрывать и заниматься другим.',
  'progress.cancel': 'Отменить',
  'stage.init': 'Загружаю криптографию Zcash (WASM)…',
  'stage.syncing': 'Сканирую блоки и расшифровываю ваши ноты…',
  'stage.enhancing': 'Загружаю полные транзакции для мемо и комиссий…',
  'stage.reading': 'Читаю историю…',
  'stage.done': 'Собираю журнал…',
  'progress.cancelled': 'Ожидание остановлено. Сканирование кошелька может продолжиться в фоне.',
  'progress.prices': 'Загружаем курсы USD и KZT…',

  'fail.title.network': 'Сервер блоков не отвечает',
  'fail.do.network': 'Проверьте интернет и нажмите «Повторить». Если не помогает, публичный сервер может быть недоступен: посмотрите пример данных.',
  'fail.title.wasm': 'Сканер ещё не установлен на этом сайте',
  'fail.do.wasm': 'Посмотрите пример данных или загрузите JSON-файл.',
  'fail.title.isolation': 'Браузер заблокировал сканер',
  'fail.do.isolation': 'Откройте сайт по ссылке из README (ему нужны особые заголовки безопасности) и попробуйте снова.',
  'fail.title.key': 'Кошелёк не принял этот ключ',
  'fail.do.key': 'Проверьте, что это полный ключ просмотра нужной сети, и скопируйте его ещё раз целиком.',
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
  'sample.banner': 'Пример данных · Sample data',
  'sample.bannerText': 'Вымышленная дизайн-студия, курсы для примера. Вставьте настоящий ключ просмотра, чтобы увидеть свои операции.',

  'totals.title': 'Итоги за период',
  'income': 'Доход',
  'expense': 'Расход',
  'expenses': 'Расходы',
  'fee': 'Комиссия',
  'fees': 'Комиссии',
  'transfer': 'Внутренний перевод',
  'transfer.short': 'Внутренний',
  'net': 'Итого',
  'totals.missing': 'Не хватает курса USD или KZT ({n}). В итоги по каждой валюте вошли только операции с известным курсом.',
  'totals.incomplete': 'Комиссия неизвестна ({n}). Сверьте отмеченные операции с кошельком.',
  'totals.transfers': 'Внутренние переводы (сдача, shielding): {n}, не считаются доходом или расходом.',

  'filter.legend': 'Период',
  'filter.from': 'С',
  'filter.to': 'По',
  'filter.reset': 'Сбросить период',
  'csv.button': 'Скачать CSV',
  'csv.warn': 'В файле есть txid. Делитесь им только с бухгалтером.',
  'csv.done': 'CSV скачан: {file}',

  'journal.title': 'Журнал операций',
  'col.date': 'Дата',
  'col.type': 'Тип',
  'col.amount': 'Сумма, ZEC',
  'col.usd': 'Сумма, USD',
  'col.fiat': 'Сумма, KZT / USD',
  'col.incomeFiat': 'Доход, KZT / USD',
  'col.expenseFiat': 'Расходы, KZT / USD',
  'col.fee': 'Комиссия, ZEC',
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
  'total.row': 'Итого за период',
  'pool.mixed': 'смешанный',
  'pool.unknown': 'неизвестно',

  'empty.title': 'Операций не найдено',
  'empty.why': 'Чаще всего birthday указан позже первой операции кошелька или ключ от другой сети.',
  'empty.action': 'Изменить birthday',
  'empty.whyImport': 'В файле нет операций. Проверьте, что выгружен нужный счёт кошелька.',
  'empty.actionImport': 'Загрузить другой файл',
  'empty.keyAgain': 'После скана ключ удалён: вставьте его снова и укажите более раннюю высоту.',
  'empty.period': 'За этот период операций нет.',

  'months.title': 'По месяцам',
  'col.month': 'Месяц',
  'col.incomeZec': 'Доход, ZEC',
  'col.incomeUsd': 'Доход, USD',
  'col.expenseZec': 'Расходы, ZEC',
  'col.expenseUsd': 'Расходы, USD',
  'col.feesZec': 'Комиссии, ZEC',

  'foot.source': 'Исходный код',
  'foot.commit': 'коммит {sha}',
  'foot.local': 'Работает целиком в вашем браузере. Сделано на Zcash Build Weekend 2026.',
  'kk.draft': '',
};

// DRAFT: Kazakh strings need a native speaker check.
const kk: Dict = {
  'meta.title': 'Zcash Ledger: көру кілті бойынша есеп',
  'brand.tagline': 'Shielded ZEC үшін жеке бухгалтерия',
  'lang.label': 'Интерфейс тілі',

  'intro.eyebrow': 'Zcash shielded әмияндары үшін',
  'intro.chip.any': 'Кез келген Zcash әмияны',
  'intro.chip.ufvk': 'Unified viewing key',
  'intro.title': 'Zcash көру кілті бойынша бухгалтерлік журнал',
  'intro.lead': 'Кіріс, шығыс және комиссия. Қайтарым нақты шығыстан бөлек, мемо төлем мақсаты ретінде, операция күнгі KZT және USD бағамы. Бухгалтерге CSV жүктеу.',

  'key.label': 'Көру кілті (UFVK)',
  'key.what': 'UFVK деген не?',
  'key.whatText': 'Unified Full Viewing Key әмиянның бір шотының барлық кіріс және шығыс төлемдерін көрсетеді, бірақ ақша жұмсай алмайды. Zashi немесе Ywallet ішінен «Көру кілтін экспорттау» бөлімін іздеңіз.',
  'key.placeholder': 'uview1…',
  'key.show': 'Көрсету',
  'key.hide': 'Жасыру',
  'key.showAria': 'Кілтті көрсету',
  'key.hideAria': 'Кілтті жасыру',
  'key.hint': 'uview1 (mainnet) немесе uviewtest1 (testnet) деп басталады. Тарихты көреді, бірақ жұмсай алмайды. Seed-фразаны ешқашан енгізбеңіз.',
  'privacy.line': 'Кілт құрылғыдан шықпайды.',
  'privacy.how': 'Бұл қалай жұмыс істейді',
  'privacy.browser': 'Сіздің браузеріңіз',
  'privacy.browserText': 'Кілтті жадта ұстайды, блоктарды жүктеп, осында шифрын ашады. Ештеңе сақтамайды.',
  'privacy.server': 'Блок сервері (lightwalletd)',
  'privacy.serverText': 'Блоктарды береді. IP мекенжайыңызды, birthday биіктігін және қай транзакцияларды толық жүктейтінімізді көреді. Кілт пен сомаларды көрмейді.',
  'privacy.prices': 'Күндік бағамдар',
  'privacy.pricesText': 'Браузер сайттан барлық күнге ортақ USD және KZT бағамдарының файлын жүктейді.',
  'privacy.more': 'Толық қауіп моделі README ішінде',
  'forget.button': 'Кілтті ұмыту',
  'forget.done': 'Кілт бетбелгі жадынан өшірілді.',

  'birthday.label': 'Әмиян құрылған блок биіктігі (birthday)',
  'birthday.hint': 'Әмиян құрылған кездегі блок биіктігі. Сканерлеу осыдан басталады. Мысал: 2800000.',
  'birthday.how': 'Қалай білуге болады?',
  'birthday.howText': 'Әмиян оны көру кілтінің жанында немесе сақтық көшірме деректерінде көрсетеді. Сенімді болмасаңыз, ертерек биіктікті енгізіңіз: сканерлеу ұзағырақ, бірақ ештеңе жіберілмейді. Тым кеш биіктік ескі төлемдерді жасырады.',
  'birthday.estimate': 'Шамамен {date}; осы күнге дейінгі операциялар журналға кірмейді.',

  'sample.button': 'Үлгімен көрсету',
  'scan.button': 'Сканерлеу',
  'scan.busy': 'Сканерлеп жатыр…',
  'import.button': 'JSON файлын жүктеу',
  'import.hint': 'Кілт жоқ па? RawTx JSON экспортын жүктеңіз (форматы README ішінде).',

  'err.prefix': 'Қате:',
  'err.keyChars': 'Кілтте жарамсыз таңбалар бар немесе бас және кіші әріптер араласқан. Әмияннан UFVK кілтін толық көшіріңіз.',
  'err.row': '{row}-жолдағы «{field}» өрісін тексеріңіз. Файлды түзетіп, қайта таңдаңыз.',
  'err.period': 'Аяқталу күні басталу күнінен ерте болмауы керек.',
  'row.partial': 'Дерек толық емес',
  'row.undated': 'Күні белгісіз',
  'row.noRate': 'KZT бағамы жоқ',
  'totals.partial': 'Толық емес деректер ({n}). Сома немесе төлем мақсаты болмауы мүмкін. Қайта сканерлеңіз немесе файлды тексеріңіз.',
  'tax.title': 'Теңгемен салық есебі',
  'tax.month': 'Айлар бойынша',
  'tax.year': 'Жылдар бойынша',
  'tax.period': 'Кезең',
  'tax.count': 'Операциялар',
  'tax.csv': 'Excel үшін CSV',
  'tax.pdf': 'Басып шығару / PDF',
  'tax.range': 'Расталған операциялар · {dates} UTC',
  'tax.excluded': 'Күні жоқ немесе расталмаған операциялар есепке алынбады ({n}).',
  'tax.missing': 'KZT бағамы жоқ ({n}). Бағам файлын жаңартып, есепті қайта ашыңыз.',
  'tax.draft': 'Дерек толық емес. Сызықша есептеуге дерек жетіспейтінін көрсетеді.',
  'tax.none': 'Есепке күні көрсетілген расталған операциялар қажет.',
  'tax.rates': 'Kraken күндік бағасы × Қазақстан Ұлттық Банкінің USD/KZT бағамы (ресми дереккөз немесе Frankfurter).',
  'price.provisional': 'Алдын ала бағам',
  'price.provisionalNote': 'Алдын ала бағам ({n}). Есептеу ZEC жабылмаған күндік шамының бағасына негізделген. Бағам файлы жаңартылғаннан кейін есепті жаңартыңыз.',
  'tax.fallback': 'Frankfurter анықтамалық бағамы қолданылды ({n}).',
  'tax.sample': 'Үлгі деректер · Шартты бағамдар.',
  'tax.net': 'Комиссиядан кейінгі сома',
  'err.keyEmpty': 'Көру кілтін қойыңыз. Ол uview1 немесе uviewtest1 деп басталады.',
  'err.keyFormat': 'Кілт uview1 немесе uviewtest1 деп басталуы керек.',
  'err.keyIvk': 'Бұл тек кіріс кілті (uivk), шығыс төлемдер көрінбейді. Толық көру кілтін (uview1…) экспорттаңыз.',
  'err.keySapling': 'Бұл ескі Sapling кілті (zxview…). Әмияннан біртұтас көру кілтін (uview1…) экспорттаңыз.',
  'err.keySpend': 'Бұл жұмсау кілтіне ұқсайды. Оны ешқашан қоймаңыз. Көру кілті (uview1…) керек.',
  'err.keyShort': 'Кілт қысқартылған сияқты. Оны толық қайта көшіріңіз.',
  'err.seed': 'Бұл seed-фразаға ұқсайды. Өрісті тазаладық. Seed-фразаны сайттарға ешқашан енгізбеңіз.',
  'err.bdEmpty': 'Әмиян құрылған биіктікті енгізіңіз, мысалы 2800000.',
  'err.bdNumber': 'Биіктік блоктардың бүтін саны болуы керек, мысалы 2800000.',
  'err.bdLow': 'Биіктік 419200-ден кем болмайды (Sapling shielded төлемдерінің басы).',
  'err.bdHigh': 'Мұндай блок әлі жоқ. Қазір желі шамамен {tip} биіктігінде.',

  'progress.title': 'Блокчейнді браузеріңізде сканерлеп жатырмыз',
  'progress.long': 'Бұл бірнеше минутқа созылуы мүмкін. Бетбелгіні жаппай, басқа іспен айналыса беріңіз.',
  'progress.cancel': 'Болдырмау',
  'stage.init': 'Zcash криптографиясын (WASM) жүктеп жатыр…',
  'stage.syncing': 'Блоктарды сканерлеп, ноталарыңыздың шифрын ашып жатыр…',
  'stage.enhancing': 'Мемо мен комиссия үшін толық транзакцияларды жүктеп жатыр…',
  'stage.reading': 'Тарихты оқып жатыр…',
  'stage.done': 'Журналды құрастырып жатыр…',
  'progress.cancelled': 'Күту тоқтатылды. Әмиянды сканерлеу фондық режимде жалғасуы мүмкін.',
  'progress.prices': 'USD және KZT бағамдары жүктелуде…',

  'fail.title.network': 'Блок сервері жауап бермейді',
  'fail.do.network': 'Интернетті тексеріп, «Қайталау» түймесін басыңыз. Көмектеспесе, ашық сервер қолжетімсіз болуы мүмкін: үлгі деректерді қараңыз.',
  'fail.title.wasm': 'Бұл сайтта сканер әлі орнатылмаған',
  'fail.do.wasm': 'Үлгі деректерді қараңыз немесе JSON файлын жүктеңіз.',
  'fail.title.isolation': 'Браузер сканерді бұғаттады',
  'fail.do.isolation': 'Сайтты README ішіндегі сілтеме арқылы ашып (оған арнайы қауіпсіздік тақырыптары керек), қайталап көріңіз.',
  'fail.title.key': 'Әмиян бұл кілтті қабылдамады',
  'fail.do.key': 'Бұл дұрыс желінің толық көру кілті екенін тексеріп, оны толық қайта көшіріңіз.',
  'fail.title.import': 'Файлды оқу мүмкін болмады',
  'fail.do.import': 'Әмиян операцияларының тізімі бар UTF-8 кодтауындағы JSON файлын таңдаңыз.',
  'fail.title.generic': 'Сканерлеу кезінде бірдеңе дұрыс болмады',
  'fail.do.generic': '«Қайталау» түймесін басыңыз. Қайталанса, үлгі деректерді қарап, не болғанын бізге жазыңыз.',
  'fail.keyErased': 'Қауіпсіздік үшін кілт өрістен өшірілді: қайталау алдында оны қайта қойыңыз.',
  'fail.details': 'Техникалық мәліметтер',
  'fail.retry': 'Қайталау',

  'res.source.sample': 'Дереккөз: үлгі деректер',
  'res.source.webzjs': 'Дереккөз: блокчейнді сканерлеу ({net})',
  'res.source.import': 'Дереккөз: {file} файлы',
  'res.keyErased': 'Сканерлеуден кейін кілт жадтан өшірілді.',
  'res.new': 'Жаңа сканерлеу',
  'net.main': 'mainnet',
  'net.test': 'testnet',
  'sample.banner': 'Үлгі деректер · Sample data',
  'sample.bannerText': 'Ойдан шығарылған дизайн студиясы, бағамдар мысал үшін. Өз операцияларыңызды көру үшін нақты көру кілтін қойыңыз.',

  'totals.title': 'Кезең қорытындысы',
  'income': 'Кіріс',
  'expense': 'Шығыс',
  'expenses': 'Шығыстар',
  'fee': 'Комиссия',
  'fees': 'Комиссиялар',
  'transfer': 'Ішкі аударым',
  'transfer.short': 'Ішкі',
  'net': 'Нәтиже',
  'totals.missing': 'USD немесе KZT бағамы жоқ ({n}). Әр валютаның қорытындысына бағамы белгілі операциялар ғана кіреді.',
  'totals.incomplete': 'Комиссия белгісіз ({n}). Белгіленген операцияларды әмиянмен салыстырыңыз.',
  'totals.transfers': 'Ішкі аударымдар (қайтарым, shielding): {n}, кіріс немесе шығыс болып саналмайды.',

  'filter.legend': 'Кезең',
  'filter.from': 'Бастап',
  'filter.to': 'Дейін',
  'filter.reset': 'Кезеңді тазалау',
  'csv.button': 'CSV жүктеу',
  'csv.warn': 'Файлда txid бар. Оны тек бухгалтермен бөлісіңіз.',
  'csv.done': 'CSV жүктелді: {file}',

  'journal.title': 'Операциялар журналы',
  'col.date': 'Күні',
  'col.type': 'Түрі',
  'col.amount': 'Сомасы, ZEC',
  'col.usd': 'Сомасы, USD',
  'col.fiat': 'Сомасы, KZT / USD',
  'col.incomeFiat': 'Кіріс, KZT / USD',
  'col.expenseFiat': 'Шығыстар, KZT / USD',
  'col.fee': 'Комиссия, ZEC',
  'col.memo': 'Төлем мақсаты',
  'col.pool': 'Пул',
  'col.balance': 'Қалдық, ZEC',
  'col.txid': 'txid',
  'row.pending': 'күтуде',
  'row.noMemo': 'мемо жоқ',
  'row.feeUnknown': 'комиссия белгісіз',
  'row.typeAria': 'Осы операцияның түрі',
  'row.copy': 'txid көшіру',
  'row.copied': 'txid көшірілді',
  'total.row': 'Кезең бойынша барлығы',
  'pool.mixed': 'аралас',
  'pool.unknown': 'белгісіз',

  'empty.title': 'Операциялар табылмады',
  'empty.why': 'Көбіне birthday әмиянның алғашқы операциясынан кеш көрсетілген немесе кілт басқа желіге тиесілі.',
  'empty.action': 'Birthday өзгерту',
  'empty.whyImport': 'Файлда операциялар жоқ. Әмиянның дұрыс шоты экспортталғанын тексеріңіз.',
  'empty.actionImport': 'Басқа файл жүктеу',
  'empty.keyAgain': 'Сканерлеуден кейін кілт өшірілді: оны қайта қойып, ертерек биіктікті көрсетіңіз.',
  'empty.period': 'Бұл кезеңде операциялар жоқ.',

  'months.title': 'Айлар бойынша',
  'col.month': 'Ай',
  'col.incomeZec': 'Кіріс, ZEC',
  'col.incomeUsd': 'Кіріс, USD',
  'col.expenseZec': 'Шығыстар, ZEC',
  'col.expenseUsd': 'Шығыстар, USD',
  'col.feesZec': 'Комиссиялар, ZEC',

  'foot.source': 'Бастапқы код',
  'foot.commit': 'коммит {sha}',
  'foot.local': 'Толығымен браузеріңізде жұмыс істейді. Zcash Build Weekend 2026 кезінде жасалды.',
  'kk.draft': 'Қазақша аударма: жоба нұсқасы',
};

const DICTS: Record<Lang, Dict> = { en, ru, kk };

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
  kk: {
    tx: { one: '{n} операция', other: '{n} операция' },
    row: { one: '{n} жол', other: '{n} жол' },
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
  if (nav.startsWith('kk')) return 'kk';
  return 'en';
}

export const getLang = (): Lang => current;

export const locale = (): string => LOCALE[current];

// Kazakh dates are formatted by hand ("2026 ж. 19 жел."), so they look the same in every browser.
const KK_MONTHS_SHORT = ['қаң.', 'ақп.', 'нау.', 'сәу.', 'мам.', 'мау.', 'шіл.', 'там.', 'қыр.', 'қаз.', 'қар.', 'жел.'];
const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];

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
  }).format(n);
}

/** "1 234 567,50 ₸" in ru/kk, "₸1,234,567.50" in en. */
export function fmtKzt(n: number | null): string {
  if (n == null) return '—';
  return new Intl.NumberFormat(locale(), {
    style: 'currency', currency: 'KZT', currencyDisplay: 'narrowSymbol',
  }).format(n);
}

/** "2026-12-19" (UTC) → "19 дек. 2026 г." / "Dec 19, 2026". */
export function fmtDate(isoDay: string): string {
  if (!isoDay) return '';
  const d = new Date(`${isoDay}T00:00:00Z`);
  if (current === 'kk') return `${d.getUTCFullYear()} ж. ${d.getUTCDate()} ${KK_MONTHS_SHORT[d.getUTCMonth()]}`;
  const out = new Intl.DateTimeFormat(locale(), {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(d);
  return current === 'ru' ? out.replace(/\s*г\.$/, '') : out; // "19 дек. 2026" (G5)
}

/** "2026-12" → "дек. 2026 г." / "Dec 2026". */
export function fmtMonth(ym: string): string {
  const d = new Date(`${ym}-01T00:00:00Z`);
  if (current === 'kk') return `${d.getUTCFullYear()} ж. ${KK_MONTHS[d.getUTCMonth()]}`;
  return new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}
