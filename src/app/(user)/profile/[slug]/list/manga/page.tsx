import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {UserMediaListFilters} from "@/components/media/UserMediaListFilters";
import {UserMediaListView} from "@/components/media/UserMediaListView";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import PageHeader from "@/components/ui/PageHeader";
import type {UserMediaListGroup, UserMediaListSummaryPart} from "@/components/media/UserMediaListTable";
import {getCurrentUser} from "@/lib/auth";
import {getUserMangaList} from "@/lib/data/mediaList";
import {MANGA_LIST_STATUSES} from "@/lib/helpers/mediaList";
import {buildMetadata} from "@/lib/helpers/metadata";
import {
    buildGroupTakeHref,
    filterUserMangaList,
    LIST_LOAD_MORE_STEP,
    parseGroupTakes,
    parseUserMediaListFilters,
    sortUserMangaList,
} from "@/lib/helpers/userMediaListFilters";
import type {UserMediaListSearchParams} from "@/lib/helpers/userMediaListFilters";
import {prisma} from "@/lib/prisma";
import {SlugPromise} from "@/types/interfaces";

type Props = SlugPromise & {
    searchParams: Promise<UserMediaListSearchParams>;
};

type MangaListItem = Awaited<ReturnType<typeof getUserMangaList>>[number];

function buildMangaSummary(items: MangaListItem[]) {
    const kindCounts = new Map<string, number>();
    let volumes = 0;
    let chapters = 0;

    for (const item of items) {
        kindCounts.set(item.manga.kind, (kindCounts.get(item.manga.kind) ?? 0) + 1);
        volumes += item.volumes;
        chapters += item.chapters;
    }

    const summary: UserMediaListSummaryPart[] = Array.from(kindCounts, ([label, value]) => ({label, value}));

    if (volumes > 0) {
        summary.push({label: "Томів", value: volumes});
    }

    if (chapters > 0) {
        summary.push({label: "Розділів", value: chapters});
    }

    return summary;
}

function buildMangaGroups(
    mangaList: MangaListItem[],
    canEdit: boolean,
    takes: number[],
    basePath: string,
    searchParams: UserMediaListSearchParams,
): UserMediaListGroup[] {
    return MANGA_LIST_STATUSES.map((status, statusIndex) => {
        const items = mangaList.filter((item) => item.status === status.value);
        const take = takes[statusIndex] ?? items.length;
        const visibleItems = items.slice(0, take);

        return {
            status: status.value,
            title: status.label.toLocaleUpperCase("uk-UA"),
            total: items.length,
            rows: visibleItems.map((item) => ({
                id: item.mangaId,
                href: `/manga/${item.mangaId}`,
                imageUrl: item.manga.imageUrl,
                title: item.manga.titleUa || item.manga.titleRomaji,
                score: item.score,
                mediaStatus: item.manga.status,
                highlightedMediaStatus: "Випускається",
                kind: item.manga.kind,
                year: item.manga.dateRelease?.getFullYear() ?? null,
                progress: [
                    `${item.volumes} / ${item.manga.volumes ?? "?"}`,
                    `${item.chapters} / ${item.manga.chapters ?? "?"}`,
                ],
                progressPercent: item.manga.chapters ? Math.round((item.chapters / item.manga.chapters) * 100) : null,
                edit: canEdit
                    ? {
                        status: item.status,
                        episodes: 0,
                        volumes: item.volumes,
                        chapters: item.chapters,
                        score: item.score,
                        note: item.note ?? null,
                        maxEpisodes: null,
                        maxVolumes: item.manga.volumes,
                        maxChapters: item.manga.chapters,
                    }
                    : undefined,
                card: {
                    genres: item.manga.genres.map((genre) => genre.genre.name),
                    publisher: item.manga.publishers?.name ?? null,
                    volumes: item.manga.volumes,
                    chapters: item.manga.chapters,
                },
            })),
            summary: buildMangaSummary(items),
            loadMoreHref: items.length > take
                ? buildGroupTakeHref(basePath, searchParams, statusIndex, take + LIST_LOAD_MORE_STEP)
                : null,
        };
    });
}

function uniqueValues(values: (string | null | undefined)[]) {
    return Array.from(new Set(values.filter((value): value is string => Boolean(value)))).sort((left, right) => left.localeCompare(right, "uk"));
}

function buildFilterOptions(items: MangaListItem[]) {
    const genres = new Map<number, string>();
    const publishers = new Map<number, string>();

    for (const item of items) {
        for (const genre of item.manga.genres) {
            genres.set(genre.genre.id, genre.genre.name);
        }
        if (item.manga.publishers) {
            publishers.set(item.manga.publishers.id, item.manga.publishers.name);
        }
    }

    return {
        listStatuses: MANGA_LIST_STATUSES.map((status) => ({value: status.value, label: status.label})),
        mediaStatuses: uniqueValues(items.map((item) => item.manga.status)),
        kinds: uniqueValues(items.map((item) => item.manga.kind)),
        genres: Array.from(genres, ([value, label]) => ({value: String(value), label}))
            .sort((left, right) => left.label.localeCompare(right.label, "uk")),
        publishers: Array.from(publishers, ([value, label]) => ({value: String(value), label}))
            .sort((left, right) => left.label.localeCompare(right.label, "uk")),
    };
}

export async function generateMetadata({params}: SlugPromise): Promise<Metadata> {
    const {slug} = await params;
    const user = await prisma.user.findUnique({
        where: {nickname: decodeURIComponent(slug)},
        select: {nickname: true},
    });

    if (!user) {
        return {title: "Профіль не знайдено"};
    }

    return buildMetadata({
        title: `Список манги · ${user.nickname}`,
        description: `Список манги користувача ${user.nickname} на AniMan.`,
        path: `/profile/${slug}/list/manga`,
    });
}

export default async function UserMangaListPage({params, searchParams}: Props) {
    const {slug} = await params;
    const user = await prisma.user.findUnique({
        where: {
            nickname: decodeURIComponent(slug),
        },
        select: {
            id: true,
            nickname: true,
        },
    });

    if (!user) {
        notFound();
    }

    const resolvedSearchParams = await searchParams;
    const filters = parseUserMediaListFilters(resolvedSearchParams);
    const takes = parseGroupTakes(resolvedSearchParams, MANGA_LIST_STATUSES.length);
    const [mangaList, viewer] = await Promise.all([getUserMangaList(user.id), getCurrentUser()]);
    const canEdit = viewer?.id === user.id;
    const filteredMangaList = sortUserMangaList(filterUserMangaList(mangaList, filters), filters.sort);
    const encodedNickname = encodeURIComponent(user.nickname);
    const listBasePath = `/profile/${encodedNickname}/list/manga`;

    return (
        <section className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: `Профіль (${user.nickname})`, href: `/profile/${encodedNickname}`},
                    {label: "Список манги"},
                ]}
            />
            <PageHeader meta={<>Знайдено: {filteredMangaList.length}</>} title={`Список манги · ${user.nickname}`} />
            <UserMediaListView
                editable={canEdit}
                emptyText="Список манги порожній або нічого не знайдено за фільтрами."
                filters={
                    <UserMediaListFilters
                        filters={filters}
                        options={buildFilterOptions(mangaList)}
                        resetHref={listBasePath}
                        type="manga"
                    />
                }
                groups={buildMangaGroups(filteredMangaList, canEdit, takes, listBasePath, resolvedSearchParams)}
                progressHeaders={["Томів", "Розділів"]}
                type="manga"
            />
        </section>
    );
}
