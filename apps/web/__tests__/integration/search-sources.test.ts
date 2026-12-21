import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";
import type {SearchEntityType} from "../../src/features/search/types";

type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type SearchByType = typeof import("../../src/features/search/data/searchSources").searchByType;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);
        if (existsSync(envPath)) loadEnvFile(envPath);
    }
}

let prisma: PrismaClient;
let searchByType: SearchByType;

beforeAll(async () => {
    loadLocalEnv();
    const imports = await Promise.all([
        import("../../src/lib/prisma"),
        import("../../src/features/search/data/searchSources"),
    ]);
    prisma = imports[0].prisma;
    searchByType = imports[1].searchByType;
});

afterAll(async () => {
    await prisma?.$disconnect();
});

const TYPES: SearchEntityType[] = ["anime", "manga", "character", "people", "studio", "publisher"];

describe("searchByType", () => {
    test("порожній/короткий запит → []", async () => {
        expect(await searchByType("anime", "")).toEqual([]);
        expect(await searchByType("anime", "a")).toEqual([]);
    });

    for (const type of TYPES) {
        test(`${type}: форма результату + ліміт`, async () => {
            const results = await searchByType(type, "na", 5);
            expect(results.length).toBeLessThanOrEqual(5);
            for (const item of results) {
                expect(typeof item.id).toBe("number");
                expect(typeof item.title).toBe("string");
                expect(item.title.length).toBeGreaterThan(0);
                expect(item.href.startsWith(`/${type}/`)).toBe(true);
            }
        });
    }
});
