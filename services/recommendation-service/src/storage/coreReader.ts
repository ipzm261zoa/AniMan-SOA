import {type CandidateCriteria, type MediaRef, type MediaType, RECOMMENDATION_CANDIDATE_LIMIT} from "@animan/contracts";
import type {QualityStats} from "../domain/qualityScore";
import type {AnimeCandidate, MangaCandidate, MediaFeatures, MediaRelationRow} from "../domain/types";
import {animeCandidateWhere, mangaCandidateWhere} from "./candidateFilter";
import type {Database} from "./database";

export type ListEntry = {
    media: MediaFeatures;
    status: string;
    score: number | null;
    /// Прочитано чи переглянуто: епізоди для аніме, розділи і томи для манги.
    progress: {episodes: number} | {chapters: number; volumes: number};
};
export type ReviewEntry = {media: MediaFeatures; score: number | null};
export type OtherUserEntry = MediaRef & {userId: string; status: string; score: number | null};
export type IdsByType = Record<MediaType, number[]>;

/// Усі запити до таблиць ядра. Лише читання.
/// Якщо ядро отримає власну базу, заміняти доведеться тільки цей інтерфейс.
export interface CoreReader {
    userLists(userId: string): Promise<ListEntry[]>;
    userReviews(userId: string): Promise<ReviewEntry[]>;
    likedReviews(userId: string): Promise<ReviewEntry[]>;
    favorites(userId: string): Promise<{media: MediaRef[]; peopleIds: number[]}>;
    mediaFeatures(ids: IdsByType): Promise<MediaFeatures[]>;
    relations(): Promise<MediaRelationRow[]>;
    listEntriesFor(ids: IdsByType, exceptUserId: string): Promise<OtherUserEntry[]>;
    listEntriesOf(userIds: string[]): Promise<OtherUserEntry[]>;
    animeCandidates(excludedIds: number[], criteria?: CandidateCriteria): Promise<AnimeCandidate[]>;
    mangaCandidates(excludedIds: number[], criteria?: CandidateCriteria): Promise<MangaCandidate[]>;
    favoriteCounts(type: MediaType, ids: number[]): Promise<Map<number, number>>;
    ratings(type: MediaType, ids: number[]): Promise<Map<number, QualityStats>>;
}

const sharedFeatures = {
    id: true,
    kind: true,
    status: true,
    genres: {select: {genreId: true}},
    staff: {select: {peopleId: true}},
} as const;
const animeFeatures = {...sharedFeatures, episodes: true, studioId: true} as const;
const mangaFeatures = {...sharedFeatures, chapters: true, volumes: true, publisherId: true} as const;
const reviewFeatures = {
    score: true,
    anime: {select: animeFeatures},
    manga: {select: mangaFeatures},
} as const;
const candidateGenres = {select: {genreId: true, genre: {select: {name: true}}}} as const;

type Features<Type extends MediaType> = Omit<Extract<MediaFeatures, {type: Type}>, "type">;

function toReviewEntries(
    rows: {score: number | null; anime: Features<"anime"> | null; manga: Features<"manga"> | null}[],
): ReviewEntry[] {
    return rows.flatMap(({score, anime, manga}) => [
        ...(anime ? [{score, media: {type: "anime" as const, ...anime}}] : []),
        ...(manga ? [{score, media: {type: "manga" as const, ...manga}}] : []),
    ]);
}

type AverageRow = {id: number | null; average: number | null; count: number};

/// Зводить середні оцінки зі списків і відгуків в одну зважену середню.
export function mergeRatings(rows: AverageRow[]): Map<number, QualityStats> {
    const totals = new Map<number, {sum: number; count: number}>();

    for (const {id, average, count} of rows) {
        if (!id || average === null || count <= 0) {
            continue;
        }

        const total = totals.get(id) ?? {sum: 0, count: 0};
        totals.set(id, {sum: total.sum + average * count, count: total.count + count});
    }

    return new Map([...totals].map(([id, {sum, count}]) => [id, {averageRating: sum / count, ratingCount: count}]));
}

export function createCoreReader(db: Database): CoreReader {
    return {
        async userLists(userId) {
            const [anime, manga] = await Promise.all([
                db.userAnimeList.findMany({
                    where: {userId},
                    select: {status: true, score: true, episodes: true, anime: {select: animeFeatures}},
                }),
                db.userMangaList.findMany({
                    where: {userId},
                    select: {status: true, score: true, chapters: true, volumes: true, manga: {select: mangaFeatures}},
                }),
            ]);

            return [
                ...anime.map(({status, score, episodes, anime: media}) => ({
                    status, score, progress: {episodes}, media: {type: "anime" as const, ...media},
                })),
                ...manga.map(({status, score, chapters, volumes, manga: media}) => ({
                    status, score, progress: {chapters, volumes}, media: {type: "manga" as const, ...media},
                })),
            ];
        },

        async userReviews(userId) {
            return toReviewEntries(await db.review.findMany({where: {userId}, select: reviewFeatures}));
        },

        async likedReviews(userId) {
            const rows = await db.reviewReaction.findMany({
                where: {userId, value: 1},
                select: {review: {select: reviewFeatures}},
            });

            return toReviewEntries(rows.map((row) => row.review));
        },

        async favorites(userId) {
            const rows = await db.favorite.findMany({
                where: {userId, targetType: {in: ["ANIME", "MANGA", "PEOPLE"]}},
                select: {targetType: true, targetId: true},
            });

            return {
                media: rows
                    .filter((row) => row.targetType !== "PEOPLE")
                    .map((row) => ({type: row.targetType === "ANIME" ? "anime" : "manga", id: row.targetId})),
                peopleIds: rows.filter((row) => row.targetType === "PEOPLE").map((row) => row.targetId),
            };
        },

        async mediaFeatures(ids) {
            const [anime, manga] = await Promise.all([
                ids.anime.length > 0
                    ? db.anime.findMany({where: {id: {in: ids.anime}}, select: animeFeatures})
                    : [],
                ids.manga.length > 0
                    ? db.manga.findMany({where: {id: {in: ids.manga}}, select: mangaFeatures})
                    : [],
            ]);

            return [
                ...anime.map((media) => ({type: "anime" as const, ...media})),
                ...manga.map((media) => ({type: "manga" as const, ...media})),
            ];
        },

        relations: () => db.mediaRelation.findMany({
            select: {fromAnimeId: true, fromMangaId: true, toAnimeId: true, toMangaId: true, relationType: true},
        }),

        async listEntriesFor(ids, exceptUserId) {
            const select = {userId: true, status: true, score: true} as const;
            const [anime, manga] = await Promise.all([
                ids.anime.length > 0
                    ? db.userAnimeList.findMany({
                        where: {animeId: {in: ids.anime}, userId: {not: exceptUserId}},
                        select: {...select, animeId: true},
                    })
                    : [],
                ids.manga.length > 0
                    ? db.userMangaList.findMany({
                        where: {mangaId: {in: ids.manga}, userId: {not: exceptUserId}},
                        select: {...select, mangaId: true},
                    })
                    : [],
            ]);

            return [
                ...anime.map(({animeId, ...row}) => ({type: "anime" as const, id: animeId, ...row})),
                ...manga.map(({mangaId, ...row}) => ({type: "manga" as const, id: mangaId, ...row})),
            ];
        },

        async listEntriesOf(userIds) {
            if (userIds.length === 0) {
                return [];
            }

            const select = {userId: true, status: true, score: true} as const;
            const [anime, manga] = await Promise.all([
                db.userAnimeList.findMany({where: {userId: {in: userIds}}, select: {...select, animeId: true}}),
                db.userMangaList.findMany({where: {userId: {in: userIds}}, select: {...select, mangaId: true}}),
            ]);

            return [
                ...anime.map(({animeId, ...row}) => ({type: "anime" as const, id: animeId, ...row})),
                ...manga.map(({mangaId, ...row}) => ({type: "manga" as const, id: mangaId, ...row})),
            ];
        },

        async animeCandidates(excludedIds, criteria) {
            const rows = await db.anime.findMany({
                where: animeCandidateWhere(excludedIds, criteria),
                orderBy: {updatedAt: "desc"},
                take: RECOMMENDATION_CANDIDATE_LIMIT,
                select: {
                    ...animeFeatures,
                    dateRelease: true,
                    genres: candidateGenres,
                    _count: {select: {userAnimeLists: true, reviews: true, comments: true}},
                },
            });

            return rows.map(({_count, ...row}) => ({
                type: "anime",
                ...row,
                activity: {listCount: _count.userAnimeLists, reviewCount: _count.reviews, commentCount: _count.comments},
            }));
        },

        async mangaCandidates(excludedIds, criteria) {
            const rows = await db.manga.findMany({
                where: mangaCandidateWhere(excludedIds, criteria),
                orderBy: {updatedAt: "desc"},
                take: RECOMMENDATION_CANDIDATE_LIMIT,
                select: {
                    ...mangaFeatures,
                    dateRelease: true,
                    genres: candidateGenres,
                    _count: {select: {userMangaLists: true, reviews: true, comments: true}},
                },
            });

            return rows.map(({_count, ...row}) => ({
                type: "manga",
                ...row,
                activity: {listCount: _count.userMangaLists, reviewCount: _count.reviews, commentCount: _count.comments},
            }));
        },

        async favoriteCounts(type, ids) {
            if (ids.length === 0) {
                return new Map();
            }

            const rows = await db.favorite.groupBy({
                by: ["targetId"],
                _count: {targetId: true},
                where: {targetType: type === "anime" ? "ANIME" : "MANGA", targetId: {in: ids}},
            });

            return new Map(rows.map((row) => [row.targetId, row._count.targetId]));
        },

        async ratings(type, ids) {
            if (ids.length === 0) {
                return new Map();
            }

            const scores = {_avg: {score: true}, _count: {score: true}} as const;

            if (type === "anime") {
                const where = {animeId: {in: ids}, score: {not: null}};
                const [lists, reviews] = await Promise.all([
                    db.userAnimeList.groupBy({by: ["animeId"], ...scores, where}),
                    db.review.groupBy({by: ["animeId"], ...scores, where}),
                ]);

                return mergeRatings([...lists, ...reviews].map((row) => (
                    {id: row.animeId, average: row._avg.score, count: row._count.score}
                )));
            }

            const where = {mangaId: {in: ids}, score: {not: null}};
            const [lists, reviews] = await Promise.all([
                db.userMangaList.groupBy({by: ["mangaId"], ...scores, where}),
                db.review.groupBy({by: ["mangaId"], ...scores, where}),
            ]);

            return mergeRatings([...lists, ...reviews].map((row) => (
                {id: row.mangaId, average: row._avg.score, count: row._count.score}
            )));
        },
    };
}
