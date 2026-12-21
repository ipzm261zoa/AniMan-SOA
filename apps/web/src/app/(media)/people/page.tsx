import type {Metadata} from "next";
import Link from "next/link";
import PeopleCard from "@/features/people/components/PeopleCard";
import CatalogPagination from "@/components/media/CatalogPagination";
import PageHeader from "@/components/ui/PageHeader";
import {buttonClasses} from "@/components/ui/button";
import EntityCatalogFilters from "@/features/catalog/components/EntityCatalogFilters";
import {parseEntityCatalogParams} from "@/features/catalog/helpers/entityCatalogParams";
import {getPeopleCatalogPage} from "@/features/people/data/peopleCatalog";
import {ROLE_TYPE_ORDER, roleTypeLabel} from "@/features/people/data/roleMapping";
import {can} from "@/features/auth/helpers/permissions";
import {getCurrentUser} from "@/lib/auth";
import {parseCatalogPagination} from "@/lib/helpers/catalog";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    searchParams: Promise<CatalogSearchParams>;
};

export const metadata: Metadata = buildMetadata({
    title: "Люди",
    description: "Каталог людей індустрії аніме та манги: режисери, актори озвучення, автори — на AniMan.",
    path: "/people",
});

// Сейю (через CharacterVoice) + усі категорії roleType з єдиного джерела лейблів.
const PEOPLE_TYPE_OPTIONS = [
    {value: "voice", label: "Сейю"},
    ...ROLE_TYPE_ORDER.map((roleType) => ({value: roleType, label: roleTypeLabel(roleType)})),
];

export default async function PeoplePage({searchParams}: Props) {
    const resolvedSearchParams = await searchParams;
    const filters = parseEntityCatalogParams(resolvedSearchParams);
    const pagination = parseCatalogPagination(resolvedSearchParams);
    const [page, user] = await Promise.all([
        getPeopleCatalogPage(filters, pagination),
        getCurrentUser(),
    ]);
    const canCreate = can(user?.capabilities, "content.create");

    return (
        <main className="grid gap-5">
            <PageHeader
                action={canCreate && (
                    <Link className={buttonClasses({variant: "dark"})} href="/people/create">
                        Додати людину
                    </Link>
                )}
                description="Каталог акторів озвучування, авторів та інших людей."
                meta={<>Знайдено: {page.total}</>}
                title="Люди"
            />

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                <aside>
                    <EntityCatalogFilters
                        basePath="/people"
                        search={filters.search}
                        sort={filters.sort}
                        sortOptions={[
                            {value: "name", label: "За іменем"},
                            {value: "works", label: "За к-стю робіт"},
                        ]}
                        typeOptions={PEOPLE_TYPE_OPTIONS}
                        types={filters.types}
                    />
                </aside>

                {page.items.length > 0 ? (
                    <div className="grid min-w-0 gap-4">
                        <CatalogPagination
                            basePath="/people"
                            compact
                            page={page.page}
                            perPage={page.perPage}
                            searchParams={resolvedSearchParams}
                            total={page.total}
                            totalPages={page.totalPages}
                        />

                        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                            {page.items.map((person) => (
                                <PeopleCard key={person.id} person={person} />
                            ))}
                        </div>

                        <CatalogPagination
                            basePath="/people"
                            page={page.page}
                            perPage={page.perPage}
                            searchParams={resolvedSearchParams}
                            total={page.total}
                            totalPages={page.totalPages}
                        />
                    </div>
                ) : (
                    <div className="rounded-am-md border border-am-border bg-am-surface-2 p-6 text-center text-am-ink-3">
                        За цими фільтрами нічого не знайдено
                    </div>
                )}
            </div>
        </main>
    );
}
