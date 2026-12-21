import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";

type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type GetAllStudios = typeof import("../../src/lib/data/studios").getAllStudios;
type GetAllPublishers = typeof import("../../src/lib/data/publishers").getAllPublishers;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);
        if (existsSync(envPath)) loadEnvFile(envPath);
    }
}

let prisma: PrismaClient;
let getAllStudios: GetAllStudios;
let getAllPublishers: GetAllPublishers;

beforeAll(async () => {
    loadLocalEnv();
    const imports = await Promise.all([
        import("../../src/lib/prisma"),
        import("../../src/lib/data/studios"),
        import("../../src/lib/data/publishers"),
    ]);
    prisma = imports[0].prisma;
    getAllStudios = imports[1].getAllStudios;
    getAllPublishers = imports[2].getAllPublishers;
});

afterAll(async () => {
    await prisma?.$disconnect();
});

describe("studio/publisher catalog name filter", () => {
    test("getAllStudios filters by name (insensitive)", async () => {
        const all = await getAllStudios();
        if (all.length === 0) return;
        const needle = all[0].name.slice(0, 2).toLowerCase();
        const filtered = await getAllStudios(needle);
        expect(filtered.length).toBeGreaterThan(0);
        expect(filtered.length).toBeLessThanOrEqual(all.length);
        for (const studio of filtered) expect(studio.name.toLowerCase()).toContain(needle);
    });

    test("getAllPublishers filters by name (insensitive)", async () => {
        const all = await getAllPublishers();
        if (all.length === 0) return;
        const needle = all[0].name.slice(0, 2).toLowerCase();
        const filtered = await getAllPublishers(needle);
        expect(filtered.length).toBeGreaterThan(0);
        expect(filtered.length).toBeLessThanOrEqual(all.length);
        for (const publisher of filtered) expect(publisher.name.toLowerCase()).toContain(needle);
    });
});
