import {getGenreIdf} from "../domain/genreAffinity";
import type {PopularityStats} from "../domain/popularityScore";
import type {QualityStats} from "../domain/qualityScore";
import {filterExcludedGenres} from "../domain/recommendationExclusions";
import type {Candidate} from "../domain/types";
import type {CoreReader} from "../storage/coreReader";

/// Кандидати одного типу зі статистикою спільноти.
export type CandidatePool<C extends Candidate = Candidate> = {
    candidates: C[];
    popularity(candidate: C): PopularityStats;
    quality(candidate: C): QualityStats;
};

const NO_RATINGS: QualityStats = {averageRating: null, ratingCount: 0};

export async function createPool<C extends Candidate>(
    core: CoreReader,
    type: C["type"],
    loaded: Promise<C[]>,
    excludedGenreIds: Set<number>,
): Promise<CandidatePool<C>> {
    const candidates = filterExcludedGenres(await loaded, excludedGenreIds);
    const ids = candidates.map((candidate) => candidate.id);
    const [favorites, ratings] = await Promise.all([core.favoriteCounts(type, ids), core.ratings(type, ids)]);

    return {
        candidates,
        popularity: ({id, activity}) => ({...activity, favoriteCount: favorites.get(id) ?? 0}),
        quality: ({id}) => ratings.get(id) ?? NO_RATINGS,
    };
}

/// Рідкісні жанри важать більше за поширені.
export function getPoolGenreIdf(candidates: Candidate[]): Map<number, number> {
    const frequency = new Map<number, number>();

    for (const {genreId} of candidates.flatMap((candidate) => candidate.genres)) {
        frequency.set(genreId, (frequency.get(genreId) ?? 0) + 1);
    }

    return getGenreIdf(frequency, candidates.length);
}
