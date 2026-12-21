import type {
    RecommendationPreferenceChoice,
    RecommendationSettings,
} from "@/features/recommendations/data/recommendationTypes";
import {
    getReleaseYearScore,
    PREFERENCE_GENRE_BOOST,
    PREFERENCE_GENRE_MUTE,
    PREFERENCE_NOVELTY_STRENGTH,
    PREFERENCE_POPULARITY_STRENGTH,
} from "@/features/recommendations/data/recommendationWeights";

type CandidateGenre = {genreId: number; genre: {name: string}};

type PreferenceCandidate = {
    dateRelease: Date | string | null;
    genres: CandidateGenre[];
};

export function getGenrePreferenceAdjustment(
    candidateGenres: CandidateGenre[],
    boostGenreIds: number[],
    muteGenreIds: number[],
) {
    const boostSet = new Set(boostGenreIds);
    const muteSet = new Set(muteGenreIds);
    const boosted: string[] = [];
    const muted: string[] = [];
    let delta = 0;

    for (const item of candidateGenres) {
        if (boostSet.has(item.genreId)) {
            delta += PREFERENCE_GENRE_BOOST;
            boosted.push(item.genre.name);
        } else if (muteSet.has(item.genreId)) {
            delta -= PREFERENCE_GENRE_MUTE;
            muted.push(item.genre.name);
        }
    }

    return {delta, boosted, muted};
}

export function getNoveltyAdjustment(yearScore: number, novelty: RecommendationPreferenceChoice) {
    if (novelty === "prefer") {
        return PREFERENCE_NOVELTY_STRENGTH * yearScore;
    }

    if (novelty === "avoid") {
        return PREFERENCE_NOVELTY_STRENGTH * (1 - yearScore);
    }

    return 0;
}

export function getPopularityPreferenceAdjustment(popNorm: number, popularityPref: RecommendationPreferenceChoice) {
    if (popularityPref === "prefer") {
        return PREFERENCE_POPULARITY_STRENGTH * popNorm;
    }

    if (popularityPref === "avoid") {
        return PREFERENCE_POPULARITY_STRENGTH * (1 - popNorm);
    }

    return 0;
}

export function getPreferenceAdjustment(
    candidate: PreferenceCandidate,
    settings: RecommendationSettings,
    popNorm: number,
) {
    const genre = getGenrePreferenceAdjustment(candidate.genres, settings.boostGenreIds, settings.muteGenreIds);
    const yearScore = getReleaseYearScore(candidate.dateRelease);
    const noveltyDelta = getNoveltyAdjustment(yearScore, settings.novelty);
    const popularityDelta = getPopularityPreferenceAdjustment(popNorm, settings.popularityPref);

    const reasons: string[] = [];

    if (genre.boosted.length > 0) {
        reasons.push(`обрані жанри: ${genre.boosted.slice(0, 2).join(", ")}`);
    }

    if (genre.muted.length > 0) {
        reasons.push(`приглушено: ${genre.muted.slice(0, 2).join(", ")}`);
    }

    if (settings.novelty === "prefer" && yearScore >= 0.6) {
        reasons.push("радше нові тайтли");
    }

    if (settings.novelty === "avoid" && yearScore <= 0.3) {
        reasons.push("радше старіші тайтли");
    }

    if (settings.popularityPref === "prefer" && popNorm >= 0.5) {
        reasons.push("радше популярне");
    }

    if (settings.popularityPref === "avoid" && popNorm <= 0.5) {
        reasons.push("радше нішеве");
    }

    return {delta: genre.delta + noveltyDelta + popularityDelta, reasons};
}
