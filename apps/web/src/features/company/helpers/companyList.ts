import type {CatalogSearchParams} from "@/lib/helpers/catalog";

// Фільтри списку компаній (студії / видавництва). Дані малі, тож фільтрація/сортування — у пам'яті.
export type CompanyListParams = {
    q: string;
    sort: string;
    withTitles: boolean;
    countRanges: string[];
};

export type CompanyCountRange = {value: string; label: string; min: number; max: number};

export const COMPANY_COUNT_RANGES: CompanyCountRange[] = [
    {value: "1-10", label: "До 10", min: 1, max: 10},
    {value: "11-50", label: "11–50", min: 11, max: 50},
    {value: "51+", label: "Більше 50", min: 51, max: Number.POSITIVE_INFINITY},
];

export type CompanyPoster = {
    id: number;
    imageUrl: string | null;
    titleUa: string | null;
    titleRomaji: string;
};

export type CompanyListItem = {
    id: number;
    name: string;
    logoUrl: string | null;
    count: number;
    activityCount: number;
    posters: CompanyPoster[];
};

function one(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value ?? "").trim();
}

function many(value: string | string[] | undefined): string[] {
    const raw = Array.isArray(value) ? value : value === undefined ? [] : [value];
    return raw
        .flatMap((entry) => entry.split(","))
        .map((entry) => entry.trim())
        .filter(Boolean);
}

export function parseCompanyListParams(searchParams: CatalogSearchParams): CompanyListParams {
    return {
        q: one(searchParams.q),
        sort: one(searchParams.sort) || "activity",
        withTitles: one(searchParams.withTitles) === "1",
        countRanges: many(searchParams.count),
    };
}

export function filterAndSortCompanies(items: CompanyListItem[], params: CompanyListParams): CompanyListItem[] {
    let result = items;

    if (params.withTitles) {
        result = result.filter((item) => item.count > 0);
    }

    if (params.countRanges.length > 0) {
        const ranges = COMPANY_COUNT_RANGES.filter((range) => params.countRanges.includes(range.value));
        result = result.filter((item) => ranges.some((range) => item.count >= range.min && item.count <= range.max));
    }

    const sorted = [...result];
    if (params.sort === "count") {
        sorted.sort((a, b) => b.count - a.count);
    } else if (params.sort === "name") {
        sorted.sort((a, b) => a.name.localeCompare(b.name, "uk"));
    } else {
        sorted.sort((a, b) => b.activityCount - a.activityCount);
    }

    return sorted;
}
