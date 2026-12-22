import type {CandidateCriteria, NumberRange} from "@animan/contracts";
import type {Prisma} from "../generated/prisma/client";

function between({min, max}: NumberRange) {
    return {...(min ? {gte: min} : {}), ...(max ? {lte: max} : {})};
}

function withinYears({min, max}: NumberRange) {
    return {
        ...(min ? {gte: new Date(Date.UTC(min, 0, 1))} : {}),
        ...(max ? {lte: new Date(Date.UTC(max, 11, 31, 23, 59, 59))} : {}),
    };
}

function searchClause(query: CandidateCriteria["query"]) {
    if (!query) {
        return [];
    }

    const contains = {contains: query.text, mode: "insensitive" as const};
    const normalizedTitle = {contains: query.normalized};

    return [{
        OR: [
            {titleUa: contains},
            {titleRomaji: contains},
            {titleEn: contains},
            {titleJp: contains},
            {normalizedTitle},
            {titleAliases: {some: {normalizedTitle}}},
        ],
    }];
}

function genreClauses({genreIds, genreMode, excludeGenreIds}: CandidateCriteria) {
    const included = genreMode === "any"
        ? (genreIds.length > 0 ? [{genres: {some: {genreId: {in: genreIds}}}}] : [])
        : genreIds.map((genreId) => ({genres: {some: {genreId}}}));

    return [
        ...included,
        ...(excludeGenreIds.length > 0 ? [{genres: {none: {genreId: {in: excludeGenreIds}}}}] : []),
    ];
}

/// Умови, спільні для аніме й манги.
function commonClauses(criteria: CandidateCriteria) {
    return [
        ...searchClause(criteria.query),
        ...(criteria.statuses.length > 0 ? [{status: {in: criteria.statuses}}] : []),
        ...(criteria.kinds.length > 0 ? [{kind: {in: criteria.kinds}}] : []),
        ...genreClauses(criteria),
        ...(criteria.peopleIds.length > 0 ? [{staff: {some: {peopleId: {in: criteria.peopleIds}}}}] : []),
        ...(criteria.years.length > 0 ? [{OR: criteria.years.map((range) => ({dateRelease: withinYears(range)}))}] : []),
    ];
}

const exceptIds = (ids: number[]) => (ids.length > 0 ? [{id: {notIn: ids}}] : []);

export function animeCandidateWhere(excludedIds: number[], criteria?: CandidateCriteria): Prisma.AnimeWhereInput {
    if (!criteria) {
        return {AND: exceptIds(excludedIds)};
    }

    return {
        AND: [
            ...exceptIds(excludedIds),
            ...commonClauses(criteria),
            ...(criteria.ratings.length > 0 ? [{rating: {in: criteria.ratings}}] : []),
            ...(criteria.studioIds.length > 0 ? [{studioId: {in: criteria.studioIds}}] : []),
            ...(criteria.episodes.length > 0 ? [{OR: criteria.episodes.map((range) => ({episodes: between(range)}))}] : []),
            ...(criteria.durations.length > 0 ? [{OR: criteria.durations.map((range) => ({duration: between(range)}))}] : []),
        ],
    };
}

export function mangaCandidateWhere(excludedIds: number[], criteria?: CandidateCriteria): Prisma.MangaWhereInput {
    if (!criteria) {
        return {AND: exceptIds(excludedIds)};
    }

    return {
        AND: [
            ...exceptIds(excludedIds),
            ...commonClauses(criteria),
            ...(criteria.publisherIds.length > 0 ? [{publisherId: {in: criteria.publisherIds}}] : []),
        ],
    };
}
