import type {Metadata} from "next";
import Image from "next/image";
import Link from "next/link";
import {notFound} from "next/navigation";
import {getProfileFavorites, getProfileOverview, getProfileReviews, type ProfileRecentItem, type ProfileStatusSegment} from "@/lib/data/profile";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {SlugPromise} from "@/types/interfaces";
import {SquareAvatar} from "@/components/ui/Avatar";
import {Badge} from "@/components/ui/Badge";
import {Card, SectionHeader} from "@/components/ui/Card";
import {StatusBar} from "@/components/ui/StatusBar";
import {BookmarkIcon, MoreIcon, PlayIcon} from "@/components/ui/icons";
import {getImageSrc} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import ProfileTabs from "./ProfileTabs";

const HEATMAP_COLORS = ["var(--am-surface-3)", "#dbdfef", "#bfc6ef", "#8c93e0", "var(--am-primary)"];

function getYearsOnSite(createdAt: Date) {
    return Math.max(new Date().getFullYear() - createdAt.getFullYear(), 0);
}

function RecentRow({label, items}: {label: string; items: ProfileRecentItem[]}) {
    return (
        <div className="border-t border-dashed border-am-border pt-3">
            <div className="mb-2 text-[11px] font-semibold text-am-ink-3">{label}</div>
            {items.length > 0 ? (
                <div className="grid grid-cols-6 gap-2">
                    {items.map((item) => (
                        <Link className="group" href={item.href} key={item.id} title={item.title}>
                            <span className="relative block aspect-2/3 overflow-hidden rounded-am-sm bg-am-surface-2">
                                <Image alt={item.title} className="object-cover" fill loading="lazy" sizes="60px" src={getImageSrc(item)} />
                            </span>
                        </Link>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-6 gap-2" aria-hidden="true">
                    {Array.from({length: 6}, (_, index) => (
                        <span className="block aspect-2/3 rounded-am-sm bg-am-surface-2 opacity-0" key={index} />
                    ))}
                </div>
            )}
        </div>
    );
}

function ListSummaryCard({
    title,
    href,
    total,
    segments,
    accent,
    recent,
    recentLabel,
}: {
    title: string;
    href: string;
    total: number;
    segments: ProfileStatusSegment[];
    accent: "primary" | "secondary";
    recent: ProfileRecentItem[];
    recentLabel: string;
}) {
    return (
        <Card className="grid min-h-[348px] grid-rows-[auto_auto_auto_1fr] gap-4" pad="lg">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-am-sm ${accent === "primary" ? "bg-am-primary-soft text-am-primary-ink" : "bg-am-secondary-soft text-am-secondary-ink"}`}>
                        {accent === "primary" ? <PlayIcon size={15} /> : <BookmarkIcon size={15} />}
                    </span>
                    <div>
                        <div className="text-sm font-bold text-am-ink">{title}</div>
                        <div className="text-[11.5px] tabular-nums text-am-ink-3">{total} тайтлів</div>
                    </div>
                </div>
                <Link className="inline-flex items-center gap-1 rounded-am-sm border border-am-border bg-am-surface px-3 py-1.5 text-xs font-semibold text-am-primary-ink transition hover:bg-am-surface-2" href={href}>
                    Відкрити список
                </Link>
            </div>

            {segments.length > 0 ? (
                <>
                    <StatusBar segments={segments} />
                    <div className="grid min-h-[92px] grid-cols-2 content-start gap-x-4 gap-y-2 sm:grid-cols-3">
                        {segments.map((segment) => (
                            <div className="min-w-0" key={segment.label}>
                                <div className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{backgroundColor: segment.color}} />
                                    <span className="truncate text-[11px] text-am-ink-3">{segment.label}</span>
                                </div>
                                <div className="text-base font-bold tabular-nums text-am-ink">{segment.value}</div>
                            </div>
                        ))}
                    </div>
                    <div>
                        <RecentRow items={recent} label={recentLabel} />
                    </div>
                </>
            ) : (
                <p className="text-sm text-am-ink-3">Список порожній</p>
            )}
        </Card>
    );
}

export async function generateMetadata({params}: SlugPromise): Promise<Metadata> {
    const {slug} = await params;
    const profile = await prisma.user.findUnique({
        where: {nickname: decodeURIComponent(slug)},
        select: {nickname: true, imageUrl: true},
    });

    if (!profile) {
        return {title: "Профіль не знайдено"};
    }

    return buildMetadata({
        title: `${profile.nickname} · Профіль`,
        description: `Профіль ${profile.nickname} на AniMan: списки аніме й манги, активність, улюблене та рецензії.`,
        path: `/profile/${slug}`,
        image: profile.imageUrl ?? undefined,
    });
}

export default async function ProfileSlugPage({params}: SlugPromise) {
    const {slug} = await params;
    const [profile, currentUser] = await Promise.all([
        prisma.user.findUnique({
            where: {nickname: decodeURIComponent(slug)},
            select: {id: true, nickname: true, imageUrl: true, roles: {select: {role: {select: {key: true}}}}, createdAt: true},
        }),
        getCurrentUser(),
    ]);

    if (!profile) {
        notFound();
    }

    const [overview, reviews, favorites] = await Promise.all([
        getProfileOverview(profile.id),
        getProfileReviews(profile.id),
        getProfileFavorites(profile.id),
    ]);
    const isOwnProfile = currentUser?.id === profile.id;
    const profileRoles = profile.roles.map((entry) => entry.role.key);
    const profileRole = profileRoles.includes("admin") ? "admin" : profileRoles.includes("moderator") ? "moderator" : "user";
    const maxGenre = Math.max(1, ...overview.topGenres.map((genre) => genre.count));
    const numberFormatter = new Intl.NumberFormat("uk-UA");

    return (
        <div className="grid gap-5 text-am-ink">
            {/* Header */}
            <Card className="am-full-bleed relative z-20 -mt-5 rounded-none border-x-0 border-t-0" pad="none">
                <div className="am-banner h-28" />
                <div className="mx-auto max-w-7xl px-4 pb-5 sm:px-6 lg:px-8">
                    <div className="relative">
                        {/* Аватар + ім'я поруч; бейджі — під іменем. Невеликий відступ нікнейму від банера. */}
                        <div className="-mt-8 flex items-end gap-4">
                            <SquareAvatar className="ring-4 ring-am-surface" imageUrl={profile.imageUrl} name={profile.nickname} size={104} />
                            <div className="min-w-0 flex-1 pb-1">
                                <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{profile.nickname}</h1>
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                    {profileRole === "admin" && <Badge tone="warn">Адміністратор</Badge>}
                                    {profileRole === "moderator" && <Badge tone="primary">Модератор</Badge>}
                                    <Badge tone="neutral">@{profile.nickname}</Badge>
                                </div>
                            </div>
                        </div>

                        {/* Низ: «На сайті» ліворуч, меню «...» праворуч. */}
                        <div className="mt-3 flex items-center justify-between gap-3">
                            <p className="min-w-0 text-sm text-am-ink-3">
                                На сайті з {profile.createdAt.toLocaleDateString("uk-UA")}
                                {getYearsOnSite(profile.createdAt) > 0 ? ` · ${getYearsOnSite(profile.createdAt)} р.` : ""}
                            </p>
                            <details className="group relative shrink-0">
                                <summary className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-am-sm border border-am-border bg-am-surface text-am-ink-3 transition hover:bg-am-surface-2">
                                    <MoreIcon size={18} />
                                </summary>
                                <div className="absolute right-0 bottom-full z-30 mb-1 grid min-w-44 overflow-hidden rounded-am-md border border-am-border bg-am-surface p-1 text-sm shadow-am-2">
                                    {isOwnProfile && (
                                        <Link className="rounded-am-sm px-3 py-2 text-am-ink-2 hover:bg-am-surface-2" href="/profile/settings">
                                            Налаштування
                                        </Link>
                                    )}
                                    {/* Тимчасово приховано:
                                    <button className="rounded-am-sm px-3 py-2 text-left text-am-ink-2 hover:bg-am-surface-2" type="button">
                                        Поскаржитися
                                    </button> */}
                                </div>
                            </details>
                        </div>
                    </div>
                </div>
            </Card>

            {/* Stat tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {overview.statTiles.map((tile) => (
                    <Card key={tile.label} pad="md">
                        <div className="text-[11px] text-am-ink-3">{tile.label}</div>
                        <div className="text-xl font-bold tabular-nums text-am-ink">{tile.value}</div>
                    </Card>
                ))}
            </div>

            {/* List summaries */}
            <div className="grid gap-4 lg:grid-cols-2">
                <ListSummaryCard
                    accent="primary"
                    href={`/profile/${encodeURIComponent(profile.nickname)}/list/anime`}
                    recent={overview.recentAnime}
                    recentLabel="Нещодавно у статусі «Дивлюсь»"
                    segments={overview.animeSegments}
                    title="Аніме-список"
                    total={overview.animeTotal}
                />
                <ListSummaryCard
                    accent="secondary"
                    href={`/profile/${encodeURIComponent(profile.nickname)}/list/manga`}
                    recent={overview.recentManga}
                    recentLabel="Нещодавно у статусі «Читаю»"
                    segments={overview.mangaSegments}
                    title="Манґа-список"
                    total={overview.mangaTotal}
                />
            </div>

            {/* Genres + heatmap */}
            <div className="grid gap-4 lg:grid-cols-2">
                <Card className="grid gap-3.5" pad="lg">
                    <SectionHeader title="Топ жанрів" />
                    {overview.topGenres.length > 0 ? (
                        <div className="grid gap-2">
                            {overview.topGenres.map((genre) => (
                                <div key={genre.name}>
                                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                                        <span className="min-w-0 truncate text-am-ink-2">{genre.name}</span>
                                        <span className="shrink-0 tabular-nums text-am-ink-3">{genre.count}</span>
                                    </div>
                                    <div className="h-1.5 overflow-hidden rounded-full bg-am-surface-2">
                                        <div className="h-full rounded-full bg-am-primary" style={{width: `${(genre.count / maxGenre) * 100}%`}} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-am-ink-3">Ще немає даних про жанри.</p>
                    )}
                </Card>

                <Card className="grid gap-3.5" pad="lg">
                    <SectionHeader subtitle="за 30 днів" title="Активність" />
                    <div className="grid grid-cols-10 gap-1.5">
                        {overview.heatmap.cells.map((cell) => {
                            const bucket = cell.count === 0 ? 0 : Math.min(Math.ceil((cell.count / overview.heatmap.max) * 4), 4);

                            return (
                                <span
                                    className="aspect-square rounded-[3px]"
                                    key={cell.date}
                                    style={{backgroundColor: HEATMAP_COLORS[bucket]}}
                                    title={`${cell.date}: ${cell.count}`}
                                />
                            );
                        })}
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-[11.5px] text-am-ink-3">
                        <span>
                            Переглянуто: <b className="text-am-ink-2 tabular-nums">{numberFormatter.format(overview.episodesWatched)}</b> епізодів
                        </span>
                        <span>
                            Прочитано: <b className="text-am-ink-2 tabular-nums">{numberFormatter.format(overview.chaptersRead)}</b> розділів
                        </span>
                    </div>
                </Card>
            </div>

            {/* Activity / reviews / favorites */}
            <Card className="grid gap-3.5" pad="lg">
                <ProfileTabs activity={overview.activity} favorites={favorites} reviews={reviews} />
            </Card>
        </div>
    );
}
