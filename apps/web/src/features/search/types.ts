export type SearchEntityType = "anime" | "manga" | "character" | "people" | "studio" | "publisher";

export type SearchResultMeta = {
    kind?: string | null;
    status?: string | null;
    year?: number | null;
    studio?: string | null;
    genres?: string[];
    score?: number | null;
    // Короткі факти для сутностей (студія/видавництво/персонаж/людина): напр. «12 аніме».
    facts?: string[];
};

export type SearchResult = {
    id: number;
    title: string;
    subtitle?: string;
    imageUrl?: string | null;
    href: string;
    meta?: SearchResultMeta;
};

export type SearchEntityConfig = {
    type: SearchEntityType;
    label: string;
    basePath: string;
    hasImage: boolean;
};

export const SEARCH_ENTITIES: SearchEntityConfig[] = [
    {type: "anime", label: "Аніме", basePath: "/anime", hasImage: true},
    {type: "manga", label: "Манга", basePath: "/manga", hasImage: true},
    {type: "character", label: "Персонажі", basePath: "/character", hasImage: true},
    {type: "people", label: "Люди", basePath: "/people", hasImage: true},
    {type: "studio", label: "Студії", basePath: "/studio", hasImage: true},
    {type: "publisher", label: "Видавництва", basePath: "/publisher", hasImage: false},
];

const TYPES: string[] = SEARCH_ENTITIES.map((entity) => entity.type);

export function isSearchEntityType(value: string): value is SearchEntityType {
    return TYPES.includes(value);
}

export function detailHref(type: SearchEntityType, id: number): string {
    return `/${type}/${id}`;
}

// Точний перший сегмент = каталог. Деталі (/anime/123), головна, інше → null.
export function getSearchTypeFromPath(pathname: string): SearchEntityType | null {
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length !== 1) return null;
    const entity = SEARCH_ENTITIES.find((item) => item.basePath === `/${segments[0]}`);
    return entity ? entity.type : null;
}
