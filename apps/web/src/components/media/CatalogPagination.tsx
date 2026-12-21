import Link from "next/link";
import type {ReactNode} from "react";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {ChevronLeftIcon, ChevronRightIcon} from "@/components/ui/icons";

type Props = {
    basePath: string;
    searchParams: CatalogSearchParams;
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
    compact?: boolean;
    leading?: ReactNode;
};

function buildHref(basePath: string, searchParams: CatalogSearchParams, page: number) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(searchParams)) {
        if (key === "page") {
            continue;
        }

        if (Array.isArray(value)) {
            for (const entry of value) {
                if (entry) {
                    params.append(key, entry);
                }
            }
        } else if (value) {
            params.set(key, value);
        }
    }

    if (page > 1) {
        params.set("page", String(page));
    }

    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
}

function getPageItems(page: number, totalPages: number): (number | "ellipsis")[] {
    const pages = new Set<number>([1, totalPages]);

    for (let candidate = page - 1; candidate <= page + 1; candidate += 1) {
        if (candidate >= 1 && candidate <= totalPages) {
            pages.add(candidate);
        }
    }

    const ordered = [...pages].sort((left, right) => left - right);
    const items: (number | "ellipsis")[] = [];
    let previous = 0;

    for (const value of ordered) {
        if (previous && value - previous > 1) {
            items.push("ellipsis");
        }

        items.push(value);
        previous = value;
    }

    return items;
}

const stepClass = "inline-flex h-8 items-center gap-1 rounded-am-sm border border-am-border px-2.5 text-xs font-semibold transition";
const numberClass = "inline-flex h-8 min-w-8 items-center justify-center rounded-am-sm border px-2 text-xs font-semibold transition";

export default function CatalogPagination({basePath, searchParams, page, perPage, total, totalPages, compact = false, leading}: Props) {
    if (total <= 0 && !leading) {
        return null;
    }

    const from = (page - 1) * perPage + 1;
    const to = Math.min(page * perPage, total);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;
    const pageItems = getPageItems(page, totalPages);

    return (
        <nav
            aria-label="Пагінація"
            className={`flex flex-wrap items-center gap-3 rounded-am-md border border-am-border bg-am-surface ${compact ? "px-3 py-2" : "px-3.5 py-3"}`}
        >
            {leading}

            {total > 0 && (
                <span className="ml-auto text-xs text-am-ink-3 tabular-nums">
                    Показано <b className="text-am-ink">{from}–{to}</b> з <b className="text-am-ink">{total.toLocaleString("uk-UA")}</b>
                </span>
            )}

            {totalPages > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                    {hasPrevious ? (
                        <Link
                            aria-label="Попередня сторінка"
                            className={`${stepClass} bg-am-surface text-am-ink-2 hover:bg-am-surface-2`}
                            href={buildHref(basePath, searchParams, page - 1)}
                        >
                            <ChevronLeftIcon size={12} /> Назад
                        </Link>
                    ) : (
                        <span className={`${stepClass} cursor-not-allowed text-am-ink-4`} aria-disabled="true">
                            <ChevronLeftIcon size={12} /> Назад
                        </span>
                    )}

                    {pageItems.map((item, index) =>
                        item === "ellipsis" ? (
                            <span className="inline-flex h-8 items-center px-1.5 text-am-ink-4" key={`ellipsis-${index}`}>
                                …
                            </span>
                        ) : item === page ? (
                            <span aria-current="page" className={`${numberClass} border-am-primary bg-am-primary text-white`} key={item}>
                                {item}
                            </span>
                        ) : (
                            <Link
                                className={`${numberClass} border-am-border bg-am-surface text-am-ink-2 hover:bg-am-surface-2`}
                                href={buildHref(basePath, searchParams, item)}
                                key={item}
                            >
                                {item}
                            </Link>
                        ),
                    )}

                    {hasNext ? (
                        <Link
                            aria-label="Наступна сторінка"
                            className={`${stepClass} bg-am-surface text-am-ink-2 hover:bg-am-surface-2`}
                            href={buildHref(basePath, searchParams, page + 1)}
                        >
                            Далі <ChevronRightIcon size={12} />
                        </Link>
                    ) : (
                        <span className={`${stepClass} cursor-not-allowed text-am-ink-4`} aria-disabled="true">
                            Далі <ChevronRightIcon size={12} />
                        </span>
                    )}
                </div>
            )}
        </nav>
    );
}
