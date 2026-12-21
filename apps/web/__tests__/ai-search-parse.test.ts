import {describe, expect, it} from "vitest";
import {
    cleanEntityName,
    isCacheableAiResult,
    keepAllowed,
    matchGenreIds,
    nameTokens,
    normalizeName,
    pickBestMatch,
    safeParseJson,
    scoreCandidate,
} from "@/features/search/aiParse";
import type {SearchResult} from "@/features/search/types";

const makeResult = (title: string, subtitle?: string): SearchResult =>
    ({id: 1, type: "anime", title, subtitle} as unknown as SearchResult);

describe("safeParseJson", () => {
    it("парсить чистий JSON", () => {
        const parsed = safeParseJson('{"relevant": true, "message": "Привіт"}');

        expect(parsed?.relevant).toBe(true);
        expect(parsed?.message).toBe("Привіт");
        expect(parsed?.blocks).toHaveLength(0);
    });

    it("знімає markdown-огорожі", () => {
        expect(safeParseJson('```json\n{"relevant": false}\n```')?.relevant).toBe(false);
    });

    it("дістає JSON із зайвого тексту навколо", () => {
        expect(safeParseJson('Ось результат: {"relevant": true} дякую')?.relevant).toBe(true);
    });

    it("повертає null для невалідного вводу", () => {
        expect(safeParseJson("просто текст")).toBeNull();
        expect(safeParseJson('{"foo": 1}')).toBeNull();
    });
});

describe("normalizeName", () => {
    it("нижній регістр, ґ→г, без діакритики й пунктуації", () => {
        expect(normalizeName("Ґвалт!")).toBe("гвалт");
        expect(normalizeName("Pokémon")).toBe("pokemon");
        expect(normalizeName("One   Piece")).toBe("one piece");
    });
});

describe("cleanEntityName", () => {
    it("прибирає хвостові уточнення в дужках", () => {
        expect(cleanEntityName("Berserk (1997)")).toBe("Berserk");
        expect(cleanEntityName("One Piece")).toBe("One Piece");
    });
});

describe("nameTokens", () => {
    it("дає токени без одиночних ініціалів", () => {
        expect(nameTokens("Monkey D. Luffy")).toEqual(["Monkey", "Luffy"]);
    });
});

describe("scoreCandidate та pickBestMatch", () => {
    it("точний збіг дає 100", () => {
        expect(scoreCandidate("Naruto", makeResult("Naruto"))).toBe(100);
    });

    it("префіксний збіг дає 80", () => {
        expect(scoreCandidate("Naru", makeResult("Naruto"))).toBe(80);
    });

    it("без перетину дає 0", () => {
        expect(scoreCandidate("Bleach", makeResult("Naruto"))).toBe(0);
    });

    it("обирає найкращого кандидата", () => {
        const best = pickBestMatch("Naruto", [makeResult("Bleach"), makeResult("Naruto")]);

        expect(best?.title).toBe("Naruto");
    });

    it("повертає null нижче порогу схожості", () => {
        expect(pickBestMatch("Xyz", [makeResult("Naruto")])).toBeNull();
    });
});

describe("matchGenreIds та keepAllowed", () => {
    const genres = [{id: 1, name: "Бойовик"}, {id: 2, name: "Драма"}];

    it("зіставляє назви жанрів з id (нормалізовано)", () => {
        expect(matchGenreIds(["драма"], genres)).toEqual([2]);
        expect(matchGenreIds(["Невідомий"], genres)).toEqual([]);
    });

    it("лишає лише дозволені значення в канонічному регістрі", () => {
        expect(keepAllowed(["action", "DRAMA"], ["Action", "Drama", "Comedy"])).toEqual(["Action", "Drama"]);
    });
});

describe("isCacheableAiResult", () => {
    it("кешує результат із блоками", () => {
        expect(isCacheableAiResult({relevant: true, blocks: [{kind: "text", text: "Ось"}], model: "m"})).toBe(true);
    });

    it("кешує off-topic відмову", () => {
        expect(isCacheableAiResult({relevant: false, message: "Лише аніме", blocks: [], model: "m"})).toBe(true);
    });

    it("не кешує збій провайдера", () => {
        expect(isCacheableAiResult({relevant: true, message: "AI-сервіс зараз недоступний.", blocks: [], failed: true})).toBe(false);
    });

    it("не кешує старі записи про збій без прапора failed (порожні блоки)", () => {
        expect(isCacheableAiResult({relevant: true, message: "AI-сервіс зараз недоступний.", blocks: []})).toBe(false);
    });

    it("не кешує збій конфігурації, навіть якщо relevant=false", () => {
        expect(isCacheableAiResult({relevant: false, message: "Не налаштований ключ", blocks: [], failed: true})).toBe(false);
    });
});
