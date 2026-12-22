# Вимірювання швидкості

Плани Apache JMeter 5.6 для порівняння моноліту (коміт `c10c902`) і версії з сервісами. Виконують лише запити на читання.

| Файл | Що вимірює |
|---|---|
| `single.jmx` | Час відповіді сторінок для одного користувача |
| `mixed.jmx` | Час відповіді каталогу, поки інші користувачі відкривають рекомендації |
| `sessions.mjs` | Готує сесії користувачів для планів |

1. Зберіть і запустіть застосунок через `npm run build` і `npm run start -w @animan/web`, а також обидва сервіси. На час тесту задайте окремий `AUTH_SECRET`.
2. Підготуйте сесії з тим самим секретом. Потрібні користувачі, які мають твори у списках: `node benchmarks/sessions.mjs sessions.csv <userId> [userId...]`.
3. Запустіть план:

```bash
jmeter -n -t benchmarks/single.jmx -l single.jtl -JPORT=3000 -JSESSIONS=/повний/шлях/sessions.csv -JLOOPS=8 -Jsampleresult.default.encoding=UTF-8
jmeter -n -t benchmarks/mixed.jmx -l mixed.jtl -JPORT=3000 -JSESSIONS=/повний/шлях/sessions.csv -JREC_THREADS=8 -JDURATION=30 -Jsampleresult.default.encoding=UTF-8
```

Файл сесій дає вхід без пароля, тому видаліть його після тесту. Порівнюючи версії, врахуйте кількість з'єднань із базою: кожен процес має власний пул.
