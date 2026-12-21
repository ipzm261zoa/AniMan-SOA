export type MediaUnificationType = "anime" | "manga";
export type MediaUnificationMatchedBy = "romaji" | "ua" | "en" | "jp" | "alt";
export type MediaUnificationMatchType = "exact" | "similar";
export type MediaUnificationDecision = "duplicate" | "review" | "related" | "allow";

export type MediaTitleAliasForUnification = {
    title: string;
    normalizedTitle: string;
    language: string | null;
    source: string;
    isPrimary: boolean;
};

export type MediaUnificationInput = {
    type: MediaUnificationType;
    title: string;
    excludeId?: number | null;
    kind?: string | null;
    dateRelease?: string | Date | null;
    episodes?: number | null;
    duration?: number | null;
    studioId?: number | null;
    chapters?: number | null;
    volumes?: number | null;
    publisherId?: number | null;
};

export type MediaUnificationCandidate = {
    id: number;
    type: MediaUnificationType;
    titleUa: string | null;
    titleRomaji: string;
    titleEn: string | null;
    titleJp: string | null;
    normalizedTitle: string;
    kind: string;
    status: string;
    dateRelease: Date | null;
    episodes?: number | null;
    duration?: number | null;
    studioId?: number | null;
    chapters?: number | null;
    volumes?: number | null;
    publisherId?: number | null;
    titleAliases: MediaTitleAliasForUnification[];
};

export type MediaUnificationReason = {
    code: string;
    label: string;
    weight: number;
};

export type MediaUnificationResult = {
    id: number;
    type: MediaUnificationType;
    titleUa: string | null;
    titleRomaji: string;
    titleEn: string | null;
    titleJp: string | null;
    kind: string;
    status: string;
    year: number | null;
    href: string;
    matchType: MediaUnificationMatchType;
    matchedBy: MediaUnificationMatchedBy;
    matchedTitle: string;
    score: number;
    decision: MediaUnificationDecision;
    reasons: MediaUnificationReason[];
};
