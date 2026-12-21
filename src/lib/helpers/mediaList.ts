export const ANIME_LIST_STATUSES = [
    {value: "Планую", label: "Планую"},
    {value: "Дивлюся", label: "Дивлюся"},
    {value: "Передивляюся", label: "Передивляюся"},
    {value: "Переглянуто", label: "Переглянуто"},
    {value: "Відкладено", label: "Відкладено"},
    {value: "Кинуто", label: "Кинуто"},
] as const;

export const MANGA_LIST_STATUSES = [
    {value: "Планую", label: "Планую"},
    {value: "Читаю", label: "Читаю"},
    {value: "Прочитано", label: "Прочитано"},
    {value: "Відкладено", label: "Відкладено"},
    {value: "Кинуто", label: "Кинуто"},
] as const;

export type AnimeListStatus = (typeof ANIME_LIST_STATUSES)[number]["value"];
export type MangaListStatus = (typeof MANGA_LIST_STATUSES)[number]["value"];
export type ListStatusTone = "primary" | "secondary" | "success" | "warm" | "danger" | "neutral";

export function isAnimeListStatus(value: unknown): value is AnimeListStatus {
    return typeof value === "string" && ANIME_LIST_STATUSES.some((status) => status.value === value);
}

export function isMangaListStatus(value: unknown): value is MangaListStatus {
    return typeof value === "string" && MANGA_LIST_STATUSES.some((status) => status.value === value);
}

export function getListStatusTone(status: string): ListStatusTone {
    switch (status) {
        case "Дивлюся":
        case "Читаю":
            return "primary";
        case "Передивляюся":
            return "secondary";
        case "Переглянуто":
        case "Прочитано":
            return "success";
        case "Планую":
            return "warm";
        case "Кинуто":
            return "danger";
        default:
            return "neutral";
    }
}

export function getListStatusColor(status: string) {
    switch (getListStatusTone(status)) {
        case "primary":
            return "var(--am-primary)";
        case "secondary":
            return "var(--am-secondary)";
        case "success":
            return "var(--am-success)";
        case "warm":
            return "var(--am-warn)";
        case "danger":
            return "var(--am-danger)";
        default:
            return "var(--am-ink-4)";
    }
}

// Класи заголовка секції статусу: м'який фон + насичений текст у тоні статусу.
export const LIST_STATUS_HEADER_CLASS: Record<ListStatusTone, string> = {
    primary: "bg-am-primary-soft text-am-primary-ink",
    secondary: "bg-am-secondary-soft text-am-secondary-ink",
    success: "bg-am-success-soft text-am-success-ink",
    warm: "bg-am-warn-soft text-am-warn-ink",
    danger: "bg-am-danger-soft text-am-danger-ink",
    neutral: "bg-am-surface-2 text-am-ink",
};

export function toOptionalNumber(value: unknown) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const numberValue = Number(value);

    return Number.isInteger(numberValue) ? numberValue : null;
}

export function toNonNegativeInt(value: unknown, fallback = 0) {
    const numberValue = Number(value);

    if (!Number.isInteger(numberValue) || numberValue < 0) {
        return fallback;
    }

    return numberValue;
}
