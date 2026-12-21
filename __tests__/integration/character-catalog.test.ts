import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";

// Інтеграційний тест: ходить у реальну БД. Вантажимо env і ДИНАМІЧНО імпортуємо модулі
// після loadLocalEnv(), бо pg-адаптер у @/lib/prisma читає DATABASE_URL на старті модуля.
type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type GetCharacterCatalogPage = typeof import("../../src/features/characters/data/characterCatalog").getCharacterCatalogPage;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);
        if (existsSync(envPath)) {
            loadEnvFile(envPath);
        }
    }
}

let prisma: PrismaClient;
let getCharacterCatalogPage: GetCharacterCatalogPage;

beforeAll(async () => {
    loadLocalEnv();
    const imports = await Promise.all([
        import("../../src/lib/prisma"),
        import("../../src/features/characters/data/characterCatalog"),
    ]);
    prisma = imports[0].prisma;
    getCharacterCatalogPage = imports[1].getCharacterCatalogPage;
});

afterAll(async () => {
    await prisma?.$disconnect();
});

describe("getCharacterCatalogPage", () => {
    test("returns a paginated shape and respects perPage", async () => {
        const page = await getCharacterCatalogPage({search: "", sort: "name", types: []}, {page: 1, perPage: 5});
        expect(page.items.length).toBeLessThanOrEqual(5);
        expect(page.page).toBe(1);
        expect(page.perPage).toBe(5);
        expect(typeof page.total).toBe("number");
        expect(page.totalPages).toBe(Math.max(1, Math.ceil(page.total / 5)));
    });

    test("type=anime returns only characters that appear in anime", async () => {
        const page = await getCharacterCatalogPage({search: "", sort: "appearances", types: ["anime"]}, {page: 1, perPage: 50});
        for (const character of page.items) {
            expect(character._count.animes).toBeGreaterThan(0);
        }
    });
});
