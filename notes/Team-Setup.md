# Как подключиться к заметкам

Назад: [[00-Index]]

Заметки лежат в GitHub, в ветке `notes`. Для них нужна **отдельная папка** `BAN-notes`, не та, где твой код: автосохранение коммитит всё, что лежит в папке.

## Назар: пригласить человека
1. Спроси у него логин на GitHub.
2. Открой [настройки доступа](https://github.com/Nazarbek01/BAN-team-Zcash/settings/access), это Settings → Collaborators.
3. Нажми **Add people**, введи логин, подтверди.
4. Он принимает приглашение из письма или по [этой ссылке](https://github.com/Nazarbek01/BAN-team-Zcash/invitations). Приглашение живёт 7 дней.

## Каждый: один раз
1. Прими приглашение на GitHub.
2. Поставь [Obsidian](https://obsidian.md/download) и [git](https://git-scm.com/downloads).
3. Только Mac: поставь [GitHub CLI](https://cli.github.com) и выполни в терминале `gh auth login` (GitHub.com → HTTPS → вход через браузер). На Windows окно входа появится само при первой отправке.
4. В терминале выполни:
   ```
   git clone -b notes https://github.com/Nazarbek01/BAN-team-Zcash BAN-notes
   ```
   Если git ещё не знает тебя, он попросит имя и email. Репозиторий публичный, email в коммитах видно всем.
5. Obsidian → **Открыть папку как хранилище** (Open folder as vault) → папка `notes` внутри `BAN-notes`.

## Автосинхронизация
1. Настройки → Сторонние плагины (Community plugins) → выключи **Безопасный режим** (Restricted mode).
2. Обзор (Browse) → найди **Git** (автор Vinzent) → Install → Enable.
3. В настройках Git, раздел **Automatic**:
   - Auto commit-and-sync interval: `5`
   - Auto pull interval: `5`

Вручную: `Ctrl+P` (на Mac `Cmd+P`) → **Git: Commit-and-sync**.

## Правила
- В [[Status]] меняй только свой блок.
- В ветке `notes` только заметки. Код идёт в свои ветки `feat/...`.
- Репозиторий публичный: никаких seed, ключей и паролей.

Платный вариант без git: [Obsidian Sync](https://obsidian.md/sync), подписка нужна каждому.
