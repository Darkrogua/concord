# Concord — сервис согласований

MVP системы согласования документов. Автор собирает согласование из разделов и блоков, назначает согласователей и запускает голосование. Участники отвечают «Да» или «Нет»; при отказе комментарий обязателен.

## Стек

- **Приложение**: Next.js 15, React 19, TypeScript
- **База данных**: SQLite, Prisma
- **Почта**: встроенный ящик `/mailbox`, при необходимости SMTP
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

Регистрация требует подтверждения email. Ссылку можно открыть из `/mailbox`.

## Локальная разработка без Docker

Нужен Node.js 22.

```bash
cd web
cp .env.example .env
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Проверка бизнес-правил:

```bash
cd web && npm test
```
