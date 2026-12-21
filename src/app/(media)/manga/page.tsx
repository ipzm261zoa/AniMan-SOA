import type {Metadata} from "next";
import Link from "next/link";
import React from "react";
import CatalogFilters from "@/components/media/CatalogFilters";
import CatalogPagination from "@/components/media/CatalogPagination";
import Card from "@/components/media/Card";
import CatalogGrid from "@/features/view-settings/components/CatalogGrid";
import CatalogShell from "@/features/view-settings/components/CatalogShell";
import CatalogToolbar from "@/features/view-settings/components/CatalogToolbar";
import {can} from "@/features/auth/helpers/permissions";
import {getServerViewSettings} from "@/features/view-settings/helpers/serverViewSettings";
import {effectiveCatalogPerPage} from "@/features/view-settings/helpers/viewSettings";
import PageHeader from "@/components/ui/PageHeader";
import {getCurrentUser} from "@/lib/auth";
import {getMangaCatalogPage, getMangaCatalogOptions} from "@/lib/data/manga";
import {parseCatalogFilters, parseCatalogPagination} from "@/lib/helpers/catalog";
import type {CatalogSearchParams} from "@/lib/helpers/catalog";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    searchParams: Promise<CatalogSearchParams>;
};

export const metadata: Metadata = buildMetadata({
    title: "Манга",
    description: "Каталог манги українською: рейтинги, жанри, видавництва та новинки на AniMan.",
    path: "/manga",
});

export default async function MangaPage({searchParams}: Props) {
    const resolvedSearchParams = await searchParams;
    const filters = parseCatalogFilters(resolvedSearchParams);
    const [view, user] = await Promise.all([getServerViewSettings(), getCurrentUser()]);
    const pagination = parseCatalogPagination(resolvedSearchParams, effectiveCatalogPerPage(view));
    const [page, options] = await Promise.all([
        getMangaCatalogPage(filters, pagination, user?.id),
        getMangaCatalogOptions(),
    ]);
    const canCreate = can(user?.capabilities, "content.create");

    return (
        <main className="grid gap-5">
            <PageHeader
                action={canCreate && (
                    <Link className="inline-flex min-h-10 items-center bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-700" href="/manga/create">
                        Додати мангу
                    </Link>
                )}
                description="Каталог манги: фільтри та сортування."
                title="Манга"
            />

            <CatalogShell
                bottomPagination={
                    <CatalogPagination
                        basePath="/manga"
                        page={page.page}
                        perPage={page.perPage}
                        searchParams={resolvedSearchParams}
                        total={page.total}
                        totalPages={page.totalPages}
                    />
                }
                filters={<CatalogFilters filters={filters} options={options} showUserListFilters={Boolean(user)} type="manga" />}
                pagination={
                    <CatalogPagination
                        basePath="/manga"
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
