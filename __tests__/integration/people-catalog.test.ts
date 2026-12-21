import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";

// Інтеграційний тест (реальна БД). Динамічний імпорт після loadLocalEnv() — див. character-catalog.test.ts.
type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type GetPeopleCatalogPage = typeof import("../../src/features/people/data/peopleCatalog").getPeopleCatalogPage;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);
        if (existsSync(envPath)) {
            loadEnvFile(envPath);
        }
    }
}

let prisma: PrismaClient;
let getPeopleCatalogPage: GetPeopleCatalogPage;

beforeAll(async () => {
    loadLocalEnv();
    const imports = await Promise.all([
        import("../../src/lib/prisma"),
        import("../../src/features/people/data/peopleCatalog"),
    ]);
    prisma = imports[0].prisma;
    getPeopleCatalogPage = imports[1].getPeopleCatalogPage;
});

afterAll(async () => {
    await prisma?.$disconnect();
});

describe("getPeopleCatalogPage", () => {
    test("returns a paginated shape and respects perPage", async () => {
        const page = await getPeopleCatalogPage({search: "", sort: "name", types: []}, {page: 1, perPage: 5});
        expect(page.items.length).toBeLessThanOrEqual(5);
        expect(page.perPage).toBe(5);
        expect(page.totalPages).toBe(Math.max(1, Math.ceil(page.total / 5)));
    });

    test("type=voice returns only people with voice roles", async () => {
        const page = await getPeopleCatalogPage({search: "", sort: "works", types: ["voice"]}, {page: 1, perPage: 50});
        for (const person of page.items) {
            expect(person._count.voiceRoles).toBeGreaterThan(0);
        }
    });

    test("type=DIRECTOR returns a non-empty subset with real rows", async () => {
        const all = await getPeopleCatalogPage({search: "", sort: "name", types: []}, {page: 1, perPage: 1});
        const directors = await getPeopleCatalogPage({search: "", sort: "name", types: ["DIRECTOR"]}, {page: 1, perPage: 50});
        expect(directors.total).toBeGreaterThan(0);
        expect(directors.total).toBeLessThanOrEqual(all.total);
        // findMany (не лише count) має повертати справжні рядки тієї форми, яку рендерить сторінка.
        expect(directors.items.length).toBeGreaterThan(0);
        for (const person of directors.items) {
            expect(typeof person.id).toBe("number");
            expect(person._count.animeWorks + person._count.mangaWorks).toBeGreaterThanOrEqual(0);
        }
    });
});
