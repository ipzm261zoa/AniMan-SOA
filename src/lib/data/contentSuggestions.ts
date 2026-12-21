import {revalidatePath} from "next/cache";
import {Prisma} from "@/generated/prisma/client";
import {
    CONTENT_SUGGESTION_FIELDS,
    CONTENT_SUGGESTION_TARGET_LABELS,
    ContentSuggestionStatusValue,
    ContentSuggestionTargetTypeValue,
    getContentSuggestionFieldConfig,
} from "@/lib/content-suggestions/fields";
import {
    getContentSuggestionDeletedFolder,
    getContentSuggestionImageTargetFolder,
    getContentSuggestionUploadFolder,
} from "@/lib/content-suggestions/folders";
import {moveCloudinaryImage} from "@/lib/helpers/cloudinary";
import {getReleaseYear, normalizeMediaTitle} from "@/lib/helpers/mediaTitle";
import {normalizePersonName} from "@/lib/helpers/personName";
import {
    ANIME_KIND_OPTIONS,
    ANIME_RATING_OPTIONS,
    ANIME_STATUS_OPTIONS,
    MANGA_KIND_OPTIONS,
    MANGA_STATUS_OPTIONS,
    SelectOption,
} from "@/lib/media/options";
import {prisma} from "@/lib/prisma";

type SuggestionTargetRecord = Record<string, unknown> & {
    id: number;
};

export type ContentSuggestionTargetField = {
    currentValue: string;
    currentRawValue: string | number | number[] | null;
    label: string;
    options?: Array<{label: string; value: string}>;
    type: string;
    value: string;
};

export type ContentSuggestionTargetData = {
    fields: ContentSuggestionTargetField[];
    targetHref: string;
    targetLabel: string;
    targetTitle: string;
};

export type ContentSuggestionTitleConflict = {
    details: string;
    href: string;
    id: number;
    kind: string;
    matchedBy: string;
    matchedTitle: string;
    matchType: "exact" | "similar";
    status: string;
    title: string;
    titleEn: string | null;
    titleRomaji: string;
    typeLabel: string;
    year: number | null;
};

type CreateContentSuggestionInput = {
    createdById: string;
    field: string;
    newValue: unknown;
    reason?: unknown;
    targetId: number;
    targetType: ContentSuggestionTargetTypeValue;
};

type ReviewContentSuggestionInput = {
    action: "approve" | "reject";
    id: number;
    reviewComment?: unknown;
    reviewedById: string;
};

type ContentSuggestionFilters = {
    status?: ContentSuggestionStatusValue;
    targetId?: number;
    targetType?: ContentSuggestionTargetTypeValue;
};

const mediaTitleFields = new Set(["titleUa", "titleRomaji", "titleEn", "titleJp"]);

const targetSelect = {
    id: true,
    titleUa: true,
    titleRomaji: true,
    titleEn: true,
    titleJp: true,
    imageUrl: true,
    description: true,
    rating: true,
    kind: true,
    episodes: true,
    status: true,
    dateRelease: true,
    duration: true,
    studioId: true,
    genres: {
        select: {
            genre: {
                select: {
                    id: true,
                    name: true,
                },
            },
        },
    },
} satisfies Prisma.AnimeSelect;

const mangaSelect = {
    id: true,
    titleUa: true,
    titleRomaji: true,
    titleEn: true,
    titleJp: true,
    imageUrl: true,
    description: true,
    kind: true,
    chapters: true,
    volumes: true,
    dateRelease: true,
    status: true,
    publisherId: true,
    genres: {
        select: {
            genre: {
                select: {
                    id: true,
                    name: true,
                },
            },
        },
    },
} satisfies Prisma.MangaSelect;

const characterSelect = {
    id: true,
    nameUa: true,
    nameEn: true,
    nameJp: true,
    altName: true,
    biography: true,
    birthday: true,
    imageUrl: true,
} satisfies Prisma.CharactersSelect;

const peopleSelect = {
    id: true,
    nameUa: true,
    nameEn: true,
    nameJp: true,
    altName: true,
    biography: true,
    birthday: true,
    other: true,
    imageUrl: true,
} satisfies Prisma.PeopleSelect;

function toCleanString(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function toJsonValue(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
    if (value instanceof Date) {
        return value.toISOString();
    }

    if (value === null || value === undefined) {
        return Prisma.JsonNull;
    }

    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map((item) => (
            typeof item === "string" || typeof item === "number" || typeof item === "boolean" || item === null
                ? item
                : String(item)
        ));
    }

    return String(value);
}

function parseNumberList(value: unknown) {
    const items = Array.isArray(value)
        ? value
        : typeof value === "string" && value.trim()
            ? value.split(",")
            : [];

    const ids = [...new Set(items.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0))];

    return ids;
}

function parseSuggestedValue(type: string, value: unknown) {
    const stringValue = toCleanString(value);

    switch (type) {
        case "string":
            if (!stringValue) {
                return {error: "Поле не може бути порожнім", value: null};
            }

            return {error: null, value: stringValue};
        case "nullableString":
            return {error: null, value: stringValue || null};
        case "int": {
            const numberValue = Number(stringValue);
            if (!Number.isInteger(numberValue)) {
                return {error: "Потрібно вказати ціле число", value: null};
            }

            return {error: null, value: numberValue};
        }
        case "nullableInt": {
            if (!stringValue || stringValue === "?") {
                return {error: null, value: null};
            }

            const numberValue = Number(stringValue);
            if (!Number.isInteger(numberValue)) {
                return {error: "Потрібно вказати ціле число або залишити поле порожнім", value: null};
            }

            return {error: null, value: numberValue};
        }
        case "date": {
            const date = new Date(stringValue);
            if (!stringValue || Number.isNaN(date.getTime())) {
                return {error: "Потрібно вказати коректну дату", value: null};
            }

            return {error: null, value: date.toISOString()};
        }
        case "nullableDate": {
            if (!stringValue || stringValue === "?") {
                return {error: null, value: null};
            }

            const date = new Date(stringValue);
            if (Number.isNaN(date.getTime())) {
                return {error: "Потрібно вказати коректну дату або залишити поле порожнім", value: null};
            }

            return {error: null, value: date.toISOString()};
        }
        case "nullableRelation": {
            if (!stringValue) {
                return {error: null, value: null};
            }

            const numberValue = Number(stringValue);
            if (!Number.isInteger(numberValue) || numberValue <= 0) {
                return {error: "Потрібно вибрати значення зі списку", value: null};
            }

            return {error: null, value: numberValue};
        }
        case "relationList":
            return {error: null, value: parseNumberList(value)};
        default:
            return {error: "Непідтримуваний тип поля", value: null};
    }
}

function isAllowedCloudinaryImageUrl(value: unknown, targetType: ContentSuggestionTargetTypeValue) {
    if (typeof value !== "string" || !value.trim()) {
        return false;
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

    if (!cloudName) {
        return false;
    }

    try {
        const url = new URL(value);

        const suggestionFolder = getContentSuggestionUploadFolder(targetType);

        return url.protocol === "https:"
            && url.hostname === "res.cloudinary.com"
            && url.pathname.startsWith(`/${cloudName}/image/upload/`)
            && url.pathname.includes(`/${suggestionFolder}/`);
    } catch {
        return false;
    }
}

async function getTargetRecord(targetType: ContentSuggestionTargetTypeValue, targetId: number) {
    switch (targetType) {
        case "ANIME":
            return prisma.anime.findUnique({where: {id: targetId}, select: targetSelect});
        case "MANGA":
            return prisma.manga.findUnique({where: {id: targetId}, select: mangaSelect});
        case "CHARACTER":
            return prisma.characters.findUnique({where: {id: targetId}, select: characterSelect});
        case "PEOPLE":
            return prisma.people.findUnique({where: {id: targetId}, select: peopleSelect});
    }
}

function getTargetHref(targetType: ContentSuggestionTargetTypeValue, targetId: number) {
    switch (targetType) {
        case "ANIME":
            return `/anime/${targetId}`;
        case "MANGA":
            return `/manga/${targetId}`;
        case "CHARACTER":
            return `/character/${targetId}`;
        case "PEOPLE":
            return `/people/${targetId}`;
    }
}

function getTargetTitle(targetType: ContentSuggestionTargetTypeValue, record: SuggestionTargetRecord) {
    if (targetType === "ANIME" || targetType === "MANGA") {
        return String(record.titleUa || record.titleRomaji || `${CONTENT_SUGGESTION_TARGET_LABELS[targetType]} #${record.id}`);
    }

    return String(record.nameUa || record.nameEn || record.nameJp || `${CONTENT_SUGGESTION_TARGET_LABELS[targetType]} #${record.id}`);
}

function isMediaTitleSuggestion(targetType: ContentSuggestionTargetTypeValue, field: string) {
    return (targetType === "ANIME" || targetType === "MANGA") && mediaTitleFields.has(field);
}

function buildMediaTitleConflictDetails(item: {dateRelease: Date | null; kind: string}) {
    const values = [item.kind, getReleaseYear(item.dateRelease)?.toString()].filter(Boolean);

    return values.join(" / ");
}

function getMatchedByLabel(language: string | null | undefined) {
    switch (language) {
        case "romaji":
            return "Romaji";
        case "ua":
            return "Українська";
        case "en":
            return "Англійська";
        case "jp":
            return "Японська";
        case "alt":
            return "Alt";
        default:
            return "Назва";
    }
}

function getTitleConflictMatch(
    item: {
        normalizedTitle: string;
        titleAliases: {language: string | null; normalizedTitle: string; title: string}[];
        titleEn: string | null;
        titleJp: string | null;
        titleRomaji: string;
        titleUa: string | null;
    },
    normalizedTitle: string,
) {
    const titles = [
        {language: "romaji", title: item.titleRomaji},
        {language: "ua", title: item.titleUa},
        {language: "en", title: item.titleEn},
        {language: "jp", title: item.titleJp},
    ].filter((title): title is {language: string; title: string} => Boolean(title.title));
    const exactTitle = titles.find((title) => normalizeMediaTitle(title.title) === normalizedTitle);

    if (exactTitle) {
        return {
            matchedBy: getMatchedByLabel(exactTitle.language),
            matchedTitle: exactTitle.title,
            matchType: "exact" as const,
        };
    }

    const exactAlias = item.titleAliases.find((alias) => alias.normalizedTitle === normalizedTitle);

    if (exactAlias) {
        return {
            matchedBy: getMatchedByLabel(exactAlias.language),
            matchedTitle: exactAlias.title,
            matchType: "exact" as const,
        };
    }

    const similarTitle = titles.find((title) => {
        const normalizedCandidate = normalizeMediaTitle(title.title);

        return normalizedCandidate.includes(normalizedTitle) || normalizedTitle.includes(normalizedCandidate);
    });

    if (similarTitle) {
        return {
            matchedBy: getMatchedByLabel(similarTitle.language),
            matchedTitle: similarTitle.title,
            matchType: "similar" as const,
        };
    }

    const similarAlias = item.titleAliases.find((alias) => (
        alias.normalizedTitle.includes(normalizedTitle) || normalizedTitle.includes(alias.normalizedTitle)
    ));

    if (similarAlias) {
        return {
            matchedBy: getMatchedByLabel(similarAlias.language),
            matchedTitle: similarAlias.title,
            matchType: "similar" as const,
        };
    }

    return {
        matchedBy: getMatchedByLabel(null),
        matchedTitle: item.titleRomaji,
        matchType: item.normalizedTitle === normalizedTitle ? "exact" as const : "similar" as const,
    };
}

function buildMediaTitleConflictWhere(title: string, normalizedTitle: string) {
    const containsTitleFilter = {
        contains: title,
        mode: "insensitive" as const,
    };
    const normalizedContainsFilter = {
        contains: normalizedTitle,
    };
    const clauses: Prisma.AnimeWhereInput[] = [
        {normalizedTitle},
        {titleAliases: {some: {normalizedTitle}}},
        {titleUa: title},
        {titleRomaji: title},
        {titleEn: title},
        {titleJp: title},
    ];

    if (title.length >= 3) {
        clauses.push(
            {titleUa: containsTitleFilter},
            {titleRomaji: containsTitleFilter},
            {titleEn: containsTitleFilter},
            {titleJp: containsTitleFilter},
            {titleAliases: {some: {title: containsTitleFilter}}},
        );
    }

    if (normalizedTitle.length >= 3) {
        clauses.push(
            {normalizedTitle: normalizedContainsFilter},
            {titleAliases: {some: {normalizedTitle: normalizedContainsFilter}}},
        );
    }

    return clauses;
}

async function findTitleConflicts(
    targetType: ContentSuggestionTargetTypeValue,
    targetId: number,
    field: string,
    value: unknown,
): Promise<ContentSuggestionTitleConflict[]> {
    if (!isMediaTitleSuggestion(targetType, field)) {
        return [];
    }

    const title = toCleanString(value);
    const normalizedTitle = normalizeMediaTitle(title);

    if (!title || !normalizedTitle) {
        return [];
    }

    const commonSelect = {
        dateRelease: true,
        id: true,
        kind: true,
        normalizedTitle: true,
        status: true,
        titleAliases: {
            select: {
                language: true,
                normalizedTitle: true,
                title: true,
            },
        },
        titleEn: true,
        titleJp: true,
        titleRomaji: true,
        titleUa: true,
    };

    if (targetType === "ANIME") {
        const items = await prisma.anime.findMany({
            orderBy: [{dateRelease: "asc"}, {id: "asc"}],
            select: commonSelect,
            take: 6,
            where: {
                id: {not: targetId},
                OR: buildMediaTitleConflictWhere(title, normalizedTitle),
            },
        });

        return items.map((item) => {
            const match = getTitleConflictMatch(item, normalizedTitle);

            return {
                details: buildMediaTitleConflictDetails(item),
                href: `/anime/${item.id}`,
                id: item.id,
                kind: item.kind,
                matchedBy: match.matchedBy,
                matchedTitle: match.matchedTitle,
                matchType: match.matchType,
                status: item.status,
                title: item.titleUa || item.titleRomaji,
                titleEn: item.titleEn,
                titleRomaji: item.titleRomaji,
                typeLabel: CONTENT_SUGGESTION_TARGET_LABELS.ANIME,
                year: getReleaseYear(item.dateRelease),
            };
        });
    }

    const items = await prisma.manga.findMany({
        orderBy: [{dateRelease: "asc"}, {id: "asc"}],
        select: commonSelect,
        take: 6,
        where: {
            id: {not: targetId},
            OR: buildMediaTitleConflictWhere(title, normalizedTitle) as Prisma.MangaWhereInput[],
        },
    });

    return items.map((item) => {
        const match = getTitleConflictMatch(item, normalizedTitle);

        return {
            details: buildMediaTitleConflictDetails(item),
            href: `/manga/${item.id}`,
            id: item.id,
            kind: item.kind,
            matchedBy: match.matchedBy,
            matchedTitle: match.matchedTitle,
            matchType: match.matchType,
            status: item.status,
            title: item.titleUa || item.titleRomaji,
            titleEn: item.titleEn,
            titleRomaji: item.titleRomaji,
            typeLabel: CONTENT_SUGGESTION_TARGET_LABELS.MANGA,
            year: getReleaseYear(item.dateRelease),
        };
    });
}

function getStaticFieldOptions(targetType: ContentSuggestionTargetTypeValue, field: string): SelectOption[] | undefined {
    if (targetType === "ANIME") {
        if (field === "rating") return ANIME_RATING_OPTIONS;
        if (field === "kind") return ANIME_KIND_OPTIONS;
        if (field === "status") return ANIME_STATUS_OPTIONS;
    }

    if (targetType === "MANGA") {
        if (field === "kind") return MANGA_KIND_OPTIONS;
        if (field === "status") return MANGA_STATUS_OPTIONS;
    }

    return undefined;
}

async function getFieldOptions(targetType: ContentSuggestionTargetTypeValue, field: string) {
    const staticOptions = getStaticFieldOptions(targetType, field);

    if (staticOptions) {
        return staticOptions;
    }

    if (targetType === "ANIME" && field === "studioId") {
        const studios = await prisma.studios.findMany({
            orderBy: {name: "asc"},
            select: {
                id: true,
                name: true,
            },
        });

        return studios.map((item) => ({label: item.name, value: String(item.id)}));
    }

    if (targetType === "MANGA" && field === "publisherId") {
        const publishers = await prisma.publishers.findMany({
            orderBy: {name: "asc"},
            select: {
                id: true,
                name: true,
            },
        });

        return publishers.map((item) => ({label: item.name, value: String(item.id)}));
    }

    if (field === "genreIds") {
        const genres = await prisma.genre.findMany({
            orderBy: {name: "asc"},
            select: {
                id: true,
                name: true,
            },
        });

        return genres.map((item) => ({label: item.name, value: String(item.id)}));
    }

    return undefined;
}

function getRelationLabel(options: Array<{label: string; value: string}> | undefined, value: unknown) {
    if (value === null || value === undefined || value === "") {
        return "";
    }

    return options?.find((option) => option.value === String(value))?.label ?? String(value);
}

function getRelationListLabel(options: Array<{label: string; value: string}> | undefined, value: unknown) {
    const ids = parseNumberList(value);

    return ids
        .map((id) => options?.find((option) => option.value === String(id))?.label ?? String(id))
        .join(" / ");
}

async function validateRelationValue(
    targetType: ContentSuggestionTargetTypeValue,
    field: string,
    value: unknown,
) {
    const options = await getFieldOptions(targetType, field);
    if (!options) return null;

    const allowedIds = new Set(options.map((option) => Number(option.value)));
    const allowedValues = new Set(options.map((option) => option.value));

    if (field === "genreIds") {
        const ids = parseNumberList(value);
        return ids.every((id) => allowedIds.has(id)) ? null : "Один або кілька жанрів не знайдено";
    }

    if (value === null || value === undefined || value === "") {
        return null;
    }

    if (field === "studioId" || field === "publisherId") {
        return allowedIds.has(Number(value)) ? null : "Вибране значення не знайдено";
    }

    return allowedValues.has(String(value)) ? null : "Вибране значення не знайдено";
}

function getRawFieldValue(record: SuggestionTargetRecord, field: string) {
    if (field === "genreIds") {
        const genres = record.genres;

        if (!Array.isArray(genres)) {
            return [];
        }

        return genres
            .map((item) => {
                if (!item || typeof item !== "object" || !("genre" in item)) return null;

                const genre = item.genre;
                return genre && typeof genre === "object" && "id" in genre ? Number(genre.id) : null;
            })
            .filter((id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0);
    }

    return record[field] ?? null;
}

function formatFieldValue(
    value: unknown,
    type: string,
    options?: Array<{label: string; value: string}>,
) {
    if (type === "nullableRelation") {
        return getRelationLabel(options, value);
    }

    if (type === "relationList") {
        return getRelationListLabel(options, value);
    }

    return formatEditableValue(value);
}

function formatEditableValue(value: unknown) {
    if (value === null || value === undefined) {
        return "";
    }

    if (value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }

    return String(value);
}

function buildUpdateData(
    targetType: ContentSuggestionTargetTypeValue,
    field: string,
    value: Prisma.JsonValue,
) {
    const data: Record<string, unknown> = {
        [field]: field === "dateRelease" || field === "birthday"
            ? value ? new Date(String(value)) : null
            : value,
    };

    if ((targetType === "ANIME" || targetType === "MANGA") && field === "titleRomaji" && typeof value === "string") {
        data.normalizedTitle = normalizeMediaTitle(value);
    }

    if ((targetType === "CHARACTER" || targetType === "PEOPLE") && field === "nameEn" && typeof value === "string") {
        data.normalizedName = normalizePersonName(value);
    }

    return data;
}

async function applySuggestion(targetType: ContentSuggestionTargetTypeValue, targetId: number, field: string, value: Prisma.JsonValue) {
    let valueToApply = value;

    if (field === "imageUrl" && typeof value === "string") {
        valueToApply = await moveCloudinaryImage(value, getContentSuggestionImageTargetFolder(targetType)) ?? value;
    }

    if (field === "genreIds") {
        const genreIds = parseNumberList(valueToApply);

        if (targetType === "ANIME") {
            await prisma.animeGenreOnAnime.deleteMany({where: {animeId: targetId}});
            if (genreIds.length > 0) {
                await prisma.animeGenreOnAnime.createMany({
                    data: genreIds.map((genreId) => ({animeId: targetId, genreId})),
                    skipDuplicates: true,
                });
            }
        }

        if (targetType === "MANGA") {
            await prisma.mangaGenreOnManga.deleteMany({where: {mangaId: targetId}});
            if (genreIds.length > 0) {
                await prisma.mangaGenreOnManga.createMany({
                    data: genreIds.map((genreId) => ({genreId, mangaId: targetId})),
                    skipDuplicates: true,
                });
            }
        }

        revalidatePath(getTargetHref(targetType, targetId));
        return valueToApply;
    }

    const data = buildUpdateData(targetType, field, valueToApply);

    switch (targetType) {
        case "ANIME":
            await prisma.anime.update({where: {id: targetId}, data});
            break;
        case "MANGA":
            await prisma.manga.update({where: {id: targetId}, data});
            break;
        case "CHARACTER":
            await prisma.characters.update({where: {id: targetId}, data});
            break;
        case "PEOPLE":
            await prisma.people.update({where: {id: targetId}, data});
            break;
    }

    revalidatePath(getTargetHref(targetType, targetId));
    return valueToApply;
}

export async function createContentSuggestion(input: CreateContentSuggestionInput) {
    if (!Number.isInteger(input.targetId) || input.targetId <= 0) {
        return {error: "Неправильна сутність"};
    }

    const fieldConfig = getContentSuggestionFieldConfig(input.targetType, input.field);

    if (!fieldConfig) {
        return {error: "Це поле не можна запропонувати для редагування"};
    }

    const target = await getTargetRecord(input.targetType, input.targetId);

    if (!target) {
        return {error: "Сутність не знайдено"};
    }

    const parsedValue = parseSuggestedValue(fieldConfig.type, input.newValue);

    if (parsedValue.error) {
        return {error: parsedValue.error};
    }

    const relationError = await validateRelationValue(input.targetType, input.field, parsedValue.value);

    if (relationError) {
        return {error: relationError};
    }

    if (input.field === "imageUrl" && !isAllowedCloudinaryImageUrl(parsedValue.value, input.targetType)) {
        return {error: "Зображення можна змінити лише через завантаження файлу"};
    }

    const oldValue = getRawFieldValue(target as SuggestionTargetRecord, input.field);
    const newValue = parsedValue.value;

    if (JSON.stringify(toJsonValue(oldValue)) === JSON.stringify(toJsonValue(newValue))) {
        return {error: "Нове значення збігається з поточним"};
    }

    const suggestion = await prisma.contentSuggestion.create({
        data: {
            createdById: input.createdById,
            field: input.field,
            newValue: toJsonValue(newValue),
            oldValue: toJsonValue(oldValue),
            reason: toCleanString(input.reason) || null,
            targetId: input.targetId,
            targetType: input.targetType,
        },
        select: {id: true},
    });
    const titleConflicts = await findTitleConflicts(input.targetType, input.targetId, input.field, newValue);

    revalidatePath("/admin/content-suggestions");

    return {suggestion, titleConflicts};
}

export async function getContentSuggestionTargetData(
    targetType: ContentSuggestionTargetTypeValue,
    targetId: number,
): Promise<ContentSuggestionTargetData | null> {
    const target = await getTargetRecord(targetType, targetId);

    if (!target) {
        return null;
    }

    const record = target as SuggestionTargetRecord;
    const fields = await Promise.all(Object.entries(CONTENT_SUGGESTION_FIELDS[targetType]).map(async ([value, config]) => {
        const options = await getFieldOptions(targetType, value);
        const currentRawValue = getRawFieldValue(record, value);

        return {
            currentRawValue: Array.isArray(currentRawValue)
                ? currentRawValue
                : typeof currentRawValue === "number" || typeof currentRawValue === "string" || currentRawValue === null
                    ? currentRawValue
                    : formatEditableValue(currentRawValue),
            currentValue: formatFieldValue(currentRawValue, config.type, options),
            label: config.label,
            options,
            type: config.type,
            value,
        };
    }));

    return {
        fields,
        targetHref: getTargetHref(targetType, targetId),
        targetLabel: CONTENT_SUGGESTION_TARGET_LABELS[targetType],
        targetTitle: getTargetTitle(targetType, record),
    };
}

export async function reviewContentSuggestion(input: ReviewContentSuggestionInput) {
    const suggestion = await prisma.contentSuggestion.findUnique({
        where: {id: input.id},
    });

    if (!suggestion) {
        return {error: "Пропозицію не знайдено", status: 404};
    }

    if (suggestion.status !== "PENDING") {
        return {error: "Цю пропозицію вже опрацьовано", status: 400};
    }

    let reviewedNewValue = suggestion.newValue;

    if (input.action === "approve") {
        reviewedNewValue = await applySuggestion(
            suggestion.targetType as ContentSuggestionTargetTypeValue,
            suggestion.targetId,
            suggestion.field,
            suggestion.newValue,
        ) ?? suggestion.newValue;
    } else if (suggestion.field === "imageUrl" && typeof suggestion.newValue === "string") {
        reviewedNewValue = await moveCloudinaryImage(
            suggestion.newValue,
            getContentSuggestionDeletedFolder(suggestion.targetType as ContentSuggestionTargetTypeValue),
        ) ?? suggestion.newValue;
    }

    await prisma.contentSuggestion.update({
        where: {id: suggestion.id},
        data: {
            newValue: toJsonValue(reviewedNewValue),
            reviewedAt: new Date(),
            reviewedById: input.reviewedById,
            reviewComment: toCleanString(input.reviewComment) || null,
            status: input.action === "approve" ? "APPROVED" : "REJECTED",
        },
        select: {id: true},
    });

    revalidatePath("/admin/content-suggestions");

    return {success: true};
}

export async function getContentSuggestions(filters?: ContentSuggestionStatusValue | ContentSuggestionFilters) {
    const normalizedFilters = typeof filters === "string"
        ? {status: filters}
        : filters ?? {};
    const suggestions = await prisma.contentSuggestion.findMany({
        include: {
            createdBy: {
                select: {
                    id: true,
                    nickname: true,
                },
            },
            reviewedBy: {
                select: {
                    id: true,
                    nickname: true,
                },
            },
        },
        orderBy: [
            {id: "desc"},
        ],
        where: {
            ...(normalizedFilters.status ? {status: normalizedFilters.status} : {}),
            ...(normalizedFilters.targetType ? {targetType: normalizedFilters.targetType} : {}),
            ...(normalizedFilters.targetId ? {targetId: normalizedFilters.targetId} : {}),
        },
    });
    const targetRecords = await Promise.all(suggestions.map(async (suggestion) => ({
        id: suggestion.id,
        record: await getTargetRecord(suggestion.targetType as ContentSuggestionTargetTypeValue, suggestion.targetId),
    })));
    const targets = new Map(targetRecords.map((item) => [item.id, item.record as SuggestionTargetRecord | null]));

    return Promise.all(suggestions.map(async (suggestion) => {
        const targetType = suggestion.targetType as ContentSuggestionTargetTypeValue;
        const target = targets.get(suggestion.id);
        const fieldConfig = getContentSuggestionFieldConfig(targetType, suggestion.field);
        const options = await getFieldOptions(targetType, suggestion.field);
        const titleConflicts = await findTitleConflicts(
            targetType,
            suggestion.targetId,
            suggestion.field,
            suggestion.newValue,
        );

        return {
            ...suggestion,
            createdAt: suggestion.createdAt.toISOString(),
            displayNewValue: formatFieldValue(suggestion.newValue, fieldConfig?.type ?? "", options),
            displayOldValue: formatFieldValue(suggestion.oldValue, fieldConfig?.type ?? "", options),
            fieldLabel: fieldConfig?.label ?? suggestion.field,
            isImageSuggestion: suggestion.field === "imageUrl",
            reviewedAt: suggestion.reviewedAt?.toISOString() ?? null,
            targetHref: getTargetHref(targetType, suggestion.targetId),
            targetLabel: CONTENT_SUGGESTION_TARGET_LABELS[targetType],
            targetTitle: target ? getTargetTitle(targetType, target) : `${CONTENT_SUGGESTION_TARGET_LABELS[targetType]} #${suggestion.targetId}`,
            titleConflicts,
            updatedAt: suggestion.updatedAt.toISOString(),
        };
    }));
}

export type ContentSuggestionListItem = Awaited<ReturnType<typeof getContentSuggestions>>[number];
