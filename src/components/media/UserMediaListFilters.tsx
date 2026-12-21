import Link from "next/link";
import FilterCheckboxGroup from "@/components/media/FilterCheckboxGroup";
import SearchableCheckboxGroup from "@/components/media/SearchableCheckboxGroup";
import {
    ANIME_DURATION_RANGE_OPTIONS,
    ANIME_EPISODE_RANGE_OPTIONS,
    YEAR_RANGE_OPTIONS,
} from "@/lib/helpers/userMediaListFilters";
import type {
    UserMediaListFilterOption,
    UserMediaListFilters,
} from "@/lib/helpers/userMediaListFilters";
import {buttonClasses} from "@/components/ui/button";
import {FilterIcon} from "@/components/ui/icons";

type Props = {
    type: "anime" | "manga";
    resetHref: string;
    filters: UserMediaListFilters;
    options: {
        listStatuses: UserMediaListFilterOption[];
        mediaStatuses: string[];
        kinds: string[];
        ratings?: string[];
        genres: UserMediaListFilterOption[];
        studios?: UserMediaListFilterOption[];
        publishers?: UserMediaListFilterOption[];
    };
};

const sortOptions = [
    {value: "updated-desc", label: "Нещодавно оновлені"},
    {value: "title-asc", label: "Назва A-Z"},
    {value: "score-desc", label: "Вища оцінка"},
    {value: "year-desc", label: "Новіші за роком"},
    {value: "progress-desc", label: "Більший прогрес"},
];

function toOptions(values: string[]) {
    return values.map((value) => ({value, label: value}));
}

export function UserMediaListFilters({type, resetHref, filters, options}: Props) {
    return (
        <form className="overflow-hidden rounded-am-md border border-am-border bg-am-surface shadow-am-1" method="get">
            <div className="flex items-center justify-between gap-2 border-b border-am-border bg-am-surface-2 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-am-ink">
                    <FilterIcon size={15} /> Фільтри
                </span>
                <Link className="text-xs font-semibold text-am-primary-ink hover:underline" href={resetHref}>
                    Скинути
                </Link>
            </div>

            <div className="border-b border-am-border px-4">
                <div className="py-3 text-[11px] font-bold uppercase tracking-wide text-am-ink">Сортування</div>
                <div className="pb-3">
                    <select
                        className="min-h-9 w-full rounded-am-sm border border-am-border bg-am-surface px-3 text-sm outline-none transition focus:border-am-primary"
                        defaultValue={filters.sort || "updated-desc"}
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

            <FilterCheckboxGroup label="Статус у списку" name="listStatus" options={options.listStatuses} selected={filters.listStatuses} />
            <FilterCheckboxGroup label="Статус твору" name="mediaStatus" options={toOptions(options.mediaStatuses)} selected={filters.mediaStatuses} />
            <FilterCheckboxGroup label="Тип" name="kind" options={toOptions(options.kinds)} selected={filters.kinds} />
            <FilterCheckboxGroup label="Жанр" name="genreId" options={options.genres} selected={filters.genreIds.map(String)} />
            {type === "anime" && (
                <>
                    {options.studios && options.studios.length > 0 && (
                        <SearchableCheckboxGroup label="Студія" name="studioId" options={options.studios} selected={filters.studioIds.map(String)} />
                    )}
                    <FilterCheckboxGroup label="Віковий рейтинг" name="rating" options={toOptions(options.ratings ?? [])} selected={filters.ratings} />
                    <FilterCheckboxGroup label="Рік" name="year" options={YEAR_RANGE_OPTIONS} selected={filters.yearRanges} />
                    <FilterCheckboxGroup label="Епізодів" name="episodes" options={ANIME_EPISODE_RANGE_OPTIONS} selected={filters.episodeRanges} />
                    <FilterCheckboxGroup label="Тривалість" name="duration" options={ANIME_DURATION_RANGE_OPTIONS} selected={filters.durationRanges} />
                </>
            )}
            {type === "manga" && (
                <>
                    {options.publishers && options.publishers.length > 0 && (
                        <SearchableCheckboxGroup label="Видавництво" name="publisherId" options={options.publishers} selected={filters.publisherIds.map(String)} />
                    )}
                    <FilterCheckboxGroup label="Рік" name="year" options={YEAR_RANGE_OPTIONS} selected={filters.yearRanges} />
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
