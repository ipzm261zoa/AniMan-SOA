// Готує сесії для навантажувального тесту: node sessions.mjs <файл.csv> <userId> [userId...]
// Секрет береться з AUTH_SECRET і має збігатися з секретом запущеного застосунку.
import {createHmac} from "node:crypto";
import {writeFileSync} from "node:fs";

const [file, ...userIds] = process.argv.slice(2);
const secret = process.env.AUTH_SECRET;

if (!file || userIds.length === 0 || !secret) {
    console.error("Використання: AUTH_SECRET=... node sessions.mjs <файл.csv> <userId> [userId...]");
    process.exit(1);
}

const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
const tokens = userIds.map((userId) => {
    const payload = Buffer.from(JSON.stringify({userId, roles: [], expiresAt})).toString("base64url");

    return `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
});

writeFileSync(file, `${tokens.join("\n")}\n`);
