import type {Metadata} from "next";
import {notFound} from "next/navigation";
import UpdateDeleteControls from "@/components/UpdateDeleteControls";
import CompanyProfileHeader from "@/features/company/components/CompanyProfileHeader";
import CatalogFilters from "@/components/media/CatalogFilters";
import CatalogPagination from "@/components/media/CatalogPagination";
import Card from "@/components/media/Card";
import CatalogGrid from "@/features/view-settings/components/CatalogGrid";
import CatalogShell from "@/features/view-settings/components/CatalogShell";
import CatalogToolbar from "@/features/view-settings/components/CatalogToolbar";
import {getServerViewSettings} from "@/features/view-settings/helpers/serverViewSettings";
import {effectiveCatalogPerPage} from "@/features/view-settings/helpers/viewSettings";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {can} from "@/features/auth/helpers/permissions";
import {pluralUa} from "@/features/search/entityFacts";
import {getCurrentUser} from "@/lib/auth";
import {getMangaCatalogPage} from "@/lib/data/manga";
import {getPublisherById, getPublisherMangaCatalogOptions} from "@/lib/data/publishers";
import {parseCatalogFilters, parseCatalogPagination} from "@/lib/helpers/catalog";
import {buildMetadata, metaDescription} from "@/lib/helpers/metadata";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {IdPromise} from "@/types/interfaces";

type Props = IdPromise & {
    searchParams: Promise<CatalogSearchParams>;
};

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const publisher = await getPublisherById(Number(id));

    if (!publisher) {
        return {title: "Видавництво не знайдено"};
    }

    return buildMetadata({
        title: `${publisher.name} · Видавництво`,
        description: metaDescription(
            publisher.description,
            `Манґа видавництва «${publisher.name}» на AniMan: список творів, рейтинги та новинки.`,
        ),
        path: `/publisher/${id}`,
        image: `/api/og/publisher/${id}`,
    });
}

export default async function PublisherPage({params, searchParams}: Props) {
    const {id} = await params;
    const publisherId = Number(id);

    if (!Number.isInteger(publisherId) || publisherId <= 0) {
        notFound();
    }

    const resolvedSearchParams = await searchParams;
    const filters = parseCatalogFilters(resolvedSearchParams);
    filters.publisherIds = [publisherId];

    const [view, user] = await Promise.all([getServerViewSettings(), getCurrentUser()]);
    const pagination = parseCatalogPagination(resolvedSearchParams, effectiveCatalogPerPage(view));
    const [publisher, page, options] = await Promise.all([
        getPublisherById(publisherId),
        getMangaCatalogPage(filters, pagination, user?.id),
        getPublisherMangaCatalogOptions(publisherId),
    ]);

    if (!publisher) {
        notFound();
    }

    const basePath = `/publisher/${publisher.id}`;
    const mangaCount = publisher._count.mangas;

    return (
        <main className="grid gap-5">
            <Breadcrumbs items={[{label: "Видавництва", href: "/publisher"}, {label: publisher.name}]} />

            <CompanyProfileHeader
                admin={
                    can(user?.capabilities, "content.edit") && (
                        <UpdateDeleteControls
                            buttonClassName="flex cursor-pointer justify-center rounded-am-sm border border-red-200 bg-transparent px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                            className="grid max-w-sm grid-cols-2 gap-2"
                            id={publisher.id}
                            linkClassName="flex justify-center rounded-am-sm border border-am-border px-3 py-1.5 text-sm font-medium text-am-ink-2 transition hover:bg-am-surface-2"
                            redirectTo="/publisher"
                            type="publisher"
                        />
                    )
                }
                description={publisher.description}
                links={publisher.links}
                name={publisher.name}
                subtitle={`${mangaCount} ${pluralUa(mangaCount, "манґа", "манґи", "манґ")}`}
            />

            <CatalogShell
                bottomPagination={
                    <CatalogPagination
                        basePath={basePath}
                        page={page.page}
                        perPage={page.perPage}
                        searchParams={resolvedSearchParams}
                        total={page.total}
                        totalPages={page.totalPages}
                    />
                }
                filters={
                    <CatalogFilters
                        filters={filters}
                        hidePublisher
                        options={options}
                        resetHref={basePath}
                        showUserListFilters={Boolean(user)}
                        type="manga"
                    />
                }
                pagination={
                    <CatalogPagination
                        basePath={basePath}
                        leading={<CatalogToolbar />}
                        page={page.page}
                        perPage={page.perPage}
                        searchParams={resolvedSearchParams}
                        total={page.total}
                        totalPages={page.totalPages}
                    />
                }
            >
                {page.items.length > 0 ? (
                    <div className="grid min-w-0 gap-4">
                        <CatalogGrid>
                            {page.items.map((manga) => (
                                <Card className="w-full" data={manga} key={manga.id} type="manga" />
                            ))}
                        </CatalogGrid>
                    </div>
                ) : (
                    <div className="rounded-am-md border border-am-border bg-am-surface-2 p-6 text-center text-am-ink-3">
                        За цими фільтрами нічого не знайдено
                    </div>
                )}
            </CatalogShell>
        </main>
    );
}
