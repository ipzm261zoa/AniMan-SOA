export type MediaQualityType = "anime" | "manga";
export type MediaQualitySeverity = "error" | "warning" | "info";
export type MediaQualityIssueCode =
    | "missing_normalized_title"
    | "missing_primary_alias"
    | "primary_alias_mismatch"
    | "empty_alias_normalized_title"
    | "invalid_episodes"
    | "invalid_duration"
    | "invalid_volumes"
    | "invalid_chapters"
    | "missing_title_ua"
    | "missing_title_en"
    | "missing_title_jp"
    | "missing_description"
    | "missing_image"
    | "missing_date_release"
    | "missing_genres"
    | "missing_studio"
    | "missing_publisher"
    | "missing_episodes"
    | "missing_duration"
    | "missing_volumes"
    | "missing_chapters"
    | "wrong_script_title_ua"
    | "wrong_script_title_romaji"
    | "wrong_script_title_en"
    | "wrong_script_title_jp"
    | "suspicious_title_translation";

export type MediaQualityIssue = {
    code: MediaQualityIssueCode;
    severity: MediaQualitySeverity;
    message: string;
    field?: string;
    relatedMedia?: {
        type: MediaQualityType;
        id: number;
        title: string;
        matchedTitle: string;
    };
};

export type MediaQualityAlias = {
    title: string;
    normalizedTitle: string;
    language: string | null;
    source: string;
    isPrimary: boolean;
};

export type MediaQualityItem = {
    id: number;
    type: MediaQualityType;
    titleUa: string | null;
    titleRomaji: string;
    titleEn: string | null;
    titleJp: string | null;
    normalizedTitle: string;
    description: string | null;
    imageUrl: string | null;
    kind: string;
    status: string;
    dateRelease: Date | null;
    episodes?: number | null;
    duration?: number | null;
    studioId?: number | null;
    chapters?: number | null;
    volumes?: number | null;
    publisherId?: number | null;
    genres: {genreId: number}[];
    titleAliases: MediaQualityAlias[];
};

export type MediaQualityReportItem = {
    type: MediaQualityType;
    id: number;
    title: string;
    issues: MediaQualityIssue[];
};
