import {describe, expect, it} from "vitest";
import {
    canAddFavorite,
    FAVORITE_LIMIT,
    getFavoriteLimitMessage,
    toFavoriteTargetType,
} from "@/features/favorites/helpers/favorites";

describe("canAddFavorite", () => {
    it("дозволяє, доки кількість менша за ліміт", () => {
        expect(canAddFavorite({alreadyFavorited: false, totalCount: 0})).toBe(true);
        expect(canAddFavorite({alreadyFavorited: false, totalCount: FAVORITE_LIMIT - 1})).toBe(true);
    });

    it("забороняє, коли ліміт досягнуто і елемент ще не в улюблених", () => {
        expect(canAddFavorite({alreadyFavorited: false, totalCount: FAVORITE_LIMIT})).toBe(false);
        expect(canAddFavorite({alreadyFavorited: false, totalCount: FAVORITE_LIMIT + 1})).toBe(false);
    });

    it("дозволяє перемкнути вже додане навіть на ліміті", () => {
        expect(canAddFavorite({alreadyFavorited: true, totalCount: FAVORITE_LIMIT})).toBe(true);
    });
});

describe("toFavoriteTargetType", () => {
    it("мапить типи маршрутів на типи БД", () => {
        expect(toFavoriteTargetType("anime")).toBe("ANIME");
        expect(toFavoriteTargetType("manga")).toBe("MANGA");
        expect(toFavoriteTargetType("people")).toBe("PEOPLE");
        expect(toFavoriteTargetType("character")).toBe("CHARACTER");
    });

    it("повертає null для невідомого рядка чи не-рядка", () => {
        expect(toFavoriteTargetType("studio")).toBeNull();
        expect(toFavoriteTargetType(123)).toBeNull();
        expect(toFavoriteTargetType(null)).toBeNull();
    });
});

describe("getFavoriteLimitMessage", () => {
    it("містить значення ліміту", () => {
        expect(getFavoriteLimitMessage()).toContain(String(FAVORITE_LIMIT));
    });
});
