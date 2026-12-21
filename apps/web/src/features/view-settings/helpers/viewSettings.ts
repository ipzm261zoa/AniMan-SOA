// Налаштування вигляду каталогу. Зберігаються в cookie, щоб їх читав і сервер (без мерехтіння), і клієнт.

export type CatalogCardSize = "compact" | "normal" | "detailed";
export type CatalogLayout = "grid" | "list";

export type ViewSettings = {
    cardSize: CatalogCardSize;
    layout: CatalogLayout;
    perPage: number;
    filtersHidden: boolean;
    stickyFilter: boolean;
    openInNewTab: boolean;
    hoverDelay: number;
    gridColumns: number;
    // Розмір/вигляд списку профілю: compact/normal — картки, detailed — таблиця. Глобальний (спільний cookie).
    listSize: CatalogCardSize;
};

export const VIEW_SETTINGS_COOKIE = "view-settings";

// Розмір сторінки задається текстом (Маленька/Середня/Велика), бо фактична к-сть карток
// округлюється під ширину ряду (effectiveCatalogPerPage) — показувати точне число було б оманливо.
export const PER_PAGE_CHOICES: {value: number; label: string}[] = [
    {value: 20, label: "Маленька"},
    {value: 40, label: "Середня"},
    {value: 60, label: "Велика"},
];

export const PER_PAGE_OPTIONS = PER_PAGE_CHOICES.map((choice) => choice.value);

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
    cardSize: "normal",
    layout: "grid",
    perPage: 40,
    filtersHidden: false,
    stickyFilter: false,
    openInNewTab: false,
    hoverDelay: 150,
    gridColumns: 0,
    listSize: "detailed",
};

const CARD_SIZES: CatalogCardSize[] = ["compact", "normal", "detailed"];

export const CARD_SIZE_LABELS: Record<CatalogCardSize, string> = {
    compact: "Компактно",
    normal: "Нормально",
    detailed: "Детально",
};

// Сітка карток для кожного розміру (ширша minmax → більші картки, менше в ряд).
// На мобільному завжди компактно; обраний розмір діє від sm — бо великі картки на вузькому екрані недоречні.
// auto-fill (а НЕ auto-fit): за 1-2 результатів картки лишаються нормального розміру, а не розтягуються на весь рядок.
export const CARD_SIZE_GRID_CLASS: Record<CatalogCardSize, string> = {
    compact: "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3",
    normal: "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4",
    detailed: "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(196px,1fr))] sm:gap-4",
};

export function parseViewSettings(raw: string | undefined | null): ViewSettings {
    if (!raw) {
        return DEFAULT_VIEW_SETTINGS;
    }

    try {
        const parsed = JSON.parse(raw) as Partial<ViewSettings>;

        return {
            cardSize: CARD_SIZES.includes(parsed.cardSize as CatalogCardSize)
                ? (parsed.cardSize as CatalogCardSize)
                : DEFAULT_VIEW_SETTINGS.cardSize,
            layout: "grid",
            perPage:
                typeof parsed.perPage === "number" && PER_PAGE_OPTIONS.includes(parsed.perPage)
                    ? parsed.perPage
                    : DEFAULT_VIEW_SETTINGS.perPage,
            filtersHidden: Boolean(parsed.filtersHidden),
            stickyFilter: Boolean(parsed.stickyFilter),
            openInNewTab: Boolean(parsed.openInNewTab),
            hoverDelay:
                typeof parsed.hoverDelay === "number" && parsed.hoverDelay >= 0 && parsed.hoverDelay <= 2000
                    ? parsed.hoverDelay
                    : DEFAULT_VIEW_SETTINGS.hoverDelay,
            gridColumns:
                typeof parsed.gridColumns === "number" && parsed.gridColumns >= 0 && parsed.gridColumns <= 24
                    ? Math.floor(parsed.gridColumns)
                    : DEFAULT_VIEW_SETTINGS.gridColumns,
            listSize: CARD_SIZES.includes(parsed.listSize as CatalogCardSize) ? (parsed.listSize as CatalogCardSize) : "detailed",
        };
    } catch {
        return DEFAULT_VIEW_SETTINGS;
    }
}

export function serializeViewSettings(settings: ViewSettings): string {
    return JSON.stringify(settings);
}

// К-сть колонок сітки вимірюється на клієнті (CatalogGrid) і кладеться в cookie. Сервер
// округлює perPage вгору до кратного колонкам, щоб останній ряд завжди був повний — без
// порожніх клітинок. У режимі списку (layout="list") округлення не діє: там один елемент у ряд.
export function effectiveCatalogPerPage(settings: ViewSettings): number {
    if (settings.layout !== "grid" || settings.gridColumns <= 0) {
        return settings.perPage;
    }

    return Math.ceil(settings.perPage / settings.gridColumns) * settings.gridColumns;
}
