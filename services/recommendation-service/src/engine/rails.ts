import type {RankedMedia, RecommendationRails} from "@animan/contracts";
import {getAdaptationSuggestions} from "../domain/crossMediaAdaptations";
import {selectHiddenGems} from "../domain/hiddenGems";
import {mmrRerank} from "../domain/mmrRerank";
import {getCurrentSeason, selectSeasonalCandidates} from "../domain/season";
import type {AnimeCandidate, Candidate, MangaCandidate, MediaRelationRow} from "../domain/types";
import type {UserHistory} from "./history";
import type {TasteProfile} from "./profile";
import type {MediaRanker} from "./ranking";

const RAIL_LIMIT = 12;
const TASTE_GENRE_LIMIT = 8;
/// Середня оцінка каталогу, коли оцінок ще немає.
const DEFAULT_MEAN_RATING = 6;

export type RailsInput = {
    anime: MediaRanker<AnimeCandidate>;
    manga: MediaRanker<MangaCandidate>;
    topAnime: RankedMedia[];
    topManga: RankedMedia[];
    profile: TasteProfile;
    history: UserHistory;
    relations: MediaRelationRow[];
    excludedGenreIds: Set<number>;
};

const genreIdsOf = (candidate: Candidate) => candidate.genres.map((item) => item.genreId);
const byId = <C extends Candidate>({pool}: MediaRanker<C>) => new Map(pool.candidates.map((candidate) => [candidate.id, candidate]));

/// «Для тебе»: найкращі збіги, перемішані заради різноманіття жанрів.
/// Аніме й мангу добираємо окремо, щоб більший каталог манги не витіснив аніме.
function selectForYou<C extends Candidate>(ranker: MediaRanker<C>, top: RankedMedia[]): RankedMedia[] {
    const candidates = byId(ranker);
    const items = top.map((item) => {
        const candidate = candidates.get(item.id);

        return {item, relevance: item.score, genreIds: candidate ? genreIdsOf(candidate) : []};
    });

    return mmrRerank(items, {limit: RAIL_LIMIT}).map((entry) => entry.item);
}

function getMeanRating(rankers: [MediaRanker<AnimeCandidate>, MediaRanker<MangaCandidate>]): number {
    const [anime, manga] = rankers;
    const ratings = [
        ...anime.pool.candidates.map((candidate) => anime.pool.quality(candidate).averageRating),
        ...manga.pool.candidates.map((candidate) => manga.pool.quality(candidate).averageRating),
    ].filter((rating) => rating !== null);

    return ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : DEFAULT_MEAN_RATING;
}

/// «Приховані перлини»: висока оцінка за низької популярності.
function selectGems<C extends Candidate>(
    {pool, rank}: MediaRanker<C>,
    options: {globalMean: number; excludedGenreIds: Set<number>; affinityGenreIds: Set<number>},
) {
    const items = pool.candidates.map((candidate) => ({
        item: candidate,
        ...pool.quality(candidate),
        popularity: pool.popularity(candidate).listCount,
        genreIds: genreIdsOf(candidate),
    }));

    return selectHiddenGems(items, {...options, limit: RAIL_LIMIT})
        .map((gem) => ({item: rank(gem.item), shrunkRating: gem.shrunkRating}));
}

function selectSeason({pool, rank}: MediaRanker<AnimeCandidate>, knownIds: Set<number>, excludedGenreIds: Set<number>) {
    const items = pool.candidates.map((candidate) => ({
        item: candidate,
        id: candidate.id,
        dateRelease: candidate.dateRelease,
        status: candidate.status,
        genreIds: genreIdsOf(candidate),
    }));

    return selectSeasonalCandidates(items, {...getCurrentSeason(), knownIds, excludedGenreIds, limit: RAIL_LIMIT}).map(rank);
}

/// Адаптації вподобаних творів. Лише з пулу кандидатів, тому виключення вже враховано.
function selectAdaptations({anime, manga, profile, history, relations}: RailsInput): RankedMedia[] {
    const animeById = byId(anime);
    const mangaById = byId(manga);
    const suggestions = getAdaptationSuggestions(
        relations,
        {animeIds: [...profile.positiveIds.anime], mangaIds: [...profile.positiveIds.manga]},
        {animeIds: history.known.anime, mangaIds: history.known.manga},
    );

    return suggestions
        .flatMap(({type, id}) => {
            if (type === "anime") {
                const candidate = animeById.get(id);

                return candidate ? [anime.rank(candidate)] : [];
            }

            const candidate = mangaById.get(id);

            return candidate ? [manga.rank(candidate)] : [];
        })
        .slice(0, RAIL_LIMIT);
}

export function buildRails(input: RailsInput): RecommendationRails {
    const {anime, manga, topAnime, topManga, profile, history, excludedGenreIds} = input;
    const likedGenres = [...profile.weights.genreWeights].filter(([, weight]) => weight > 0);
    const gemOptions = {
        globalMean: getMeanRating([anime, manga]),
        excludedGenreIds,
        affinityGenreIds: new Set(likedGenres.map(([genreId]) => genreId)),
    };

    return {
        forYou: [...selectForYou(anime, topAnime), ...selectForYou(manga, topManga)],
        gems: [...selectGems(anime, gemOptions), ...selectGems(manga, gemOptions)]
            .sort((left, right) => right.shrunkRating - left.shrunkRating)
            .slice(0, RAIL_LIMIT)
            .map((gem) => gem.item),
        season: selectSeason(anime, new Set(history.excluded.anime), excludedGenreIds),
        crossMedia: selectAdaptations(input),
        tasteGenres: likedGenres
            .sort((left, right) => right[1] - left[1])
            .slice(0, TASTE_GENRE_LIMIT)
            .map(([genreId, weight]) => ({genreId, weight})),
    };
}
