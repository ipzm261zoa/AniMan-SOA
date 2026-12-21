import Link from "next/link";
import CompanyListFilters from "@/features/company/components/CompanyListFilters";
import CompanyRow from "@/features/company/components/CompanyRow";
import PageHeader from "@/components/ui/PageHeader";
import {buttonClasses} from "@/components/ui/button";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {getAllStudios} from "@/lib/data/studios";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {filterAndSortCompanies, parseCompanyListParams} from "@/features/company/helpers/companyList";
import type {CompanyListItem} from "@/features/company/helpers/companyList";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    searchParams: Promise<CatalogSearchParams>;
};

export const metadata = buildMetadata({
    title: "Студії",
    description: "Каталог аніме-студій на AniMan.",
    path: "/studio",
});

const SORT_OPTIONS = [
    {value: "activity", label: "За активністю"},
    {value: "count", label: "За к-стю аніме"},
    {value: "name", label: "За назвою"},
];

export default async function StudiosPage({searchParams}: Props) {
    const params = parseCompanyListParams(await searchParams);
    const [studios, user] = await Promise.all([getAllStudios(params.q), getCurrentUser()]);

    const items: CompanyListItem[] = studios.map((studio) => ({
        id: studio.id,
        name: studio.name,
        logoUrl: studio.logoUrl,
        count: studio._count.animes,
        activityCount: studio.activityCount,
        posters: studio.posters,
    }));
    const visible = filterAndSortCompanies(items, params);
    const canCreate = can(user?.capabilities, "content.create");
    const hasActiveFilters = Boolean(params.q) || params.withTitles || params.countRanges.length > 0;

    return (
        <main className="grid gap-5">
            <PageHeader
                action={
                    canCreate && (
                        <Link className={buttonClasses({variant: "dark"})} href="/studio/create">
                            Додати студію
                        </Link>
                    )
                }
                description="Каталог студій, які працювали над аніме в базі AniMan."
                meta={<>Знайдено: {visible.length}</>}
                title="Студії"
            />

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                <aside>
                    <CompanyListFilters basePath="/studio" params={params} sortOptions={SORT_OPTIONS} />
                </aside>

                {visible.length > 0 ? (
                    <div className="grid min-w-0 gap-2.5">
                        {visible.map((studio) => (
                            <CompanyRow
                                href={`/studio/${studio.id}`}
                                key={studio.id}
                                logoUrl={studio.logoUrl}
                                mediaType="anime"
                                name={studio.name}
                                posters={studio.posters}
                                subtitle={`${studio.count} аніме · ${studio.activityCount} у списках`}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-am-md border border-am-border bg-am-surface-2 p-6 text-center text-am-ink-3">
                        {hasActiveFilters ? "За цими фільтрами нічого не знайдено." : "Студій ще не додано."}
                    </div>
                )}
            </div>
        </main>
    );
}
