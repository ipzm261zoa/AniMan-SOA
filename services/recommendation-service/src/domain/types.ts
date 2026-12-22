type SharedFeatures = {
    id: number;
    kind: string;
    status: string;
    genres: {genreId: number}[];
    staff: {peopleId: number}[];
};

/// Ознаки твору, з яких складається профіль смаку.
export type MediaFeatures =
    | (SharedFeatures & {type: "anime"; episodes: number | null; studioId: number | null})
    | (SharedFeatures & {type: "manga"; chapters: number | null; volumes: number | null; publisherId: number | null});

type CandidateDetails = {
    dateRelease: Date | null;
    genres: {genreId: number; genre: {name: string}}[];
    activity: {listCount: number; reviewCount: number; commentCount: number};
};

export type AnimeCandidate = Extract<MediaFeatures, {type: "anime"}> & CandidateDetails;
export type MangaCandidate = Extract<MediaFeatures, {type: "manga"}> & CandidateDetails;
export type Candidate = AnimeCandidate | MangaCandidate;

export type MediaRelationRow = {
    fromAnimeId: number | null;
    fromMangaId: number | null;
    toAnimeId: number | null;
    toMangaId: number | null;
    relationType: string;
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
