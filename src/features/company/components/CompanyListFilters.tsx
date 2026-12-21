import Link from "next/link";
import FilterCheckboxGroup from "@/components/media/FilterCheckboxGroup";
import {buttonClasses} from "@/components/ui/button";
import {FilterIcon} from "@/components/ui/icons";
import {COMPANY_COUNT_RANGES} from "@/features/company/helpers/companyList";
import type {CompanyListParams} from "@/features/company/helpers/companyList";

type SortOption = {value: string; label: string};

type Props = {
    basePath: string;
    params: CompanyListParams;
    sortOptions: SortOption[];
};

export default function CompanyListFilters({basePath, params, sortOptions}: Props) {
    const selectedSort = sortOptions.some((option) => option.value === params.sort) ? params.sort : sortOptions[0]?.value;

    return (
        <form className="overflow-hidden rounded-am-md border border-am-border bg-am-surface shadow-am-1" method="get">
            <div className="flex items-center justify-between gap-2 border-b border-am-border bg-am-surface-2 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-am-ink">
                    <FilterIcon size={15} /> Фільтри
                </span>
                <Link className="text-xs font-semibold text-am-primary-ink hover:underline" href={basePath}>
                    Скинути
                </Link>
            </div>

            <div className="px-4 py-3">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-am-ink">Сортування</div>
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

            <FilterCheckboxGroup
                label="Кількість творів"
                name="count"
                options={COMPANY_COUNT_RANGES.map((range) => ({value: range.value, label: range.label}))}
                selected={params.countRanges}
            />

            <label className="flex cursor-pointer items-center gap-2 border-t border-am-border px-4 py-3 text-sm text-am-ink-2">
                <input
                    className="h-4 w-4 accent-am-primary"
                    defaultChecked={params.withTitles}
                    name="withTitles"
                    type="checkbox"
                    value="1"
                />
                <span>Лише з тайтлами</span>
            </label>

            <div className="border-t border-am-border p-4">
                <button className={buttonClasses({variant: "primary", full: true})} type="submit">
                    Застосувати
                </button>
            </div>
        </form>
    );
}
