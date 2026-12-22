import type {RankedMedia, RecommendationFeedbackAction, RecommendationSettings} from "@animan/contracts";
import {getAnimeContentScore, getAnimeExtraReasons, shouldBlockAnimeCandidate} from "../domain/animeScoring";
import {type ChannelBlend, getFinalScore, getHybridScoreScale} from "../domain/hybridScore";
import {getMangaContentScore, getMangaExtraReasons} from "../domain/mangaScoring";
import {createPopularityContext, getPopularityScore} from "../domain/popularityScore";
import {getQualityScore} from "../domain/qualityScore";
import {getLearnedNegativePenalty} from "../domain/recommendationExclusions";
import {getPreferenceAdjustment} from "../domain/recommendationPreferences";
import {getTopReasons} from "../domain/recommendationReasons";
import {RECOMMENDATION_LIMIT} from "../domain/recommendationWeights";
import type {AnimeCandidate, Candidate, MangaCandidate, RecommendationWeightMaps} from "../domain/types";
import type {CandidatePool} from "./pool";
import {keyOf} from "./signals";

/// Чим ранжування аніме відрізняється від манги.
type MediaRules<C extends Candidate> = {
    contentScore(candidate: C, weights: RecommendationWeightMaps, genreIdf: Map<number, number>, popularity: number, quality: number): number;
    extraReasons(candidate: C, weights: RecommendationWeightMaps, popularity: number, quality: number): string[];
    isBlocked(candidate: C, weights: RecommendationWeightMaps): boolean;
    /// Чи ранжувати за самим контентом, коли схожі користувачі твору не мають.
    contentFallback: boolean;
};

// В аніме надійніший контентний сигнал, у манзі той, що від схожих користувачів.
export const ANIME_RULES: MediaRules<AnimeCandidate> = {
    contentScore: getAnimeContentScore,
    extraReasons: getAnimeExtraReasons,
    isBlocked: shouldBlockAnimeCandidate,
    contentFallback: true,
};
export const MANGA_RULES: MediaRules<MangaCandidate> = {
    contentScore: getMangaContentScore,
    extraReasons: getMangaExtraReasons,
    isBlocked: () => false,
    contentFallback: false,
};

export type RankingContext = {
    settings: RecommendationSettings;
    weights: RecommendationWeightMaps;
    genreIdf: Map<number, number>;
    negativeGenreIds: Set<number>;
    collaborativeScores: Map<string, number>;
    feedback: Map<string, RecommendationFeedbackAction>;
};

export type MediaRanker<C extends Candidate = Candidate> = {
    pool: CandidatePool<C>;
    rank(candidate: C): RankedMedia;
    top(): RankedMedia[];
};

type RankedCandidate = {candidate: Candidate; ranked: RankedMedia};

const COMPARATORS: Record<RecommendationSettings["sort"], (left: RankedCandidate, right: RankedCandidate) => number> = {
    "score-desc": (left, right) => right.ranked.score - left.ranked.score,
    "content-desc": (left, right) => right.ranked.contentScore - left.ranked.contentScore,
    "collaborative-desc": (left, right) => right.ranked.collaborativeScore - left.ranked.collaborativeScore,
    "date-desc": (left, right) => Number(right.candidate.dateRelease ?? 0) - Number(left.candidate.dateRelease ?? 0),
};

function toPercent(value: number, maxValue: number): number {
    return value <= 0 || maxValue <= 0 ? 0 : Math.max(1, Math.min(100, Math.round((value / maxValue) * 100)));
}

/// Відсотки рахуються відносно найкращого результату поточної видачі.
function withPercents(items: RankedMedia[]): RankedMedia[] {
    const max = (field: "score" | "contentScore" | "collaborativeScore") => Math.max(0, ...items.map((item) => item[field]));
    const [maxScore, maxContent, maxCollaborative] = [max("score"), max("contentScore"), max("collaborativeScore")];

    return items.map((item) => ({
        ...item,
        scorePercent: toPercent(item.score, maxScore),
        contentScorePercent: toPercent(item.contentScore, maxContent),
        collaborativeScorePercent: toPercent(item.collaborativeScore, maxCollaborative),
    }));
}

export function createRanker<C extends Candidate>(
    pool: CandidatePool<C>,
    rules: MediaRules<C>,
    blend: ChannelBlend,
    {settings, weights, genreIdf, negativeGenreIds, collaborativeScores, feedback}: RankingContext,
): MediaRanker<C> {
    const popularityContext = createPopularityContext(pool.candidates.map(pool.popularity));
    const allowed = pool.candidates.filter((candidate) => !rules.isBlocked(candidate, weights));

    function getChannels(candidate: C) {
        const popularity = getPopularityScore(pool.popularity(candidate), popularityContext);
        const quality = getQualityScore(pool.quality(candidate));
        const preference = getPreferenceAdjustment(candidate, settings, popularity);
        const contentScore = rules.contentScore(candidate, weights, genreIdf, popularity, quality)
            - getLearnedNegativePenalty(candidate, negativeGenreIds)
            + preference.delta;

        return {
            contentScore,
            collaborativeScore: collaborativeScores.get(keyOf(candidate)) ?? 0,
            extraReasons: [...preference.reasons, ...rules.extraReasons(candidate, weights, popularity, quality)],
        };
    }

    const scale = getHybridScoreScale(allowed.map(getChannels));

    function rank(candidate: C): RankedMedia {
        const {contentScore, collaborativeScore, extraReasons} = getChannels(candidate);

        return {
            type: candidate.type,
            id: candidate.id,
            score: getFinalScore(contentScore, collaborativeScore, settings, scale, blend, rules.contentFallback),
            contentScore,
            collaborativeScore,
            scorePercent: 0,
            contentScorePercent: 0,
            collaborativeScorePercent: 0,
            feedbackAction: feedback.get(keyOf(candidate)) ?? null,
            reasons: getTopReasons(candidate, weights, candidate.type, collaborativeScore, extraReasons),
        };
    }

    function top(): RankedMedia[] {
        const best = allowed
            .map((candidate) => ({candidate, ranked: rank(candidate)}))
            .filter(({ranked}) => ranked.score > 0)
            .sort(COMPARATORS[settings.sort])
            .slice(0, RECOMMENDATION_LIMIT)
            .map(({ranked}) => ranked);

        return withPercents(best).filter((item) => item.scorePercent >= settings.minScore);
    }

    return {pool, rank, top};
}
