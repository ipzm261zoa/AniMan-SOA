import Link from "next/link";
import {buildMetadata} from "@/lib/helpers/metadata";
import CharacterCard from "@/features/characters/components/CharacterCard";
import CatalogPagination from "@/components/media/CatalogPagination";
import PageHeader from "@/components/ui/PageHeader";
import {buttonClasses} from "@/components/ui/button";
import EntityCatalogFilters from "@/features/catalog/components/EntityCatalogFilters";
import {parseEntityCatalogParams} from "@/features/catalog/helpers/entityCatalogParams";
import {getCharacterCatalogPage} from "@/features/characters/data/characterCatalog";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {parseCatalogPagination} from "@/lib/helpers/catalog";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";

type Props = {
    searchParams: Promise<CatalogSearchParams>;
};

export const metadata = buildMetadata({
    title: "Персонажі",
    description: "Каталог персонажів аніме та манги на AniMan.",
    path: "/character",
});

export default async function CharacterPage({searchParams}: Props) {
    const resolvedSearchParams = await searchParams;
    const filters = parseEntityCatalogParams(resolvedSearchParams);
    const pagination = parseCatalogPagination(resolvedSearchParams);
    const [page, user] = await Promise.all([
        getCharacterCatalogPage(filters, pagination),
        getCurrentUser(),
    ]);
    const canCreate = can(user?.capabilities, "content.create");

    return (
        <main className="grid gap-5">
            <PageHeader
                action={canCreate && (
                    <Link className={buttonClasses({variant: "dark"})} href="/character/create">
                        Додати персонажа
                    </Link>
                )}
                description="Каталог персонажів аніме та манги."
                meta={<>Знайдено: {page.total}</>}
                title="Персонажі"
            />

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                <aside>
                    <EntityCatalogFilters
                        basePath="/character"
                        search={filters.search}
                        sort={filters.sort}
                        sortOptions={[
                            {value: "name", label: "За іменем"},
                            {value: "appearances", label: "За к-стю появ"},
                        ]}
                        typeOptions={[
                            {value: "anime", label: "В аніме"},
                            {value: "manga", label: "В манзі"},
                        ]}
                        types={filters.types}
                    />
                </aside>

                {page.items.length > 0 ? (
                    <div className="grid min-w-0 gap-4">
                        <CatalogPagination
                            basePath="/character"
                            compact
                            page={page.page}
                            perPage={page.perPage}
                            searchParams={resolvedSearchParams}
                            total={page.total}
                            totalPages={page.totalPages}
                        />

                        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                            {page.items.map((character) => (
                                <CharacterCard character={character} key={character.id} />
                            ))}
                        </div>

                        <CatalogPagination
                            basePath="/character"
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
