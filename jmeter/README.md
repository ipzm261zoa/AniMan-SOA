# Інтеграційні тести API (Apache JMeter)

План `AniMan.jmx` перевіряє ключові HTTP-ендпоінти вебплатформи через реальні запити з перевіркою кодів відповіді (Response Assertion).

## Що перевіряється

| # | Запит | Метод | Авторизація | Очікувано |
|---|-------|-------|-------------|-----------|
| 1 | `/api/search?type=anime&q=naruto` | GET | — (публічний) | 200 |
| 2 | `/api/auth/login` | POST | — (видає cookie сесії) | 200 |
| 3 | `/api/user-list/anime/{id}` | PUT | cookie `AniMan_session` | 200 |
| 4 | `/api/content-suggestions` | POST | cookie `AniMan_session` | 200 |
| 5 | `/api/cron/notify-episodes` | GET | `Authorization: Bearer` | 200 |

Сесія тримається в **HTTP Cookie Manager**: запит №2 (логін) встановлює cookie `AniMan_session`, який автоматично використовується в №3–4.

## Передумови

1. Встановлений [Apache JMeter](https://jmeter.apache.org/) 5.x (потрібна Java 8+).
2. Запущений застосунок: `npm run dev` (dev-сервер на `http://localhost:3000`) з доступом до dev-БД.
3. Існуючий тестовий обліковий запис (email + пароль) — або заздалегідь зареєстрований, або через ендпоінт `/api/auth/register`.

## Налаштування змінних

Змінні задано в плані (Test Plan → User Defined Variables) — зміни під своє середовище:

| Змінна | За замовчуванням | Призначення |
|--------|------------------|-------------|
| `PROTOCOL` / `HOST` / `PORT` | `http` / `localhost` / `3000` | Адреса застосунку |
| `EMAIL` / `PASSWORD` | `test@example.com` / `changeme` | Тестовий акаунт для входу |
| `ANIME_ID` | `1` | Наявний id аніме для списку та пропозиції |
| `CRON_SECRET` | `your-cron-secret` | Має збігатися з `CRON_SECRET` у `.env` |

Можна перевизначати через CLI без редагування файлу: `-JEMAIL=...`.

## Запуск

**GUI (для розробки й перегляду):**
```bash
jmeter -t jmeter/AniMan.jmx
```
Натисни ▶ — результати у «View Results Tree».

**CLI (для звіту/CI):**
```bash
jmeter -n -t jmeter/AniMan.jmx -l jmeter/results.jtl -e -o jmeter/report
```
`-l` — лог результатів, `-e -o` — генерація HTML-звіту в `jmeter/report/`.

## Примітки

- Якщо логін повертає 401 — перевір `EMAIL`/`PASSWORD` (акаунт має існувати в dev-БД).
- Якщо №5 повертає 401 — `CRON_SECRET` не збігається з `.env`.
- План навмисно однопотоковий (1 користувач, 1 ітерація) — це функціональна перевірка ендпоінтів. Для навантажувального тесту збільш `num_threads` і `loops` у Thread Group.
- `results.jtl` і `report/` додавати в репозиторій не потрібно.
