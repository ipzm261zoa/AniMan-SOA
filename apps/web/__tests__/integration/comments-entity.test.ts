import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";

// Інтеграційний тест Phase 2b: ходить у реальну БД. Вантажимо env і ДИНАМІЧНО імпортуємо
// модулі після loadLocalEnv(), бо pg-адаптер у @/lib/prisma читає DATABASE_URL на старті.
// Кожен тест самоочисний: створений коментар видаляється у finally.
type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type GetMediaComments = typeof import("../../src/features/comments/data/comments").getMediaComments;
type CommentEntityColumns = typeof import("../../src/features/comments/helpers/commentTarget").commentEntityColumns;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);
        if (existsSync(envPath)) {
            loadEnvFile(envPath);
        }
    }
}

let prisma: PrismaClient;
let getMediaComments: GetMediaComments;
let commentEntityColumns: CommentEntityColumns;

beforeAll(async () => {
    loadLocalEnv();
    const imports = await Promise.all([
        import("../../src/lib/prisma"),
        import("../../src/features/comments/data/comments"),
        import("../../src/features/comments/helpers/commentTarget"),
    ]);
    prisma = imports[0].prisma;
    getMediaComments = imports[1].getMediaComments;
    commentEntityColumns = imports[2].commentEntityColumns;
});

afterAll(async () => {
    await prisma?.$disconnect();
});

describe("comments on character/people (Phase 2b)", () => {
    test("character comment persists with characterId, is read back, then removed", async () => {
        const user = await prisma.user.findFirst({select: {id: true}});
        const character = await prisma.characters.findFirst({select: {id: true}});
        expect(user, "needs at least one user in DB").toBeTruthy();
        expect(character, "needs at least one character in DB").toBeTruthy();
        if (!user || !character) return;

        const created = await prisma.comment.create({
            data: {
                content: "__phase2b integration test character__",
                userId: user.id,
                ...commentEntityColumns("character", character.id),
                reviewId: null,
                parentId: null,
            },
            select: {id: true, animeId: true, mangaId: true, characterId: true, peopleId: true},
        });

        try {
            // лише characterId виставлено, решта null
            expect(created.characterId).toBe(character.id);
            expect(created.animeId).toBeNull();
            expect(created.mangaId).toBeNull();
            expect(created.peopleId).toBeNull();

            const page = await getMediaComments("character", character.id);
            expect(page.comments.some((comment) => comment.id === created.id)).toBe(true);
            expect(page.totalCount).toBeGreaterThan(0);
        } finally {
            await prisma.comment.delete({where: {id: created.id}});
        }

        const after = await getMediaComments("character", character.id);
        expect(after.comments.some((comment) => comment.id === created.id)).toBe(false);
    });

    test("people comment is isolated from the character query (no column leakage)", async () => {
        const user = await prisma.user.findFirst({select: {id: true}});
        const person = await prisma.people.findFirst({select: {id: true}});
        if (!user || !person) return;

        const created = await prisma.comment.create({
            data: {
                content: "__phase2b integration test people__",
                userId: user.id,
                ...commentEntityColumns("people", person.id),
                reviewId: null,
                parentId: null,
            },
            select: {id: true, animeId: true, mangaId: true, characterId: true, peopleId: true},
        });

        try {
            expect(created.peopleId).toBe(person.id);
            expect(created.characterId).toBeNull();

            const peoplePage = await getMediaComments("people", person.id);
            expect(peoplePage.comments.some((comment) => comment.id === created.id)).toBe(true);

            // коментар людини не має потрапляти у character-запит навіть за збігу id
            const charPage = await getMediaComments("character", person.id);
            expect(charPage.comments.some((comment) => comment.id === created.id)).toBe(false);
        } finally {
            await prisma.comment.delete({where: {id: created.id}});
        }
    });
});
