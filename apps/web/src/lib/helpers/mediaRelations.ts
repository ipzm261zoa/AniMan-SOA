import {
    MediaRelationSelection,
    MediaRelationTargetType,
    MediaRelationTypeValue,
} from "@/types/form/mediaRelation";

export const MEDIA_RELATION_TYPE_LABELS: Record<MediaRelationTypeValue, string> = {
    PREQUEL: "Передісторія",
    SEQUEL: "Продовження",
    ADAPTATION: "Адаптація",
    SIDE_STORY: "Побічна історія",
    SPIN_OFF: "Спіноф",
    ALTERNATIVE_VERSION: "Альтернативна версія",
    SUMMARY: "Переказ",
    OTHER: "Інше",
};

export const MEDIA_RELATION_TYPE_OPTIONS = Object.entries(MEDIA_RELATION_TYPE_LABELS).map(([value, label]) => ({
    label,
    value: value as MediaRelationTypeValue,
}));

export const INVERSE_MEDIA_RELATION_TYPES: Record<MediaRelationTypeValue, MediaRelationTypeValue> = {
    PREQUEL: "SEQUEL",
    SEQUEL: "PREQUEL",
    ADAPTATION: "ADAPTATION",
    SIDE_STORY: "SIDE_STORY",
    SPIN_OFF: "SPIN_OFF",
    ALTERNATIVE_VERSION: "ALTERNATIVE_VERSION",
    SUMMARY: "SUMMARY",
    OTHER: "OTHER",
};

type MediaRelationInput = {
    targetId?: unknown;
    targetType?: unknown;
    relationType?: unknown;
    note?: unknown;
};

type MediaRelationSource = {
    id?: number;
    type: MediaRelationTargetType;
};

const RELATION_TYPES = new Set<MediaRelationTypeValue>(
    Object.keys(MEDIA_RELATION_TYPE_LABELS) as MediaRelationTypeValue[],
);

function toCleanString(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function isMediaType(value: unknown): value is MediaRelationTargetType {
    return value === "anime" || value === "manga";
}

function isRelationType(value: unknown): value is MediaRelationTypeValue {
    return typeof value === "string" && RELATION_TYPES.has(value as MediaRelationTypeValue);
}

export function getPerspectiveRelationType(type: string, incoming: boolean): MediaRelationTypeValue {
    if (type === "SOURCE") {
        return "ADAPTATION";
    }

    if (!isRelationType(type)) {
        return "OTHER";
    }

    return incoming ? INVERSE_MEDIA_RELATION_TYPES[type] : type;
}

export function toMediaRelationRelations(value: unknown, source: MediaRelationSource) {
    if (!Array.isArray(value)) {
        return [];
    }

    const selected = new Map<string, Omit<MediaRelationSelection, "target">>();

    for (const item of value) {
        if (!item || typeof item !== "object") continue;

        const {note, relationType, targetId, targetType} = item as MediaRelationInput;
        const parsedTargetId = Number(targetId);

        if (!Number.isInteger(parsedTargetId) || parsedTargetId <= 0) continue;
        if (!isMediaType(targetType) || !isRelationType(relationType)) continue;
        if (source.id && source.type === targetType && source.id === parsedTargetId) continue;

        selected.set(`${targetType}:${parsedTargetId}:${relationType}`, {
            targetId: parsedTargetId,
            targetType,
            relationType,
            note: toCleanString(note) || null,
        });
    }

    return [...selected.values()];
}

export function validateMediaRelationRules(
    relations: ReturnType<typeof toMediaRelationRelations>,
    source: MediaRelationSource,
) {
    const sequelCount = relations.filter((item) => item.relationType === "SEQUEL").length;
    const prequelCount = relations.filter((item) => item.relationType === "PREQUEL").length;
    const invalidAdaptation = relations.some((item) => (
        item.relationType === "ADAPTATION" && item.targetType === source.type
    ));

    if (sequelCount > 1) {
        return "Для одного твору можна вибрати лише одне продовження.";
    }

    if (prequelCount > 1) {
        return "Для одного твору можна вибрати лише одну передісторію.";
    }

    if (invalidAdaptation) {
        return "Адаптація має зв’язувати різні типи творів: аніме з мангою або мангу з аніме.";
    }

    return null;
}

export function toMediaRelationCreateData(
    source: Required<MediaRelationSource>,
    relations: ReturnType<typeof toMediaRelationRelations>,
) {
    return relations.map((item) => {
        const target = {
            id: item.targetId,
            type: item.targetType,
        };
        const reverse = item.relationType === "PREQUEL";
        const relationType = reverse ? INVERSE_MEDIA_RELATION_TYPES[item.relationType] : item.relationType;
        const from = reverse ? target : source;
        const to = reverse ? source : target;

        return {
            fromAnimeId: from.type === "anime" ? from.id : null,
            fromMangaId: from.type === "manga" ? from.id : null,
            toAnimeId: to.type === "anime" ? to.id : null,
            toMangaId: to.type === "manga" ? to.id : null,
            relationType,
            note: item.note,
        };
    });
}

export function getMediaRelationRewriteWhere(source: Required<MediaRelationSource>) {
    return source.type === "anime"
        ? {
            OR: [
                {fromAnimeId: source.id},
                {toAnimeId: source.id},
            ],
        }
        : {
            OR: [
                {fromMangaId: source.id},
                {toMangaId: source.id},
            ],
        };
}

export function getMediaRelationConflictIgnoreWhere(source: Required<MediaRelationSource>) {
    return source.type === "anime"
        ? {
            NOT: {
                OR: [
                    {fromAnimeId: source.id},
                    {toAnimeId: source.id},
                ],
            },
        }
        : {
            NOT: {
                OR: [
                    {fromMangaId: source.id},
                    {toMangaId: source.id},
                ],
            },
        };
}
