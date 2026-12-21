import type {MediaType, RecommendationWeightMaps} from "@/features/recommendations/data/recommendationTypes";

type ReasonCandidate = {
    kind: string;
    status: string;
    genres: {
        genreId: number;
        genre: {
            name: string;
        };
    }[];
    staff: {
        peopleId: number;
    }[];
    studioId?: number | null;
    publisherId?: number | null;
};

export function getTopReasons(
    candidate: ReasonCandidate,
    weights: RecommendationWeightMaps,
    type: MediaType,
    collaborativeScore: number,
    extraReasons: string[] = [],
) {
    // Причини показують користувачу, які ознаки найбільше вплинули на рекомендацію.
    const reasons: string[] = [...extraReasons];

    const matchedGenres = candidate.genres
        .filter((genreItem) => (weights.genreWeights.get(genreItem.genreId) ?? 0) > 0)
        .sort((left, right) => (weights.genreWeights.get(right.genreId) ?? 0) - (weights.genreWeights.get(left.genreId) ?? 0))
        .slice(0, 2)
        .map((genreItem) => genreItem.genre.name);

    if (matchedGenres.length > 0) {
        reasons.push(`збіг за жанрами: ${matchedGenres.join(", ")}`);
    }

    if ((weights.kindWeights.get(candidate.kind) ?? 0) > 0) {
        reasons.push(`схожий тип твору: ${candidate.kind}`);
    }

    if ((weights.releaseStatusWeights.get(candidate.status) ?? 0) > 0) {
        reasons.push(`схожий статус релізу: ${candidate.status}`);
    }

    if (type === "anime" && (weights.studioWeights.get(candidate.studioId ?? 0) ?? 0) > 0) {
        reasons.push("є збіг зі студіями, які вже траплялись у ваших списках");
    }

    if (type === "manga" && (weights.publisherWeights.get(candidate.publisherId ?? 0) ?? 0) > 0) {
        reasons.push("є збіг з видавництвами, які вже траплялись у ваших списках");
    }

    const hasKnownPeople = candidate.staff.some((person) => (weights.peopleWeights.get(person.peopleId) ?? 0) > 0);

    if (hasKnownPeople) {
        reasons.push("є збіг за людьми у складі твору");
    }

    if (collaborativeScore > 0) {
        reasons.push("є у списках користувачів зі схожими вподобаннями");
    }

    if (reasons.length === 0) {
        reasons.push("підібрано як запасну рекомендацію через нестачу точних збігів");
    }

    // У картці залишаємо лише короткий список, щоб інтерфейс не розтягувався.
    return reasons.slice(0, 3);
}
