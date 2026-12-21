import {describe, expect, test} from "vitest";
import {cleanEntityName, keepAllowed, matchGenreIds, nameTokens, normalizeName, pickBestMatch, rateStatusView, safeParseJson, scoreCandidate} from "../../src/features/search/aiParse";
import {entityFacts, pluralUa} from "../../src/features/search/entityFacts";
import {buildExamplePrompts} from "../../src/features/search/data/aiExamples";
import {formatFilterVocabulary} from "../../src/features/search/data/vocabulary";
import {aiFiltersToCatalogUrl} from "../../src/lib/helpers/catalog";
import type {SearchResult} from "../../src/features/search/types";

function makeResult(id: number, title: string, subtitle?: string): SearchResult {
    return {href: `/anime/${id}`, id, subtitle, title};
}

describe("safeParseJson", () => {
    test("чистий JSON-обʼєкт", () => {
        const result = safeParseJson('{"relevant":true,"message":"hi","blocks":[{"type":"text","text":"x"}]}');
        expect(result).not.toBeNull();
        expect(result?.relevant).toBe(true);
        expect(result?.message).toBe("hi");
        expect(result?.blocks).toHaveLength(1);
    });

    test("у markdown-огорожі ```json", () => {
        const result = safeParseJson('```json\n{"relevant":false,"message":"no"}\n```');
        expect(result?.relevant).toBe(false);
        expect(result?.message).toBe("no");
        expect(result?.blocks).toEqual([]);
    });

    test("з текстом навколо JSON", () => {
        const result = safeParseJson('Ось відповідь: {"relevant":true,"blocks":[]} — готово.');
        expect(result?.relevant).toBe(true);
    });

    test("обрізаний/невалідний JSON → null", () => {
        expect(safeParseJson('{"relevant":true,"blocks":[{"type":"text","text":"Корот')).toBeNull();
        expect(safeParseJson("просто текст без json")).toBeNull();
    });

    test("без булевого relevant → null", () => {
        expect(safeParseJson('{"message":"no relevant key"}')).toBeNull();
        expect(safeParseJson('{"relevant":"true"}')).toBeNull();
    });

    test("blocks не масив → []", () => {
        const result = safeParseJson('{"relevant":true,"blocks":"oops"}');
        expect(result?.blocks).toEqual([]);
    });
});

describe("cleanEntityName", () => {
    test("прибирає хвостовий рік у дужках", () => {
        expect(cleanEntityName("Berserk (1997)")).toBe("Berserk");
        expect(cleanEntityName("Steins;Gate (2011)")).toBe("Steins;Gate");
    });

    test("без дужок — без змін", () => {
        expect(cleanEntityName("Berserk")).toBe("Berserk");
        expect(cleanEntityName("Re:Zero kara Hajimeru Isekai Seikatsu")).toBe("Re:Zero kara Hajimeru Isekai Seikatsu");
    });

    test("прибирає лише хвостові дужки та тримить", () => {
        expect(cleanEntityName("Name (with) (two)")).toBe("Name (with)");
        expect(cleanEntityName("  Trim Me  ")).toBe("Trim Me");
    });
});

describe("normalizeName", () => {
    test("регістр, ґ→г, діакритика, пунктуація", () => {
        expect(normalizeName("Ґатс")).toBe("гатс");
        expect(normalizeName("Berserk (1997)")).toBe("berserk 1997");
        expect(normalizeName("Café")).toBe("cafe");
        expect(normalizeName("Re:Zero!")).toBe("re zero");
    });
});

describe("scoreCandidate / pickBestMatch", () => {
    test("точний збіг = 100 (у т.ч. по subtitle)", () => {
        expect(scoreCandidate("Berserk", makeResult(1, "Berserk"))).toBe(100);
        expect(scoreCandidate("Берсерк", makeResult(1, "Berserk", "Берсерк"))).toBe(100);
    });

    test("префікс і входження", () => {
        expect(scoreCandidate("Berserk", makeResult(1, "Berserk: The Golden Age"))).toBe(80);
        expect(scoreCandidate("Golden", makeResult(1, "Berserk Golden Age Arc"))).toBeGreaterThanOrEqual(20);
    });

    test("обирає найкращого, а не алфавітно-першого", () => {
        const pool = [makeResult(1, "Aberserk Side Story"), makeResult(2, "Berserk"), makeResult(3, "Berserk: Memorial")];
        expect(pickBestMatch("Berserk", pool)?.id).toBe(2);
    });

    test("нічого схожого → null", () => {
        expect(pickBestMatch("Naruto", [makeResult(1, "One Piece"), makeResult(2, "Bleach")])).toBeNull();
    });
});

describe("nameTokens (fallback-токени імен)", () => {
    test("розбиває й відкидає одиночні ініціали (D.)", () => {
        expect(nameTokens("Monkey D. Luffy")).toEqual(["Monkey", "Luffy"]);
        expect(nameTokens("Монкі Д. Луффі")).toEqual(["Монкі", "Луффі"]);
    });

    test("одиночні літери/порожнє → відкидаються", () => {
        expect(nameTokens("X Y")).toEqual([]);
        expect(nameTokens("  ")).toEqual([]);
        expect(nameTokens("Luffy")).toEqual(["Luffy"]);
    });
});

describe("matchGenreIds / keepAllowed", () => {
    const genres = [
        {id: 1, name: "Драма"},
        {id: 2, name: "Романтика"},
        {id: 3, name: "Комедія"},
    ];

    test("matchGenreIds: назви → id (нормалізовано, дедуп)", () => {
        expect(matchGenreIds(["драма", "Романтика"], genres)).toEqual([1, 2]);
        expect(matchGenreIds(["Неіснуючий"], genres)).toEqual([]);
        expect(matchGenreIds(["Драма", "драма"], genres)).toEqual([1]);
    });

    test("keepAllowed: лише дозволені, канонічний регістр", () => {
        expect(keepAllowed(["онгоїнг", "сміття"], ["Онгоїнг", "Релізовано"])).toEqual(["Онгоїнг"]);
        expect(keepAllowed(["TV-серіал", "tv-серіал"], ["TV-серіал", "Фільм"])).toEqual(["TV-серіал"]);
    });
});

describe("episodes (бакети серій у AI-шарі)", () => {
    test("словник промпта містить бакети серій із значеннями та підписами", () => {
        const vocab = formatFilterVocabulary([]);
        expect(vocab.toLowerCase()).toContain("сері");
        expect(vocab).toContain("short");
        expect(vocab).toContain("medium");
        expect(vocab).toContain("long");
    });

    test("keepAllowed пропускає лише валідні бакети серій", () => {
        expect(keepAllowed(["long", "huge"], ["short", "medium", "long"])).toEqual(["long"]);
    });

    test("aiFiltersToCatalogUrl серіалізує episodes для anime", () => {
        const url = aiFiltersToCatalogUrl(
            {
                query: "",
                listStatuses: [],
                statuses: [],
                kinds: [],
                ratings: [],
                genreIds: [],
                genreMode: "all",
                excludeGenreIds: [],
                studioIds: [],
                publisherIds: [],
                peopleIds: [],
                yearRanges: [],
                episodeRanges: ["long"],
                durationRanges: [],
                sort: "rating-desc",
            },
            "anime",
        );
        expect(url).toContain("episodes=long");
    });
});

describe("aiFiltersToCatalogUrl: режим збігу жанрів (AI = АБО)", () => {
    test("any → у посиланні є genreMode=any", () => {
        const url = aiFiltersToCatalogUrl(
            {
                query: "",
                listStatuses: [],
                statuses: [],
                kinds: [],
                ratings: [],
                genreIds: [1, 2],
                genreMode: "any",
                excludeGenreIds: [],
                studioIds: [],
                publisherIds: [],
                peopleIds: [],
                yearRanges: [],
                episodeRanges: [],
                durationRanges: [],
                sort: "rating-desc",
            },
            "anime",
        );
        expect(url).toContain("genreMode=any");
    });

    test("all → genreMode у посиланні відсутній (дефолт каталогу)", () => {
        const url = aiFiltersToCatalogUrl(
            {
                query: "",
                listStatuses: [],
                statuses: [],
                kinds: [],
                ratings: [],
                genreIds: [1, 2],
                genreMode: "all",
                excludeGenreIds: [],
                studioIds: [],
                publisherIds: [],
                peopleIds: [],
                yearRanges: [],
                episodeRanges: [],
                durationRanges: [],
                sort: "rating-desc",
            },
            "anime",
        );
        expect(url).not.toContain("genreMode");
    });
});

describe("rateStatusView (індикатор квоти)", () => {
    test("формує текст used/max і прапори ліміту", () => {
        const v = rateStatusView({userDay: 6, userDayMax: 10, globalDay: 24, globalDayMax: 100});
        expect(v.userText).toBe("6/10");
        expect(v.globalText).toBe("24/100");
        expect(v.userAtLimit).toBe(false);
        expect(v.globalAtLimit).toBe(false);
    });

    test("прапор ліміту, коли досягнуто або перевищено", () => {
        const v = rateStatusView({userDay: 10, userDayMax: 10, globalDay: 130, globalDayMax: 100});
        expect(v.userAtLimit).toBe(true);
        expect(v.globalAtLimit).toBe(true);
    });
});

describe("pluralUa / entityFacts (факти карток сутностей)", () => {
    test("pluralUa — українські форми 1/2-4/5+ з урахуванням 11-14", () => {
        const f = (n: number) => pluralUa(n, "манґа", "манґи", "манґ");
        expect(f(1)).toBe("манґа");
        expect(f(2)).toBe("манґи");
        expect(f(5)).toBe("манґ");
        expect(f(11)).toBe("манґ");
        expect(f(21)).toBe("манґа");
        expect(f(24)).toBe("манґи");
    });

    test("studio → «N аніме», 0 → без фактів", () => {
        expect(entityFacts("studio", {anime: 12})).toEqual(["12 аніме"]);
        expect(entityFacts("studio", {anime: 0})).toEqual([]);
    });

    test("publisher → «N манґ» (плюралізовано)", () => {
        expect(entityFacts("publisher", {manga: 8})).toEqual(["8 манґ"]);
        expect(entityFacts("publisher", {manga: 1})).toEqual(["1 манґа"]);
    });

    test("character → аніме + манґа, лише ненульові", () => {
        expect(entityFacts("character", {anime: 5, manga: 2})).toEqual(["5 аніме", "2 манґи"]);
        expect(entityFacts("character", {anime: 3, manga: 0})).toEqual(["3 аніме"]);
    });

    test("people → озвучення + роботи", () => {
        expect(entityFacts("people", {voice: 24, works: 10})).toEqual(["24 ролі озвучення", "10 робіт"]);
        expect(entityFacts("people", {voice: 1, works: 0})).toEqual(["1 роль озвучення"]);
    });

    test("anime/manga → без фактів", () => {
        expect(entityFacts("anime", {})).toEqual([]);
        expect(entityFacts("manga", {})).toEqual([]);
    });
});

describe("buildExamplePrompts (приклади з БД)", () => {
    test("студія + серії + наявні жанри (атрибутні, не концептні)", () => {
        const out = buildExamplePrompts(["Екшн", "Драма", "Комедія", "Фентезі", "Романтика"], "bones");
        expect(out[0]).toBe("аніме студії bones");
        expect(out).toContain("аніме з понад 30 серій");
        expect(out).toContain("екшн аніме");
        expect(out).toContain("драма після 2020");
        expect(out.length).toBeLessThanOrEqual(6);
    });

    test("без студії — пропускає рядок студії", () => {
        const out = buildExamplePrompts(["Екшн"], null);
        expect(out.some((prompt) => prompt.startsWith("аніме студії"))).toBe(false);
        expect(out).toContain("аніме з понад 30 серій");
    });

    test("порожні жанри → лише надійний атрибут", () => {
        expect(buildExamplePrompts([], null)).toEqual(["аніме з понад 30 серій"]);
    });
});
