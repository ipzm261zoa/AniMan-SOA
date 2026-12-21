import type {ReactNode} from "react";
import Link from "next/link";
import FilterCheckboxGroup from "@/components/media/FilterCheckboxGroup";
import SearchableCheckboxGroup from "@/components/media/SearchableCheckboxGroup";
import {buttonClasses} from "@/components/ui/button";
import {CaretDownIcon} from "@/components/ui/icons";
import {
    ANIME_DURATION_RANGE_OPTIONS,
    ANIME_EPISODE_RANGE_OPTIONS,
    YEAR_RANGE_OPTIONS,
} from "@/lib/helpers/catalog";
import type {CatalogFilterOptions, CatalogMediaType} from "@/lib/helpers/catalog";
import type {RecommendationSettings} from "@/features/recommendations/data/recommendations";
import type {RecommendationFilters as RecommendationFilterValues} from "@/features/recommendations/helpers/recommendationFilters";

type Props = {
    type: CatalogMediaType;
    filters: RecommendationFilterValues;
    options: CatalogFilterOptions;
    settings: RecommendationSettings;
};

const methodOptions = [
    {value: "hybrid", label: "Гібридний"},
    {value: "content", label: "За змістом"},
    {value: "collaborative", label: "Спільнотний"},
];

const sortOptions = [
    {value: "score-desc", label: "Найкращий загальний збіг"},
    {value: "content-desc", label: "Більше за жанрами та властивостями"},
    {value: "collaborative-desc", label: "Більше за схожими користувачами"},
    {value: "date-desc", label: "Новіші за датою релізу"},
];

const noveltyOptions = [
    {value: "prefer", label: "Радше нові"},
    {value: "neutral", label: "Нейтрально"},
    {value: "avoid", label: "Радше старіші"},
];

const popularityOptions = [
    {value: "prefer", label: "Радше популярні"},
    {value: "neutral", label: "Нейтрально"},
    {value: "avoid", label: "Радше нішеві"},
];

function toOptions(values: string[]) {
    return values.map((value) => ({value, label: value}));
}

function Section({title, children}: {title: string; children: ReactNode}) {
    return (
        <details className="group border-t border-am-border px-4 first:border-t-0">
            <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[11px] font-bold uppercase tracking-wide text-am-ink">
                {title}
                <span className="text-am-ink-3 transition group-open:rotate-180">
                    <CaretDownIcon size={12} />
                </span>
            </summary>
            <div className="grid min-w-0 gap-3 pb-3">{children}</div>
        </details>
    );
}

function SelectField({label, name, defaultValue, options}: {label: string; name: string; defaultValue: string; options: {value: string; label: string}[]}) {
    return (
        <label className="grid min-w-0 gap-1 text-sm font-medium text-am-ink-2">
            {label}
            <select
                className="min-h-9 w-full min-w-0 rounded-am-sm border border-am-border bg-am-surface px-3 text-sm font-normal text-am-ink outline-none transition focus:border-am-primary"
                defaultValue={defaultValue}
                name={name}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

export default function RecommendationFilters({type, filters, options, settings}: Props) {
    const resetHref = type === "anime" ? "/recommendations/anime" : "/recommendations/manga";
    const genreOptions = options.genres.map((genre) => ({value: String(genre.id), label: genre.name}));

    return (
        <form className="grid" method="get">
            <Section title="Метод і ваги">
                <SelectField defaultValue={settings.method} label="Метод рекомендацій" name="method" options={methodOptions} />
                <label className="grid min-w-0 gap-1 text-sm font-medium text-am-ink-2">
                    Вага за змістом
                    <input
                        className="min-h-9 w-full min-w-0 rounded-am-sm border border-am-border bg-am-surface px-3 text-sm font-normal text-am-ink outline-none transition focus:border-am-primary"
                        defaultValue={settings.contentWeight}
                        max={100}
                        min={0}
                        name="contentWeight"
                        type="number"
                    />
                </label>
                <label className="grid min-w-0 gap-1 text-sm font-medium text-am-ink-2">
                    Вага спільнотна
                    <input
                        className="min-h-9 w-full min-w-0 rounded-am-sm border border-am-border bg-am-surface px-3 text-sm font-normal text-am-ink outline-none transition focus:border-am-primary"
                        defaultValue={settings.collaborativeWeight}
                        max={100}
                        min={0}
                        name="collaborativeWeight"
                        type="number"
                    />
                </label>
                <label className="grid min-w-0 gap-1 text-sm font-medium text-am-ink-2">
                    Мінімальний % збігу
                    <input
                        className="min-h-9 w-full min-w-0 rounded-am-sm border border-am-border bg-am-surface px-3 text-sm font-normal text-am-ink outline-none transition focus:border-am-primary"
                        defaultValue={settings.minScore}
                        max={100}
                        min={0}
                        name="minScore"
                        step="1"
                        type="number"
                    />
                </label>
                <SelectField defaultValue={settings.sort} label="Сортування" name="recSort" options={sortOptions} />
            </Section>

            <SearchableCheckboxGroup label="Підсилити жанри" name="boostGenre" options={genreOptions} selected={settings.boostGenreIds.map(String)} />
            <SearchableCheckboxGroup label="Приглушити жанри" name="muteGenre" options={genreOptions} selected={settings.muteGenreIds.map(String)} />

            <Section title="Новизна">
                <SelectField defaultValue={settings.novelty} label="Перевага за роком виходу" name="novelty" options={noveltyOptions} />
            </Section>
            <Section title="Популярність">
                <SelectField defaultValue={settings.popularityPref} label="Перевага за популярністю" name="popularityPref" options={popularityOptions} />
            </Section>

            <FilterCheckboxGroup label="Статус твору" name="status" options={toOptions(options.statuses)} selected={filters.statuses} />
            <FilterCheckboxGroup label="Тип" name="kind" options={toOptions(options.kinds)} selected={filters.kinds} />
            <SearchableCheckboxGroup label="Жанр (фільтр)" name="genreId" options={genreOptions} selected={filters.genreIds.map(String)} />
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

            <div className="flex flex-wrap gap-3 border-t border-am-border p-4">
                <button className={buttonClasses({variant: "primary", full: true})} type="submit">Застосувати</button>
                <Link className={buttonClasses({variant: "outline", full: true})} href={resetHref}>Скинути</Link>
            </div>
        </form>
    );
}
