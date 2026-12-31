# Concord — сервис согласований

MVP системы согласования документов. Автор собирает согласование из разделов и блоков, назначает согласователей и запускает голосование. Участники отвечают «Да» или «Нет»; при отказе комментарий обязателен.

## Стек

- **Приложение**: Next.js 15, React 19, TypeScript
- **База данных**: SQLite, Prisma
- **Почта**: SMTP (Mail.ru и др.) или локальный ящик `/mailbox` без SMTP
- **Файлы**: локальное хранилище

Стек выбран вместо прежних Laravel + Vue, чтобы MVP поднимался одной командой Docker Compose, без отдельного PHP-окружения, очередей Redis и ключа PrimeVue. Бизнес-логика, русскоязычный интерфейс и решения UI из Figma/ветки `john` сохранены.

Документация продукта лежит в [`concord/`](concord/).

## Запуск

```bash
docker compose up --build
```

После старта:

- приложение: http://localhost:3000
- письма: http://localhost:3000/mailbox

Демо-пользователи, пароль `password`:

- `author@concord.local`
- `approver@concord.local`
- `lawyer@concord.local`

Регистрация требует подтверждения email. В локальном режиме ссылку можно открыть из `/mailbox`; на сервере с SMTP письма уходят на реальный адрес.

### Почта через Mail.ru SMTP (продакшен)

Задайте переменные окружения **только на сервере** (в репозитории — плейсхолдеры в `web/.env.example`):

| Переменная | Назначение |
|------------|------------|
| `SMTP_HOST` | `smtp.mail.ru` |
| `SMTP_PORT` | `465` (implicit TLS, рекомендуется) или `587` (STARTTLS) |
| `SMTP_SECURE` | `true` для порта 465; для 587 — `false` (STARTTLS включается автоматически) |
| `SMTP_USER` | Полный адрес ящика, например `your-account@bk.ru` |
| `SMTP_PASS` | Пароль приложения или пароль почты |
| `SMTP_FROM` | Отправитель, например `Concord <your-account@bk.ru>` |
| `MAIL_PREVIEW` | `false` — отключает публичный просмотр `/mailbox` |
| `APP_URL` | Публичный URL сайта для ссылок в письмах |

При `MAIL_PREVIEW=false` и настроенных `SMTP_HOST` + `SMTP_USER` + `SMTP_PASS` страница `/mailbox` и API `/api/mailbox` возвращают 404 для всех посетителей без входа; письма в БД для отладки не сохраняются.

## Локальная разработка без Docker

Нужен Node.js 22.

```bash
cd web
cp .env.example .env
# Для локальной работы оставьте SMTP_HOST пустым и MAIL_PREVIEW=true
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Проверка бизнес-правил:

```bash
cd web && npm test
```
