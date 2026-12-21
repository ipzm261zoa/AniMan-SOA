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
import {getCurrentUser} from "@/lib/auth";
import {getAnimeCatalogPage} from "@/lib/data/anime";
import {getStudioAnimeCatalogOptions, getStudioById} from "@/lib/data/studios";
import {parseCatalogFilters, parseCatalogPagination} from "@/lib/helpers/catalog";
import {buildMetadata, metaDescription} from "@/lib/helpers/metadata";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {IdPromise} from "@/types/interfaces";

type Props = IdPromise & {
    searchParams: Promise<CatalogSearchParams>;
};

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const studio = await getStudioById(Number(id));

    if (!studio) {
        return {title: "Студію не знайдено"};
    }

    return buildMetadata({
        title: `${studio.name} · Студія`,
        description: metaDescription(
            studio.description,
            `Аніме студії «${studio.name}» на AniMan: повний список робіт, рейтинги та новинки.`,
        ),
        path: `/studio/${id}`,
        image: `/api/og/studio/${id}`,
    });
}

export default async function StudioPage({params, searchParams}: Props) {
    const {id} = await params;
    const studioId = Number(id);

    if (!Number.isInteger(studioId) || studioId <= 0) {
        notFound();
    }

    const resolvedSearchParams = await searchParams;
    const filters = parseCatalogFilters(resolvedSearchParams);
    filters.studioIds = [studioId];

    const [view, user] = await Promise.all([getServerViewSettings(), getCurrentUser()]);
    const pagination = parseCatalogPagination(resolvedSearchParams, effectiveCatalogPerPage(view));
    const [studio, page, options] = await Promise.all([
        getStudioById(studioId),
        getAnimeCatalogPage(filters, pagination, user?.id),
        getStudioAnimeCatalogOptions(studioId),
    ]);

    if (!studio) {
        notFound();
    }

    const basePath = `/studio/${studio.id}`;

    return (
        <main className="grid gap-5">
            <Breadcrumbs items={[{label: "Студії", href: "/studio"}, {label: studio.name}]} />

            <CompanyProfileHeader
                admin={
                    can(user?.capabilities, "content.edit") && (
                        <UpdateDeleteControls
                            buttonClassName="flex cursor-pointer justify-center rounded-am-sm border border-red-200 bg-transparent px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                            className="grid max-w-sm grid-cols-2 gap-2"
                            id={studio.id}
                            linkClassName="flex justify-center rounded-am-sm border border-am-border px-3 py-1.5 text-sm font-medium text-am-ink-2 transition hover:bg-am-surface-2"
                            redirectTo="/studio"
                            type="studio"
                        />
                    )
                }
                description={studio.description}
                links={studio.links}
                logoUrl={studio.logoUrl}
                name={studio.name}
                subtitle={`${studio._count.animes} аніме`}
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
                        hideStudio
                        options={options}
                        resetHref={basePath}
                        showUserListFilters={Boolean(user)}
                        type="anime"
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
                            {page.items.map((anime) => (
                                <Card className="w-full" data={anime} key={anime.id} type="anime" />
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
