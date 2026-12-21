import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";

type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type RouteGet = typeof import("../../src/app/api/search/route").GET;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);
        if (existsSync(envPath)) loadEnvFile(envPath);
    }
}

let prisma: PrismaClient;
let GET: RouteGet;

beforeAll(async () => {
    loadLocalEnv();
    const imports = await Promise.all([
        import("../../src/lib/prisma"),
        import("../../src/app/api/search/route"),
    ]);
    prisma = imports[0].prisma;
    GET = imports[1].GET;
});

afterAll(async () => {
    await prisma?.$disconnect();
});

const call = (qs: string) => GET(new Request(`http://localhost/api/search?${qs}`));

describe("GET /api/search", () => {
    test("невалідний type → 400", async () => {
        const res = await call("type=nope&q=na");
        expect(res.status).toBe(400);
    });

    test("короткий запит → порожньо", async () => {
        const res = await call("type=anime&q=a");
        expect((await res.json()).results).toEqual([]);
    });

    test("валідний запит → {type, results[]}", async () => {
        const res = await call("type=anime&q=na");
        const body = await res.json();
        expect(body.type).toBe("anime");
        expect(Array.isArray(body.results)).toBe(true);
    });
});
