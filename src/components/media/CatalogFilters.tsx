import Link from "next/link";
import FilterCheckboxGroup from "@/components/media/FilterCheckboxGroup";
import SearchableCheckboxGroup from "@/components/media/SearchableCheckboxGroup";
import GenreModeToggle from "@/components/media/GenreModeToggle";
import {
    ANIME_DURATION_RANGE_OPTIONS,
    ANIME_EPISODE_RANGE_OPTIONS,
    YEAR_RANGE_OPTIONS,
} from "@/lib/helpers/catalog";
import type {
    CatalogFilterOptions,
    CatalogFilters as CatalogFilterValues,
    CatalogMediaType,
} from "@/lib/helpers/catalog";
import {ANIME_LIST_STATUSES, MANGA_LIST_STATUSES} from "@/lib/helpers/mediaList";
import {buttonClasses} from "@/components/ui/button";
import {FilterIcon} from "@/components/ui/icons";

type Props = {
    type: CatalogMediaType;
    filters: CatalogFilterValues;
    options: CatalogFilterOptions;
    showUserListFilters?: boolean;
    hideStudio?: boolean;
    hidePublisher?: boolean;
    resetHref?: string;
};

const sortOptions = [
    {value: "rating-desc", label: "За рейтингом"},
    {value: "popularity-desc", label: "За популярністю"},
    {value: "title-ua-asc", label: "За українською назвою"},
    {value: "date-desc", label: "За датою виходу"},
    {value: "random", label: "Випадково"},
    {value: "id-asc", label: "За ID"},
];

function toOptions(values: string[]) {
    return values.map((value) => ({value, label: value}));
}

export default function CatalogFilters({
    type,
    filters,
    options,
    showUserListFilters = false,
    hideStudio = false,
    hidePublisher = false,
    resetHref,
}: Props) {
    const selectedSort = sortOptions.some((option) => option.value === filters.sort) ? filters.sort : "rating-desc";
    const reset = resetHref ?? (type === "anime" ? "/anime" : "/manga");
    const userListOptions = type === "anime" ? ANIME_LIST_STATUSES : MANGA_LIST_STATUSES;

    return (
        <form className="overflow-hidden rounded-am-md border border-am-border bg-am-surface shadow-am-1" method="get">
            <div className="flex items-center justify-between gap-2 border-b border-am-border bg-am-surface-2 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-am-ink">
                    <FilterIcon size={15} /> Фільтри
                </span>
                <Link className="text-xs font-semibold text-am-primary-ink hover:underline" href={reset}>
                    Скинути
                </Link>
            </div>

            {filters.query && <input defaultValue={filters.query} name="q" type="hidden" />}

            <div className="border-b border-am-border px-4">
                <div className="py-3 text-[11px] font-bold uppercase tracking-wide text-am-ink">Сортування</div>
                <div className="pb-3">
                    <select
                        className="min-h-9 w-full rounded-am-sm border border-am-border bg-am-surface px-3 text-sm outline-none transition focus:border-am-primary"
                        defaultValue={selectedSort}
                        name="sort"
                    >
                        {sortOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {showUserListFilters && (
                <FilterCheckboxGroup
                    label="Список користувача · ваш"
                    name="listStatus"
                    options={userListOptions.map((status) => ({value: status.value, label: status.label}))}
                    selected={filters.listStatuses}
                />
            )}

            <FilterCheckboxGroup label="Статус виходу" name="status" options={toOptions(options.statuses)} selected={filters.statuses} />
            <FilterCheckboxGroup label="Тип" name="kind" options={toOptions(options.kinds)} selected={filters.kinds} />
            <SearchableCheckboxGroup
                headerExtra={<GenreModeToggle defaultValue={filters.genreMode} name="genreMode" />}
                label="Жанр"
                name="genreId"
                options={options.genres.map((genre) => ({value: String(genre.id), label: genre.name}))}
                selected={filters.genreIds.map(String)}
            />
            {type === "anime" && !hideStudio && options.studios && options.studios.length > 0 && (
                <SearchableCheckboxGroup
                    label="Студія"
                    name="studioId"
                    options={options.studios.map((studio) => ({value: String(studio.id), label: studio.name}))}
                    selected={filters.studioIds.map(String)}
                />
            )}
            {type === "manga" && !hidePublisher && options.publishers && options.publishers.length > 0 && (
                <SearchableCheckboxGroup
                    label="Видавництво"
                    name="publisherId"
                    options={options.publishers.map((publisher) => ({value: String(publisher.id), label: publisher.name}))}
                    selected={filters.publisherIds.map(String)}
                />
            )}
            {type === "anime" && (
                <FilterCheckboxGroup label="Віковий рейтинг" name="rating" options={toOptions(options.ratings ?? [])} selected={filters.ratings} />
            )}
            <FilterCheckboxGroup label="Рік" name="year" options={YEAR_RANGE_OPTIONS} selected={filters.yearRanges} />
            {type === "anime" && (
                <>
                    <FilterCheckboxGroup label="Епізодів" name="episodes" options={ANIME_EPISODE_RANGE_OPTIONS} selected={filters.episodeRanges} />
                    <FilterCheckboxGroup label="Тривалість" name="duration" options={ANIME_DURATION_RANGE_OPTIONS} selected={filters.durationRanges} />
                </>
            )}

            <div className="border-t border-am-border p-4">
                <button className={buttonClasses({variant: "primary", full: true})} type="submit">
                    Застосувати
                </button>
            </div>
        </form>
    );
}
