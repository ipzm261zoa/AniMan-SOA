import type {MediaRef} from "@animan/contracts";
import {vi} from "vitest";
import type {AnimeCandidate, MangaCandidate, MediaFeatures} from "../src/domain/types";
import type {RecommendationSources} from "../src/engine/signals";
import type {CoreReader} from "../src/storage/coreReader";
import type {FeedbackEntry} from "../src/storage/preferences";

const shared = (id: number, genreIds: number[]) => ({
    id,
    kind: "TV",
    status: "Завершено",
    dateRelease: new Date("2010-01-01"),
    genres: genreIds.map((genreId) => ({genreId, genre: {name: `Жанр ${genreId}`}})),
    staff: [],
    activity: {listCount: 0, reviewCount: 0, commentCount: 0},
});

export const anime = (id: number, genreIds: number[], overrides: Partial<AnimeCandidate> = {}): AnimeCandidate =>
    ({type: "anime", ...shared(id, genreIds), episodes: 12, studioId: null, ...overrides});
export const manga = (id: number, genreIds: number[], overrides: Partial<MangaCandidate> = {}): MangaCandidate =>
    ({type: "manga", ...shared(id, genreIds), chapters: 20, volumes: 3, publisherId: null, ...overrides});

/// Джерела в пам'яті: каталог, дані ядра (їх можна перевизначити) і власні таблиці сервісу.
export function createMemorySources(catalog: (AnimeCandidate | MangaCandidate)[] = [], core: Partial<CoreReader> = {}) {
    const feedback = new Map<string, FeedbackEntry>();
    const excluded = new Map<string, number[]>();
    const feedbackKey = (userId: string, target: MediaRef) => `${userId}/${target.type}/${target.id}`;

    const sources = {
        core: {
            userLists: async () => [],
            userReviews: async () => [],
            likedReviews: async () => [],
            favorites: async () => ({media: [], peopleIds: []}),
            mediaFeatures: async (ids) => catalog.filter((item): item is typeof item & MediaFeatures => ids[item.type].includes(item.id)),
            relations: async () => [],
            listEntriesFor: async () => [],
            listEntriesOf: async () => [],
            animeCandidates: vi.fn<CoreReader["animeCandidates"]>(async (excludedIds) => catalog
                .filter((item) => item.type === "anime")
                .filter((item) => !excludedIds.includes(item.id))),
            mangaCandidates: vi.fn<CoreReader["mangaCandidates"]>(async (excludedIds) => catalog
                .filter((item) => item.type === "manga")
                .filter((item) => !excludedIds.includes(item.id))),
            favoriteCounts: async () => new Map(),
            ratings: async () => new Map(),
            ...core,
        },
        preferences: {
            feedback: async (userId) => [...feedback].filter(([key]) => key.startsWith(`${userId}/`)).map(([, entry]) => entry),
            setFeedback: async (userId, target, action) => {
                feedback.set(feedbackKey(userId, target), {...target, action});
            },
            removeFeedback: async (userId, target) => {
                feedback.delete(feedbackKey(userId, target));
            },
            excludedGenreIds: async (userId) => excluded.get(userId) ?? [],
            setExcludedGenreIds: async (userId, genreIds) => {
                excluded.set(userId, genreIds);
            },
        },
    } satisfies RecommendationSources;

    return sources;
}
