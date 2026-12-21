import type {AnimeCard, MangaCard} from "@/types/payloads";
import type {RecommendationFeedbackAction} from "@/generated/prisma/client";

export type MediaType = "anime" | "manga";

export type RecommendationPreferenceChoice = "prefer" | "neutral" | "avoid";

export type RecommendationSettings = {
    method: "hybrid" | "content" | "collaborative";
    contentWeight: number;
    collaborativeWeight: number;
    minScore: number;
    sort: "score-desc" | "content-desc" | "collaborative-desc" | "date-desc";
    boostGenreIds: number[];
    muteGenreIds: number[];
    novelty: RecommendationPreferenceChoice;
    popularityPref: RecommendationPreferenceChoice;
};

export type RecommendationItem =
    | {
    type: "anime";
    item: AnimeCard;
    score: number;
    contentScore: number;
    collaborativeScore: number;
    scorePercent: number;
    contentScorePercent: number;
    collaborativeScorePercent: number;
    feedbackAction: RecommendationFeedbackAction | null;
    reasons: string[];
}
    | {
    type: "manga";
    item: MangaCard;
    score: number;
    contentScore: number;
    collaborativeScore: number;
    scorePercent: number;
    contentScorePercent: number;
    collaborativeScorePercent: number;
    feedbackAction: RecommendationFeedbackAction | null;
    reasons: string[];
};

export type RecommendationStatsData = {
    animeListCount: number;
    mangaListCount: number;
    ratedCount: number;
    reviewSignalCount: number;
    favoriteSignalCount: number;
    peopleFavoriteCount: number;
    feedbackSignalCount: number;
    similarUserCount: number;
    droppedCount: number;
    droppedRelatedExclusionCount: number;
    franchisePrerequisiteExclusionCount: number;
    excludedGenreCount: number;
    exclusionThinResult: boolean;
    hasEnoughData: boolean;
};

export type RecommendationRails = {
    forYou: RecommendationItem[];
    gems: RecommendationItem[];
    season: RecommendationItem[];
    /// Кросс-медіа адаптації: за уподобаними тайтлами — їх адаптації в іншому форматі.
    crossMedia: RecommendationItem[];
    /// Топ-жанри профілю смаку (за позитивною affinity); імена резолвляться на сторінці.
    tasteGenres: {genreId: number; weight: number}[];
};

export type RecommendationResult = {
    anime: RecommendationItem[];
    manga: RecommendationItem[];
    stats: RecommendationStatsData;
    rails?: RecommendationRails;
};

export type RecommendationWeightMaps = {
    genreWeights: Map<number, number>;
    kindWeights: Map<string, number>;
    releaseStatusWeights: Map<string, number>;
    studioWeights: Map<number, number>;
    publisherWeights: Map<number, number>;
    peopleWeights: Map<number, number>;
    animeLengthWeights: Map<string, number>;
    mangaLengthWeights: Map<string, number>;
    positiveRelatedAnimeIds: Set<number>;
    positiveRelatedMangaIds: Set<number>;
    droppedLongAnimeSignal: number;
    positiveLongAnimeSignal: number;
    droppedLongMangaSignal: number;
    positiveLongMangaSignal: number;
};

export type MediaFeatureInput =
    | {
    type: "anime";
    media: {
        kind: string;
        status: string;
        episodes: number | null;
        studioId: number | null;
        genres: {genreId: number}[];
        staff: {peopleId: number}[];
    };
}
    | {
    type: "manga";
    media: {
        kind: string;
        status: string;
        chapters: number | null;
        volumes: number | null;
        publisherId: number | null;
        genres: {genreId: number}[];
        staff: {peopleId: number}[];
    };
};
