import Link from "next/link";
import CompanyListFilters from "@/features/company/components/CompanyListFilters";
import CompanyRow from "@/features/company/components/CompanyRow";
import PageHeader from "@/components/ui/PageHeader";
import {buttonClasses} from "@/components/ui/button";
import {pluralUa} from "@/features/search/entityFacts";
import {can} from "@/features/auth/helpers/permissions";
import {getCurrentUser} from "@/lib/auth";
import {getAllPublishers} from "@/lib/data/publishers";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {filterAndSortCompanies, parseCompanyListParams} from "@/features/company/helpers/companyList";
import type {CompanyListItem} from "@/features/company/helpers/companyList";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    searchParams: Promise<CatalogSearchParams>;
};

export const metadata = buildMetadata({
    title: "Видавництва",
    description: "Каталог видавництв манги на AniMan.",
    path: "/publisher",
});

const SORT_OPTIONS = [
    {value: "activity", label: "За активністю"},
    {value: "count", label: "За к-стю манґ"},
    {value: "name", label: "За назвою"},
];

export default async function PublishersPage({searchParams}: Props) {
    const params = parseCompanyListParams(await searchParams);
    const [publishers, user] = await Promise.all([getAllPublishers(params.q), getCurrentUser()]);

    const items: CompanyListItem[] = publishers.map((publisher) => ({
        id: publisher.id,
        name: publisher.name,
        logoUrl: null,
        count: publisher._count.mangas,
        activityCount: publisher.activityCount,
        posters: publisher.posters,
    }));
    const visible = filterAndSortCompanies(items, params);
    const hasActiveFilters = Boolean(params.q) || params.withTitles || params.countRanges.length > 0;
    const canCreate = can(user?.capabilities, "content.create");

    return (
        <main className="grid gap-5">
            <PageHeader
                action={
                    canCreate && (
                        <Link className={buttonClasses({variant: "dark"})} href="/publisher/create">
                            Додати видавництво
                        </Link>
                    )
                }
                description="Каталог видавництв, які випускають мангу в базі AniMan."
                meta={<>Знайдено: {visible.length}</>}
                title="Видавництва"
            />

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                <aside>
                    <CompanyListFilters basePath="/publisher" params={params} sortOptions={SORT_OPTIONS} />
                </aside>

                {visible.length > 0 ? (
                    <div className="grid min-w-0 gap-2.5">
                        {visible.map((publisher) => (
                            <CompanyRow
                                href={`/publisher/${publisher.id}`}
                                key={publisher.id}
                                mediaType="manga"
                                name={publisher.name}
                                posters={publisher.posters}
                                subtitle={`${publisher.count} ${pluralUa(publisher.count, "манґа", "манґи", "манґ")} · ${publisher.activityCount} у списках`}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-am-md border border-am-border bg-am-surface-2 p-6 text-center text-am-ink-3">
                        {hasActiveFilters ? "За цими фільтрами нічого не знайдено." : "Видавництв ще не додано."}
                    </div>
                )}
            </div>
        </main>
    );
}
