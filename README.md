# AniMan — аніме та манга українською

[![Pipeline](https://gitlab.com/vt221_zoa/animan/badges/main/pipeline.svg)](https://gitlab.com/vt221_zoa/animan/-/pipelines)
[![Coverage](https://gitlab.com/vt221_zoa/animan/badges/main/coverage.svg)](https://gitlab.com/vt221_zoa/animan/-/pipelines)

## Опис проєкту

**AniMan** — українська онлайн-енциклопедія аніме та манги: каталог із рейтингами й рецензіями,
персональні рекомендації, календар виходу серій і власні списки перегляду. Проєкт вирішує брак
якісного україномовного ресурсу, поєднуючи каталогізацію творів із гібридною рекомендаційною
системою та інтелектуальним пошуком природною мовою.

## Живий застосунок

🌐 **URL:** https://animan-pi.vercel.app
☁️ **Хостинг:** Vercel (production) + Neon (PostgreSQL)

## Можливості

- 📚 **Каталог** аніме, манги, персонажів, людей, студій і видавництв з фільтрами та сортуванням
- ⭐ **Списки користувача** зі статусами, оцінками та прогресом перегляду/читання
- 🎯 **Гібридні рекомендації** (контентні + колаборативні, жанрова спорідненість, MMR, баєсівська якість)
- 🔎 **Інтелектуальний пошук** природною мовою (LLM з резервуванням провайдерів і кешуванням)
- 📅 **Календар і сповіщення** про вихід нових серій (синхронізація з AniList)
- 👤 **Автентифікація**: логін/пароль (scrypt) + сесійний токен (HMAC) + OAuth Google та X
- 💬 **Рецензії, коментарі, улюблене** та пропозиції правок із модерацією
- 🛠️ **Адмін-панель**: керування контентом, аудит якості медіа, модерація пропозицій

## Технологічний стек

- **Фреймворк:** Next.js 16 (App Router, React Server Components)
- **Frontend:** React 19, TypeScript, Tailwind CSS v4
- **База даних:** PostgreSQL (Neon, serverless) через Prisma 7 (driver adapter `@prisma/adapter-pg`)
- **Зберігання зображень:** Cloudinary
- **AI-пошук:** OpenAI → OpenRouter (ланцюг провайдерів із резервуванням)
- **Зовнішні дані:** AniList GraphQL API (розклад виходу серій)
- **Тестування:** Vitest + `@vitest/coverage-v8`, Apache JMeter (навантажувальний план)
- **Інструменти:** ESLint, Husky, commitlint, tsx
- **CI/CD:** GitLab CI/CD (gitlab.com)
- **Хостинг:** Vercel

## Швидкий старт

> Вимоги: Node.js 20+, npm, доступ до PostgreSQL (локально або Neon).

```bash
# Клонування
git clone https://gitlab.com/vt221_zoa/animan.git
cd animan

# Встановлення залежностей
npm install

# Скопіюйте приклад env і заповніть значення (див. розділ «Змінні оточення»)
cp .env.example .env.local

# Генерація Prisma-клієнта
npx prisma generate

# Застосування (пуш) локальної схеми Prisma до БД із DATABASE_URL.
# Увага: db push змінює схему в БД і може видалити дані — лише для нової/dev-бази.
npx prisma db push

# Запуск локально → http://localhost:3000
npm run dev

# Тести
npm test               # юніт-тести (vitest)
npm run test:coverage  # юніт-тести з покриттям
npm run test:integration  # інтеграційні тести (потрібна жива БД)
```

## Змінні оточення

Скопіюйте `.env.example` → `.env.local` і заповніть значення; у CI/CD та Vercel — через їхні Variables. Повний перелік ключів — у `.env.example`, нижче — призначення основних (**без значень**).

| Змінна | Призначення |
| --- | --- |
| `DATABASE_URL` | Рядок підключення до PostgreSQL (Neon) |
| `AUTH_SECRET` | Підпис сесійного токена (HMAC), щонайменше 32 символи |
| `NEXT_PUBLIC_SITE_URL` | Публічний базовий URL застосунку (canonical/OG) |
| `OAUTH_REDIRECT_BASE_URL` | Базовий URL для OAuth-колбеків |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth через Google |
| `X_CLIENT_ID`, `X_CLIENT_SECRET` | OAuth через X |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Зберігання та оптимізація зображень |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_API_KEY` | Клієнтські ключі Cloudinary |
| `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `OPENAI_BASE_URL` | Основний провайдер AI-пошуку |
| `OPENROUTER_API_KEY`, `AI_CHAT_MODELS`, `AI_HTTP_REFERER`, `AI_APP_TITLE` | Резервний провайдер AI-пошуку |
| `CRON_SECRET` | Авторизація крон-роуту розсилки сповіщень |

## Корисні npm-скрипти

| Команда | Опис |
| --- | --- |
| `npm run dev` | Локальний dev-сервер |
| `npm run build` | `prisma generate` + `next build` |
| `npm run lint` | Статичний аналіз (ESLint) |
| `npm run test:coverage` | Юніт-тести з покриттям |
| `npm run test:integration` | Інтеграційні тести (жива БД) |
| `npm run anilist:sync` | Синхронізація розкладу серій з AniList |
| `npm run media:quality` | Аудит якості медіаданих |
| `npm run recommendations:evaluate` | Офлайн-оцінка якості рекомендацій |

## CI/CD

GitLab CI/CD (`.gitlab-ci.yml` + `.gitlab/ci/*.yaml`). Працює кілька пайплайнів.

### Основний пайплайн — push у `main` або merge request

4 стадії:

1. **lint** — `eslint` (статичний аналіз).
2. **test** — `tsc --noEmit` + `test:coverage` (відсоток рядків → badge); інтеграційні тести — окрема **ручна** джоба (потребує живу БД).
3. **build** — `prisma generate` + `next build` (перевірка, що проєкт збирається).
4. **db** — `prisma db push` (**ручна** джоба, без `--accept-data-loss`) для застосування схеми до Neon.

Деплой виконує сам Vercel (Git-інтеграція з репозиторієм): push у `main` → production, інші гілки → preview.

### Заплановані пайплайни — GitLab → Pipeline schedules

- **anilist:sync** (`SCHEDULE_TASK=anilist`) — щодня: синхронізація розкладу виходу серій з AniList;
- **notify:episodes** (`SCHEDULE_TASK=notify`) — щогодини: розсилка сповіщень про нові епізоди.

## Структура проєкту

```
animan/
├── src/
│   ├── app/          ← маршрути (App Router): (home), (media), (user), admin, api…
│   ├── features/     ← фічі за папками: recommendations, search, auth, notifications, calendar…
│   ├── components/   ← спільні UI-компоненти (ui, media, form…)
│   ├── lib/          ← prisma, auth, ai, cloudinary, data-шар і хелпери
│   ├── hooks/        ← React-хуки
│   ├── styles/       ← глобальні стилі (Tailwind v4)
│   ├── types/        ← спільні типи
│   └── generated/    ← згенерований Prisma-клієнт
├── prisma/           ← schema.prisma
├── scripts/          ← tsx-скрипти (anilist-sync, media-quality…)
├── __tests__/        ← тести (vitest); __tests__/integration — інтеграційні
├── jmeter/           ← навантажувальний план (Apache JMeter)
├── public/           ← статика
├── .gitlab/ci/       ← джоби CI (lint, test, build, db, anilist, notify)
├── .gitlab-ci.yml    ← опис пайплайну
├── vercel.json       ← конфігурація Vercel
└── README.md         ← цей файл
```

## Тестування

- **Юніт-тести** (`__tests__/`) — чиста логіка (рекомендації, пошук, календар, сповіщення, favorites, зміна паролю); не звертаються до БД.
- **Інтеграційні тести** (`__tests__/integration/`) — сценарії з реальною БД через `DATABASE_URL`.
- **Покриття** — `@vitest/coverage-v8`; відсоток рядків публікується як badge у пайплайні.
- **Навантажувальне тестування** — план Apache JMeter у теці `jmeter/`.

## Автор

**Залозний Олександр**, група ВТ-22-1 — кваліфікаційна робота, Державний університет «Житомирська політехніка».
