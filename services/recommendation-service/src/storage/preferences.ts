import type {MediaRef, MediaType, RecommendationFeedbackAction} from "@animan/contracts";
import type {Database} from "./database";

export type FeedbackEntry = MediaRef & {action: RecommendationFeedbackAction};

/// Власні дані сервісу: відгуки на рекомендації і виключені жанри.
export interface PreferenceRepository {
    feedback(userId: string): Promise<FeedbackEntry[]>;
    setFeedback(userId: string, target: MediaRef, action: RecommendationFeedbackAction): Promise<void>;
    removeFeedback(userId: string, target: MediaRef): Promise<void>;
    excludedGenreIds(userId: string): Promise<number[]>;
    setExcludedGenreIds(userId: string, genreIds: number[]): Promise<void>;
}

const TARGET_TYPES = {anime: "ANIME", manga: "MANGA"} as const satisfies Record<MediaType, string>;

export function createPreferenceRepository(db: Database): PreferenceRepository {
    return {
        async feedback(userId) {
            const rows = await db.recommendationFeedback.findMany({
                where: {userId, targetType: {in: ["ANIME", "MANGA"]}},
                select: {targetType: true, targetId: true, action: true},
            });

            return rows.map((row) => ({
                type: row.targetType === "ANIME" ? "anime" : "manga",
                id: row.targetId,
                action: row.action,
            }));
        },

        async setFeedback(userId, target, action) {
            const key = {userId, targetType: TARGET_TYPES[target.type], targetId: target.id};

            await db.recommendationFeedback.upsert({
                where: {userId_targetType_targetId: key},
                create: {...key, action},
                update: {action},
            });
        },

        async removeFeedback(userId, target) {
            await db.recommendationFeedback.deleteMany({
                where: {userId, targetType: TARGET_TYPES[target.type], targetId: target.id},
            });
        },

        async excludedGenreIds(userId) {
            const rows = await db.userContentExclusion.findMany({
                where: {userId, kind: "GENRE"},
                select: {refId: true},
                orderBy: {refId: "asc"},
            });

            return rows.map((row) => row.refId);
        },

        async setExcludedGenreIds(userId, genreIds) {
            await db.$transaction([
                db.userContentExclusion.deleteMany({where: {userId, kind: "GENRE"}}),
                db.userContentExclusion.createMany({
                    data: genreIds.map((refId) => ({userId, kind: "GENRE" as const, refId})),
                    skipDuplicates: true,
                }),
            ]);
        },
    };
}
