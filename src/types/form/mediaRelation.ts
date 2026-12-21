export type MediaRelationTargetType = "anime" | "manga";

export type MediaRelationTypeValue =
    | "PREQUEL"
    | "SEQUEL"
    | "ADAPTATION"
    | "SIDE_STORY"
    | "SPIN_OFF"
    | "ALTERNATIVE_VERSION"
    | "SUMMARY"
    | "OTHER";

export type MediaRelationOption = {
    id: number;
    type: MediaRelationTargetType;
    titleUa: string | null;
    titleRomaji: string;
    titleEn: string | null;
    imageUrl: string | null;
    kind: string;
    dateRelease: Date | string | null;
    disabled?: boolean;
    disabledReason?: string | null;
};

export type MediaRelationSelection = {
    target: MediaRelationOption;
    targetId: number;
    targetType: MediaRelationTargetType;
    relationType: MediaRelationTypeValue;
    note: string | null;
};
