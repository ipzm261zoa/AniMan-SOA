import {describe, expect, it} from "vitest";
import {createPopularityContext, getPopularityScore} from "@/features/recommendations/data/popularityScore";

describe("createPopularityContext", () => {
    it("бере максимум кожного лічильника з пулу", () => {
        const context = createPopularityContext([
            {listCount: 10, favoriteCount: 5, reviewCount: 2, commentCount: 1},
            {listCount: 20, favoriteCount: 3, reviewCount: 8, commentCount: 4},
        ]);

        expect(context.maxListCount).toBe(20);
        expect(context.maxFavoriteCount).toBe(5);
        expect(context.maxReviewCount).toBe(8);
        expect(context.maxCommentCount).toBe(4);
    });
});

describe("getPopularityScore", () => {
    const context = {maxListCount: 100, maxFavoriteCount: 100, maxReviewCount: 100, maxCommentCount: 100};

    it("0 для тайтлу без активності", () => {
        expect(getPopularityScore({listCount: 0, favoriteCount: 0, reviewCount: 0, commentCount: 0}, context)).toBe(0);
    });

    it("≈1 для найпопулярнішого", () => {
        const stats = {listCount: 100, favoriteCount: 100, reviewCount: 100, commentCount: 100};

        expect(getPopularityScore(stats, context)).toBeCloseTo(1);
    });

    it("списки важать більше за коментарі", () => {
        const listOnly = getPopularityScore({listCount: 100, favoriteCount: 0, reviewCount: 0, commentCount: 0}, context);
        const commentOnly = getPopularityScore({listCount: 0, favoriteCount: 0, reviewCount: 0, commentCount: 100}, context);

        expect(listOnly).toBeGreaterThan(commentOnly);
    });
});
