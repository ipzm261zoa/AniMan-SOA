import Link from "next/link";
import SearchableCheckboxGroup from "@/components/media/SearchableCheckboxGroup";
import {buttonClasses} from "@/components/ui/button";
import {FilterIcon} from "@/components/ui/icons";

type Option = {value: string; label: string};

type Props = {
    basePath: string;
    search: string;
    sort: string;
    types: string[];
    sortOptions: Option[];
    typeOptions: Option[];
    typeLabel?: string;
};

// Фільтри каталогів сутностей (персонажі / люди) — той самий дизайн, що й аніме/манга:
// форма GET + шапка «Фільтри»/«Скинути» + сортування (завжди показане) + тип (мультивибір) + «Застосувати».
// Пошук (q) вводиться через хедер-модалку; тут лише зберігаємо активний запит прихованим полем.
export default function EntityCatalogFilters({
    basePath,
    search,
    sort,
    types,
    sortOptions,
    typeOptions,
    typeLabel = "Тип",
}: Props) {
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

            {search && <input defaultValue={search} name="q" type="hidden" />}

            <div className="border-b border-am-border px-4">
                <div className="py-3 text-[11px] font-bold uppercase tracking-wide text-am-ink">Сортування</div>
                <div className="pb-3">
                    <select
                        className="min-h-9 w-full rounded-am-sm border border-am-border bg-am-surface px-3 text-sm outline-none transition focus:border-am-primary"
                        defaultValue={sort}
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

            <SearchableCheckboxGroup label={typeLabel} name="type" options={typeOptions} selected={types} />

            <div className="border-t border-am-border p-4">
                <button className={buttonClasses({variant: "primary", full: true})} type="submit">
                    Застосувати
                </button>
            </div>
        </form>
    );
}
