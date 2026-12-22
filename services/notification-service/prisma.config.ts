import {defineConfig} from "prisma/config";

// Адресу бази не вказано навмисно: сервіс лише генерує клієнт.
// Без неї `prisma db push` і `prisma migrate` звідси не виконаються.
export default defineConfig({
    schema: "prisma/schema.prisma",
});
