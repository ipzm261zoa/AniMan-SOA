import {prisma} from "@/lib/prisma";
import {getUserAnimeList, getUserMangaList} from "@/lib/data/mediaList";
import {ANIME_LIST_STATUSES, getListStatusColor, MANGA_LIST_STATUSES} from "@/lib/helpers/mediaList";
import {getLocalizedName, getMediaTitle} from "@/lib/helpers/display";

type AnimeEntry = Awaited<ReturnType<typeof getUserAnimeList>>[number];
type MangaEntry = Awaited<ReturnType<typeof getUserMangaList>>[number];

export type ProfileStatusSegment = {label: string; value: number; color: string};
export type ProfileStatTile = {label: string; value: string};
export type ProfileGenre = {name: string; count: number};
export type ProfileHeatmapCell = {date: string; count: number};
export type ProfileRecentItem = {id: number; title: string; href: string; imageUrl: string | null};
export type ProfileActivityItem = {
    id: string;
    kind: "list" | "comment";
    title: string;
    href: string;
    verb: string;
    status: string;
    extra: string | null;
    when: string;
};
export type ProfileReview = {
    id: number;
    title: string;
    href: string;
    imageUrl: string | null;
    score: number | null;
    snippet: string;
    when: string;
};
export type ProfileFavoriteCard = {
    key: string;
    type: "anime" | "manga" | "people" | "character";
    id: number;
    title: string;
    href: string;
    imageUrl: string | null;
};

const COMPLETED_ANIME_STATUS = "Переглянуто";
const COMPLETED_MANGA_STATUS = "Прочитано";
const PLANNED_STATUS = "Планую";
const ACTIVE_ANIME_STATUSES = new Set(["Дивлюся", "Передивляюся"]);
const numberFormatter = new Intl.NumberFormat("uk-UA");
const dateFormatter = new Intl.DateTimeFormat("uk-UA", {day: "2-digit", month: "long"});

type MediaRef = {id: number; titleUa: string | null; titleRomaji: string | null} | null;
type NamedRef = {id: number; nameUa: string | null; nameEn: string; nameJp: string | null} | null;
type ProfileCommentRow = {
    id: number;
    createdAt: Date;
    anime: MediaRef;
    manga: MediaRef;
    character: NamedRef;
    people: NamedRef;
    review: {anime: MediaRef; manga: MediaRef} | null;
};

function buildSegments(
    items: {status: string}[],
    statuses: readonly {value: string; label: string}[],
): ProfileStatusSegment[] {
    return statuses
        .map((status) => ({
            label: status.label,
            value: items.filter((item) => item.status === status.value).length,
            color: getListStatusColor(status.value),
        }))
        .filter((segment) => segment.value > 0);
}

function sumProgress(values: (number | null)[]) {
    return values.reduce((total: number, value) => total + (value ?? 0), 0);
}

function averageScore(scores: (number | null)[]) {
    const present = scores.filter((score): score is number => typeof score === "number");

    if (present.length === 0) {
        return null;
    }

    return present.reduce((total, score) => total + score, 0) / present.length;
}

function buildTopGenres(animeList: AnimeEntry[], mangaList: MangaEntry[]): ProfileGenre[] {
    const counts = new Map<string, number>();

    for (const entry of animeList) {
        for (const genre of entry.anime.genres) {
            counts.set(genre.genre.name, (counts.get(genre.genre.name) ?? 0) + 1);
        }
    }

    for (const entry of mangaList) {
        for (const genre of entry.manga.genres) {
            counts.set(genre.genre.name, (counts.get(genre.genre.name) ?? 0) + 1);
        }
    }

    return [...counts.entries()]
        .map(([name, count]) => ({name, count}))
        .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "uk"))
        .slice(0, 6);
}

function buildRecent(animeList: AnimeEntry[], mangaList: MangaEntry[]) {
    const recentAnime: ProfileRecentItem[] = animeList
        .filter((entry) => ACTIVE_ANIME_STATUSES.has(entry.status))
        .slice(0, 6)
        .map((entry) => ({
            id: entry.animeId,
            title: entry.anime.titleUa || entry.anime.titleRomaji,
            href: `/anime/${entry.animeId}`,
            imageUrl: entry.anime.imageUrl,
        }));

    const recentManga: ProfileRecentItem[] = mangaList
        .filter((entry) => entry.status === "Читаю")
        .slice(0, 6)
        .map((entry) => ({
            id: entry.mangaId,
            title: entry.manga.titleUa || entry.manga.titleRomaji,
            href: `/manga/${entry.mangaId}`,
            imageUrl: entry.manga.imageUrl,
        }));

    return {recentAnime, recentManga};
}

function buildHeatmap(animeList: AnimeEntry[], mangaList: MangaEntry[]) {
    const days = 30;
    const dayMs = 86_400_000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today.getTime() - (days - 1) * dayMs);
    const counts = new Map<string, number>();

    for (const entry of [...animeList, ...mangaList]) {
        const day = new Date(entry.updatedAt);
        day.setHours(0, 0, 0, 0);

        if (day.getTime() >= start.getTime()) {
            const key = day.toISOString().slice(0, 10);
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }

    const cells: ProfileHeatmapCell[] = [];

    for (let index = 0; index < days; index += 1) {
        const key = new Date(start.getTime() + index * dayMs).toISOString().slice(0, 10);
        cells.push({date: key, count: counts.get(key) ?? 0});
    }

    return {cells, max: Math.max(1, ...cells.map((cell) => cell.count))};
}

function activityVerb(status: string, score: number | null) {
    if (score != null) {
        return "оцінив(ла)";
    }

    if (status === COMPLETED_ANIME_STATUS || status === COMPLETED_MANGA_STATUS) {
        return "завершив(ла)";
    }

    if (status === PLANNED_STATUS) {
        return "додав(ла) в план";
    }

    return "оновив(ла)";
}

function resolveCommentTarget(comment: ProfileCommentRow): {title: string; href: string} | null {
    if (comment.anime) {
        return {title: getMediaTitle(comment.anime, "Аніме"), href: `/anime/${comment.anime.id}`};
    }
    if (comment.manga) {
        return {title: getMediaTitle(comment.manga, "Манґа"), href: `/manga/${comment.manga.id}`};
    }
    if (comment.character) {
        return {title: getLocalizedName(comment.character, "Персонаж"), href: `/character/${comment.character.id}`};
    }
    if (comment.people) {
        return {title: getLocalizedName(comment.people, "Людина"), href: `/people/${comment.people.id}`};
    }
    if (comment.review?.anime) {
        return {title: getMediaTitle(comment.review.anime, "Аніме"), href: `/anime/${comment.review.anime.id}`};
    }
    if (comment.review?.manga) {
        return {title: getMediaTitle(comment.review.manga, "Манґа"), href: `/manga/${comment.review.manga.id}`};
    }

    return null;
}

function buildListActivity(animeList: AnimeEntry[], mangaList: MangaEntry[]) {
    const animeItems = animeList.map((entry) => ({
        id: `anime-${entry.animeId}`,
        kind: "list" as const,
        title: entry.anime.titleUa || entry.anime.titleRomaji,
        href: `/anime/${entry.animeId}`,
        status: entry.status,
        verb: activityVerb(entry.status, entry.score),
        extra: entry.score != null ? `${entry.score}/10` : entry.episodes ? `${entry.episodes} еп.` : null,
        when: dateFormatter.format(entry.updatedAt),
        sortKey: entry.updatedAt.getTime(),
    }));

    const mangaItems = mangaList.map((entry) => ({
        id: `manga-${entry.mangaId}`,
        kind: "list" as const,
        title: entry.manga.titleUa || entry.manga.titleRomaji,
        href: `/manga/${entry.mangaId}`,
        status: entry.status,
        verb: activityVerb(entry.status, entry.score),
        extra: entry.score != null ? `${entry.score}/10` : entry.chapters ? `${entry.chapters} розд.` : null,
        when: dateFormatter.format(entry.updatedAt),
        sortKey: entry.updatedAt.getTime(),
    }));

    return [...animeItems, ...mangaItems];
}

function buildCommentActivity(comments: ProfileCommentRow[]) {
    return comments
        .map((comment) => {
            const target = resolveCommentTarget(comment);

            if (!target) {
                return null;
            }

            return {
                id: `comment-${comment.id}`,
                kind: "comment" as const,
                title: target.title,
                href: target.href,
                status: "",
                verb: "прокоментував(ла)",
                extra: null,
                when: dateFormatter.format(comment.createdAt),
                sortKey: comment.createdAt.getTime(),
            };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function getProfileOverview(userId: string) {
    const [animeList, mangaList, reviewCount, favoriteCount, comments] = await Promise.all([
        getUserAnimeList(userId),
        getUserMangaList(userId),
        prisma.review.count({where: {userId}}),
        prisma.favorite.count({where: {userId}}),
        prisma.comment.findMany({
            where: {userId},
            orderBy: {createdAt: "desc"},
            take: 10,
            select: {
                id: true,
                createdAt: true,
                anime: {select: {id: true, titleUa: true, titleRomaji: true}},
                manga: {select: {id: true, titleUa: true, titleRomaji: true}},
                character: {select: {id: true, nameUa: true, nameEn: true, nameJp: true}},
                people: {select: {id: true, nameUa: true, nameEn: true, nameJp: true}},
                review: {
                    select: {
                        anime: {select: {id: true, titleUa: true, titleRomaji: true}},
                        manga: {select: {id: true, titleUa: true, titleRomaji: true}},
                    },
                },
            },
        }),
    ]);

    const avgScore = averageScore([
        ...animeList.map((entry) => entry.score),
        ...mangaList.map((entry) => entry.score),
    ]);
    const episodesWatched = sumProgress(animeList.map((entry) => entry.episodes));
    const chaptersRead = sumProgress(mangaList.map((entry) => entry.chapters));

    const statTiles: ProfileStatTile[] = [
        {label: "Аніме у списку", value: numberFormatter.format(animeList.length)},
        {label: "Епізодів", value: numberFormatter.format(episodesWatched)},
        {label: "Манґи у списку", value: numberFormatter.format(mangaList.length)},
        {label: "Розділів", value: numberFormatter.format(chaptersRead)},
        {label: "Середня оцінка", value: avgScore != null ? avgScore.toFixed(2) : "—"},
        {label: "Відгуків", value: numberFormatter.format(reviewCount)},
    ];

    const heatmap = buildHeatmap(animeList, mangaList);
    const {recentAnime, recentManga} = buildRecent(animeList, mangaList);

    const activity: ProfileActivityItem[] = [
        ...buildListActivity(animeList, mangaList),
        ...buildCommentActivity(comments),
    ]
        .sort((left, right) => right.sortKey - left.sortKey)
        .slice(0, 10)
        .map(({sortKey, ...item}) => {
            void sortKey;
            return item;
        });

    return {
        animeTotal: animeList.length,
        mangaTotal: mangaList.length,
        completedAnime: animeList.filter((entry) => entry.status === COMPLETED_ANIME_STATUS).length,
        completedManga: mangaList.filter((entry) => entry.status === COMPLETED_MANGA_STATUS).length,
        episodesWatched,
        chaptersRead,
        favoriteCount,
        reviewCount,
        animeSegments: buildSegments(animeList, ANIME_LIST_STATUSES),
        mangaSegments: buildSegments(mangaList, MANGA_LIST_STATUSES),
        statTiles,
        topGenres: buildTopGenres(animeList, mangaList),
        heatmap,
        recentAnime,
        recentManga,
        activity,
    };
}

export async function getProfileReviews(userId: string): Promise<ProfileReview[]> {
    const reviews = await prisma.review.findMany({
        where: {userId},
        orderBy: {createdAt: "desc"},
        take: 20,
        select: {
            id: true,
            title: true,
            content: true,
            score: true,
            createdAt: true,
            anime: {select: {id: true, titleUa: true, titleRomaji: true, imageUrl: true}},
            manga: {select: {id: true, titleUa: true, titleRomaji: true, imageUrl: true}},
        },
    });

    return reviews.map((review) => {
        const media = review.anime
            ? {title: getMediaTitle(review.anime, "Аніме"), href: `/anime/${review.anime.id}`, imageUrl: review.anime.imageUrl}
            : review.manga
                ? {title: getMediaTitle(review.manga, "Манґа"), href: `/manga/${review.manga.id}`, imageUrl: review.manga.imageUrl}
                : {title: "Без назви", href: "#", imageUrl: null};
        const content = review.content.trim();
        const snippet = content.length > 180 ? `${content.slice(0, 180)}…` : content;

        return {
            id: review.id,
            title: media.title,
            href: media.href,
            imageUrl: media.imageUrl,
            score: review.score,
            snippet: review.title ? `${review.title} — ${snippet}` : snippet,
            when: dateFormatter.format(review.createdAt),
        };
    });
}

export async function getProfileFavorites(userId: string): Promise<ProfileFavoriteCard[]> {
    const favorites = await prisma.favorite.findMany({
        where: {userId},
        orderBy: {createdAt: "desc"},
        take: 8,
        select: {targetType: true, targetId: true},
    });

    const idsOf = (type: string) =>
        favorites.filter((favorite) => favorite.targetType === type).map((favorite) => favorite.targetId);

    const [animes, mangas, peoples, characters] = await Promise.all([
        prisma.anime.findMany({where: {id: {in: idsOf("ANIME")}}, select: {id: true, titleUa: true, titleRomaji: true, imageUrl: true}}),
        prisma.manga.findMany({where: {id: {in: idsOf("MANGA")}}, select: {id: true, titleUa: true, titleRomaji: true, imageUrl: true}}),
        prisma.people.findMany({where: {id: {in: idsOf("PEOPLE")}}, select: {id: true, nameUa: true, nameEn: true, nameJp: true, imageUrl: true}}),
        prisma.characters.findMany({where: {id: {in: idsOf("CHARACTER")}}, select: {id: true, nameUa: true, nameEn: true, nameJp: true, imageUrl: true}}),
    ]);

    const animeMap = new Map(animes.map((item) => [item.id, item]));
    const mangaMap = new Map(mangas.map((item) => [item.id, item]));
    const peopleMap = new Map(peoples.map((item) => [item.id, item]));
    const characterMap = new Map(characters.map((item) => [item.id, item]));

    const cards: ProfileFavoriteCard[] = [];

    for (const favorite of favorites) {
        if (favorite.targetType === "ANIME") {
            const item = animeMap.get(favorite.targetId);
            if (item) {
                cards.push({key: `anime-${item.id}`, type: "anime", id: item.id, title: getMediaTitle(item, "Аніме"), href: `/anime/${item.id}`, imageUrl: item.imageUrl});
            }
        } else if (favorite.targetType === "MANGA") {
            const item = mangaMap.get(favorite.targetId);
            if (item) {
                cards.push({key: `manga-${item.id}`, type: "manga", id: item.id, title: getMediaTitle(item, "Манґа"), href: `/manga/${item.id}`, imageUrl: item.imageUrl});
            }
        } else if (favorite.targetType === "PEOPLE") {
            const item = peopleMap.get(favorite.targetId);
            if (item) {
                cards.push({key: `people-${item.id}`, type: "people", id: item.id, title: getLocalizedName(item, "Людина"), href: `/people/${item.id}`, imageUrl: item.imageUrl});
            }
        } else if (favorite.targetType === "CHARACTER") {
            const item = characterMap.get(favorite.targetId);
            if (item) {
                cards.push({key: `character-${item.id}`, type: "character", id: item.id, title: getLocalizedName(item, "Персонаж"), href: `/character/${item.id}`, imageUrl: item.imageUrl});
            }
        }
    }

    return cards;
}

export type ProfileOverview = Awaited<ReturnType<typeof getProfileOverview>>;
