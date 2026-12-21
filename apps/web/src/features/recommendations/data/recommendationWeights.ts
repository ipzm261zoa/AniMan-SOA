import type {RecommendationSettings} from "@/features/recommendations/data/recommendationTypes";

export const RECOMMENDATION_LIMIT = 100;
export const CANDIDATE_LIMIT = 1000;
export const SIMILAR_USER_LIMIT = 30;

// Базові налаштування: гібридна модель поєднує контентний збіг і схожих користувачів.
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

// Орієнтовна важливість ознак для anime-рекомендацій.
export const ANIME_SCORE_WEIGHTS = {
    genres: 0.3,
    ratingSignal: 0.2,
    listStatusSignal: 0.15,
    relation: 0.15,
    kind: 0.07,
    studio: 0.05,
    popularity: 0.035,
    quality: 0.015,
    releaseYear: 0.03,
} as const;

// Орієнтовна важливість ознак для manga-рекомендацій.
export const MANGA_SCORE_WEIGHTS = {
    genres: 0.3,
    ratingSignal: 0.2,
    listStatusSignal: 0.15,
    people: 0.12,
    length: 0.08,
    publicationStatus: 0.05,
    relation: 0.05,
    popularity: 0.02,
    quality: 0.01,
    publisher: 0.02,
} as const;

// Сила персональних преференцій (additive-дельта в контентній шкалі, підкручується емпірично).
// Boost і mute навмисно симетричні; тримаємо окремо, щоб можна було підкрутити незалежно.
export const PREFERENCE_GENRE_BOOST = 4;
export const PREFERENCE_GENRE_MUTE = 4;
export const PREFERENCE_NOVELTY_STRENGTH = 5;
export const PREFERENCE_POPULARITY_STRENGTH = 5;

export function getReleaseYearScore(dateRelease: Date | string | null) {
    // Новіші тайтли отримують вищий бал новизни (0..1).
    if (!dateRelease) {
        return 0;
    }

    const year = new Date(dateRelease).getFullYear();

    if (!Number.isInteger(year)) {
        return 0;
    }

    const age = new Date().getFullYear() - year;

    if (age <= 2) return 1;
    if (age <= 5) return 0.6;
    if (age <= 10) return 0.3;
    return 0;
}

export type LengthBucket = "short" | "medium" | "long" | "very-long" | "unknown";

function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
}

function normalizeStatus(status: string) {
    return status.trim().toLowerCase();
}

export function isDroppedListStatus(status: string) {
    const normalizedStatus = normalizeStatus(status);

    return normalizedStatus.includes("кин") || normalizedStatus.includes("drop");
}

export function isPlannedListStatus(status: string) {
    const normalizedStatus = normalizeStatus(status);

    return normalizedStatus.includes("план") || normalizedStatus.includes("plan");
}

export function isOnHoldListStatus(status: string) {
    const normalizedStatus = normalizeStatus(status);

    return normalizedStatus.includes("відклад") || normalizedStatus.includes("hold");
}

export function isCompletedListStatus(status: string) {
    const normalizedStatus = normalizeStatus(status);

    return (
        normalizedStatus.includes("перег")
        || normalizedStatus.includes("проч")
        || normalizedStatus.includes("complete")
    );
}

export function isActiveListStatus(status: string) {
    const normalizedStatus = normalizeStatus(status);

    return (
        normalizedStatus.includes("див")
        || normalizedStatus.includes("чит")
        || normalizedStatus.includes("watch")
        || normalizedStatus.includes("read")
    );
}

export function getStatusWeight(status: string) {
    // Статус у персональному списку показує силу зацікавленості користувача.
    if (isDroppedListStatus(status)) {
        return -1;
    }

    if (isOnHoldListStatus(status)) {
        return -0.2;
    }

    if (isPlannedListStatus(status)) {
        return 0.4;
    }

    if (isCompletedListStatus(status)) {
        return 1.2;
    }

    if (isActiveListStatus(status)) {
        return 1;
    }

    return 0.6;
}

export function getRatingWeight(score: number | null) {
    if (typeof score !== "number") {
        return 0;
    }

    // Нормалізація оцінки 1..10 у діапазон приблизно від -1 до +1.
    return clamp((score - 5) / 5, -1, 1);
}

export function getListWeight(status: string, score: number | null) {
    // Підсумкова вага тайтлу в профілі = статус списку + оцінка користувача.
    return clamp(getStatusWeight(status) + getRatingWeight(score), -1.5, 2.2);
}

export function getReviewWeight(score: number | null) {
    if (typeof score !== "number") {
        return 0.8;
    }

    return clamp((score - 5) / 5, -1, 1);
}

export function getAnimeEpisodeBucket(episodes: number | null | undefined): LengthBucket {
    // Групуємо anime за довжиною, щоб не рекомендувати довгі тайтли всім однаково.
    if (!episodes || episodes <= 0) {
        return "unknown";
    }

    if (episodes <= 13) {
        return "short";
    }

    if (episodes <= 26) {
        return "medium";
    }

    if (episodes <= 50) {
        return "long";
    }

    return "very-long";
}

export function getMangaLengthBucket(chapters: number | null | undefined, volumes: number | null | undefined): LengthBucket {
    // Для manga довжина враховує і розділи, і томи.
    const chapterCount = chapters ?? 0;
    const volumeCount = volumes ?? 0;

    if (chapterCount <= 0 && volumeCount <= 0) {
        return "unknown";
    }

    if (chapterCount <= 30 && volumeCount <= 6) {
        return "short";
    }

    if (chapterCount <= 80 && volumeCount <= 15) {
        return "medium";
    }

    if (chapterCount <= 150 && volumeCount <= 30) {
        return "long";
    }

    return "very-long";
}

export function isLongLengthBucket(bucket: LengthBucket) {
    return bucket === "long" || bucket === "very-long";
}

export function isSecondaryAnimeKind(kind: string) {
    const normalizedKind = kind.toLowerCase();

    // OVA/Special краще радити лише тоді, коли користувач має пов'язаний основний тайтл.
    return normalizedKind.includes("ova") || normalizedKind.includes("special");
}
