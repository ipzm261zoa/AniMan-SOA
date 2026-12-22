export type MediaType = "anime" | "manga";
export type MediaRef = {type: MediaType; id: number};

/// Скільки кандидатів сервіс розглядає за один запит.
export const RECOMMENDATION_CANDIDATE_LIMIT = 1000;

export const RECOMMENDATION_FEEDBACK_ACTIONS = ["INTERESTED", "NOT_INTERESTED", "HIDDEN"] as const;
export type RecommendationFeedbackAction = (typeof RECOMMENDATION_FEEDBACK_ACTIONS)[number];

export function isRecommendationFeedbackAction(value: unknown): value is RecommendationFeedbackAction {
    return RECOMMENDATION_FEEDBACK_ACTIONS.some((action) => action === value);
}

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

/// Базові налаштування: гібридна модель поєднує контентний збіг і схожих користувачів.
export const DEFAULT_RECOMMENDATION_SETTINGS: RecommendationSettings = {
    method: "hybrid",
    contentWeight: 65,
    collaborativeWeight: 35,
    minScore: 0,
    sort: "score-desc",
    boostGenreIds: [],
    muteGenreIds: [],
    novelty: "neutral",
    popularityPref: "neutral",
};

export type NumberRange = {min?: number; max?: number};

/// Умови відбору кандидатів. Коди фільтрів інтерфейсу ядро перетворює на числові межі до запиту.
export type CandidateCriteria = {
    query: {text: string; normalized: string} | null;
    statuses: string[];
    kinds: string[];
    ratings: string[];
    genreIds: number[];
    genreMode: "all" | "any";
    excludeGenreIds: number[];
    studioIds: number[];
    publisherIds: number[];
    peopleIds: number[];
    years: NumberRange[];
    episodes: NumberRange[];
    durations: NumberRange[];
};

export type RecommendationRequest = {
    anime?: CandidateCriteria;
    manga?: CandidateCriteria;
    /// Без налаштувань сервіс сам добирає ваги каналів за активністю користувача.
    settings?: RecommendationSettings;
    /// Жанри, які обрав новий користувач без активності.
    coldStartGenreIds?: number[];
    includeRails?: boolean;
};

/// Сервіс повертає лише посилання на твір і бали. Дані картки додає ядро.
export type RankedMedia = MediaRef & {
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

export type RecommendationRails<Item = RankedMedia> = {
    forYou: Item[];
    gems: Item[];
    season: Item[];
    /// Адаптації вподобаних творів в іншому форматі.
    crossMedia: Item[];
    /// Топ-жанри профілю смаку. Назви додає ядро.
    tasteGenres: {genreId: number; weight: number}[];
};

export type RecommendationResponse<Item = RankedMedia> = {
    anime: Item[];
    manga: Item[];
    stats: RecommendationStatsData;
    rails?: RecommendationRails<Item>;
};

export type ExcludedGenres = {genreIds: number[]};
export type RecommendationFeedback = {action: RecommendationFeedbackAction};
