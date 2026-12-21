import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {UserMediaListFilters} from "@/components/media/UserMediaListFilters";
import {UserMediaListView} from "@/components/media/UserMediaListView";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import PageHeader from "@/components/ui/PageHeader";
import type {UserMediaListGroup, UserMediaListSummaryPart} from "@/components/media/UserMediaListTable";
import {getCurrentUser} from "@/lib/auth";
import {getUserAnimeList} from "@/lib/data/mediaList";
import {ANIME_LIST_STATUSES} from "@/lib/helpers/mediaList";
import {buildMetadata} from "@/lib/helpers/metadata";
import {
    buildGroupTakeHref,
    filterUserAnimeList,
    LIST_LOAD_MORE_STEP,
    parseGroupTakes,
    parseUserMediaListFilters,
    sortUserAnimeList,
} from "@/lib/helpers/userMediaListFilters";
import type {UserMediaListSearchParams} from "@/lib/helpers/userMediaListFilters";
import {prisma} from "@/lib/prisma";
import {SlugPromise} from "@/types/interfaces";

type Props = SlugPromise & {
    searchParams: Promise<UserMediaListSearchParams>;
};

type AnimeListItem = Awaited<ReturnType<typeof getUserAnimeList>>[number];

function formatDays(days: number) {
    return Number.isInteger(days) ? String(days) : days.toFixed(2);
}

function buildAnimeSummary(items: AnimeListItem[]) {
    const kindCounts = new Map<string, number>();
    let episodes = 0;
    let minutes = 0;

    for (const item of items) {
        kindCounts.set(item.anime.kind, (kindCounts.get(item.anime.kind) ?? 0) + 1);
        episodes += item.episodes;
        minutes += item.anime.duration ? item.episodes * item.anime.duration : 0;
    }

    const summary: UserMediaListSummaryPart[] = Array.from(kindCounts, ([label, value]) => ({label, value}));

    if (episodes > 0) {
        summary.push({label: "Епізодів", value: episodes});
    }

    if (minutes > 0) {
        summary.push({label: "Днів", value: formatDays(minutes / 60 / 24)});
    }

    return summary;
}

function buildAnimeGroups(
    animeList: AnimeListItem[],
    canEdit: boolean,
    takes: number[],
    basePath: string,
    searchParams: UserMediaListSearchParams,
): UserMediaListGroup[] {
    return ANIME_LIST_STATUSES.map((status, statusIndex) => {
        const items = animeList.filter((item) => item.status === status.value);
        const take = takes[statusIndex] ?? items.length;
        const visibleItems = items.slice(0, take);

        return {
            status: status.value,
            title: status.label.toLocaleUpperCase("uk-UA"),
            total: items.length,
            rows: visibleItems.map((item) => ({
                id: item.animeId,
                href: `/anime/${item.animeId}`,
                imageUrl: item.anime.imageUrl,
                title: item.anime.titleUa || item.anime.titleRomaji,
                score: item.score,
                mediaStatus: item.anime.status,
                highlightedMediaStatus: "Виходить",
                kind: item.anime.kind,
                year: item.anime.dateRelease?.getFullYear() ?? null,
                progress: [`${item.episodes} / ${item.anime.episodes ?? "?"}`],
                progressPercent: item.anime.episodes ? Math.round((item.episodes / item.anime.episodes) * 100) : null,
                edit: canEdit
                    ? {
                        status: item.status,
                        episodes: item.episodes,
                        volumes: 0,
                        chapters: 0,
                        score: item.score,
                        note: item.note ?? null,
                        maxEpisodes: item.anime.episodes,
                        maxVolumes: null,
                        maxChapters: null,
                    }
                    : undefined,
                card: {
                    genres: item.anime.genres.map((genre) => genre.genre.name),
                    studio: item.anime.studios?.name ?? null,
                    episodes: item.anime.episodes,
                    rating: item.anime.rating,
                },
            })),
            summary: buildAnimeSummary(items),
            loadMoreHref: items.length > take
                ? buildGroupTakeHref(basePath, searchParams, statusIndex, take + LIST_LOAD_MORE_STEP)
                : null,
        };
    });
}

function uniqueValues(values: (string | null | undefined)[]) {
    return Array.from(new Set(values.filter((value): value is string => Boolean(value)))).sort((left, right) => left.localeCompare(right, "uk"));
}

function buildFilterOptions(items: AnimeListItem[]) {
    const genres = new Map<number, string>();
    const studios = new Map<number, string>();

    for (const item of items) {
        for (const genre of item.anime.genres) {
            genres.set(genre.genre.id, genre.genre.name);
        }
        if (item.anime.studios) {
            studios.set(item.anime.studios.id, item.anime.studios.name);
        }
    }

    return {
        listStatuses: ANIME_LIST_STATUSES.map((status) => ({value: status.value, label: status.label})),
        mediaStatuses: uniqueValues(items.map((item) => item.anime.status)),
        kinds: uniqueValues(items.map((item) => item.anime.kind)),
        ratings: uniqueValues(items.map((item) => item.anime.rating)),
        genres: Array.from(genres, ([value, label]) => ({value: String(value), label}))
            .sort((left, right) => left.label.localeCompare(right.label, "uk")),
        studios: Array.from(studios, ([value, label]) => ({value: String(value), label}))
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
        title: `Список аніме · ${user.nickname}`,
        description: `Список аніме користувача ${user.nickname} на AniMan.`,
        path: `/profile/${slug}/list/anime`,
    });
}

export default async function UserAnimeListPage({params, searchParams}: Props) {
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
    const takes = parseGroupTakes(resolvedSearchParams, ANIME_LIST_STATUSES.length);
    const [animeList, viewer] = await Promise.all([getUserAnimeList(user.id), getCurrentUser()]);
    const canEdit = viewer?.id === user.id;
    const filteredAnimeList = sortUserAnimeList(filterUserAnimeList(animeList, filters), filters.sort);
    const encodedNickname = encodeURIComponent(user.nickname);
    const listBasePath = `/profile/${encodedNickname}/list/anime`;

    return (
        <section className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: `Профіль (${user.nickname})`, href: `/profile/${encodedNickname}`},
                    {label: "Список аніме"},
                ]}
            />
            <PageHeader meta={<>Знайдено: {filteredAnimeList.length}</>} title={`Список аніме · ${user.nickname}`} />
            <UserMediaListView
                editable={canEdit}
                emptyText="Список аніме порожній або нічого не знайдено за фільтрами."
                filters={
                    <UserMediaListFilters
                        filters={filters}
                        options={buildFilterOptions(animeList)}
                        resetHref={listBasePath}
                        type="anime"
                    />
                }
                groups={buildAnimeGroups(filteredAnimeList, canEdit, takes, listBasePath, resolvedSearchParams)}
                progressHeaders={["Епізодів"]}
                type="anime"
            />
        </section>
    );
}
