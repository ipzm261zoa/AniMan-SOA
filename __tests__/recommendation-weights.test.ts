import {describe, expect, it} from "vitest";
import {
    getAnimeEpisodeBucket,
    getListWeight,
    getMangaLengthBucket,
    getRatingWeight,
    getReleaseYearScore,
    getReviewWeight,
    getStatusWeight,
    isActiveListStatus,
    isCompletedListStatus,
    isDroppedListStatus,
    isLongLengthBucket,
    isOnHoldListStatus,
    isPlannedListStatus,
    isSecondaryAnimeKind,
} from "@/features/recommendations/data/recommendationWeights";

describe("предикати статусу списку (двомовні)", () => {
    it("розпізнає покинуті українською та англійською", () => {
        expect(isDroppedListStatus("Покинуто")).toBe(true);
        expect(isDroppedListStatus("Dropped")).toBe(true);
        expect(isDroppedListStatus("Дивлюся")).toBe(false);
    });

    it("розпізнає заплановані", () => {
        expect(isPlannedListStatus("Заплановано")).toBe(true);
        expect(isPlannedListStatus("Planned")).toBe(true);
    });

    it("розпізнає відкладені", () => {
        expect(isOnHoldListStatus("Відкладено")).toBe(true);
        expect(isOnHoldListStatus("On hold")).toBe(true);
    });

    it("розпізнає завершені", () => {
        expect(isCompletedListStatus("Переглянуто")).toBe(true);
        expect(isCompletedListStatus("Прочитано")).toBe(true);
        expect(isCompletedListStatus("Completed")).toBe(true);
    });

    it("розпізнає активні (дивлюся/читаю)", () => {
        expect(isActiveListStatus("Дивлюся")).toBe(true);
        expect(isActiveListStatus("Читаю")).toBe(true);
        expect(isActiveListStatus("Watching")).toBe(true);
    });
});

describe("getStatusWeight", () => {
    it("надає від'ємну вагу покинутим", () => {
        expect(getStatusWeight("Покинуто")).toBe(-1);
    });

    it("найвищу вагу — завершеним", () => {
        expect(getStatusWeight("Переглянуто")).toBe(1.2);
    });

    it("помірну — запланованим, легку — відкладеним", () => {
        expect(getStatusWeight("Заплановано")).toBe(0.4);
        expect(getStatusWeight("Відкладено")).toBe(-0.2);
    });

    it("повертає дефолт для невідомого статусу", () => {
        expect(getStatusWeight("невизначено")).toBe(0.6);
    });
});

describe("getRatingWeight", () => {
    it("нормалізує оцінку 1..10 у діапазон [-1, 1]", () => {
        expect(getRatingWeight(10)).toBe(1);
        expect(getRatingWeight(5)).toBe(0);
        expect(getRatingWeight(1)).toBeCloseTo(-0.8);
    });

    it("повертає 0 без оцінки", () => {
        expect(getRatingWeight(null)).toBe(0);
    });
});

describe("getListWeight", () => {
    it("сумує статус і оцінку та обмежує діапазон зверху", () => {
        expect(getListWeight("Переглянуто", 10)).toBe(2.2);
    });

    it("обмежує діапазон знизу", () => {
        expect(getListWeight("Покинуто", 1)).toBe(-1.5);
    });

    it("використовує лише статус, якщо оцінки немає", () => {
        expect(getListWeight("Покинуто", null)).toBe(-1);
    });
});

describe("getReviewWeight", () => {
    it("дає нейтрально-позитивну вагу відгуку без оцінки", () => {
        expect(getReviewWeight(null)).toBe(0.8);
    });

    it("нормалізує оцінку відгуку", () => {
        expect(getReviewWeight(8)).toBeCloseTo(0.6);
        expect(getReviewWeight(2)).toBeCloseTo(-0.6);
    });
});

describe("getReleaseYearScore", () => {
    const currentYear = new Date().getFullYear();

    it("новим тайтлам — максимальний бал новизни", () => {
        expect(getReleaseYearScore(new Date(currentYear, 0, 1))).toBe(1);
    });

    it("старим — нульовий", () => {
        expect(getReleaseYearScore(new Date(currentYear - 20, 0, 1))).toBe(0);
    });

    it("повертає 0 без дати", () => {
        expect(getReleaseYearScore(null)).toBe(0);
    });
});

describe("getAnimeEpisodeBucket", () => {
    it("групує аніме за кількістю епізодів", () => {
        expect(getAnimeEpisodeBucket(null)).toBe("unknown");
        expect(getAnimeEpisodeBucket(13)).toBe("short");
        expect(getAnimeEpisodeBucket(26)).toBe("medium");
        expect(getAnimeEpisodeBucket(50)).toBe("long");
        expect(getAnimeEpisodeBucket(120)).toBe("very-long");
    });
});

describe("getMangaLengthBucket", () => {
    it("враховує розділи й томи", () => {
        expect(getMangaLengthBucket(null, null)).toBe("unknown");
        expect(getMangaLengthBucket(20, 4)).toBe("short");
        expect(getMangaLengthBucket(1165, 100)).toBe("very-long");
    });
});

describe("допоміжні предикати довжини й типу", () => {
    it("isLongLengthBucket", () => {
        expect(isLongLengthBucket("long")).toBe(true);
        expect(isLongLengthBucket("very-long")).toBe(true);
        expect(isLongLengthBucket("short")).toBe(false);
    });

    it("isSecondaryAnimeKind виокремлює OVA/Special", () => {
        expect(isSecondaryAnimeKind("OVA")).toBe(true);
        expect(isSecondaryAnimeKind("Special")).toBe(true);
        expect(isSecondaryAnimeKind("ТБ-серіал")).toBe(false);
    });
});
