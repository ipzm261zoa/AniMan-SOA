'use client';

import Image from 'next/image';
import Link from "next/link";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {AnimeFull, MangaFull} from "@/types/payloads";
import UpdateDeleteControls from "@/components/UpdateDeleteControls";
import CommentSection from "@/features/comments/components/CommentSection";
import MediaListControls, {MediaListValue} from "@/components/media/MediaListControls";
import ReviewSection from "@/features/reviews/components/ReviewSection";
import MediaCharactersPreview from "@/features/characters/components/MediaCharactersPreview";
import MediaPeoplePreview from "@/features/people/components/MediaPeoplePreview";
import MediaRelationsPreview from "@/components/media/MediaRelationsPreview";
import MediaStatistics from "@/components/media/MediaStatistics";
import FavoriteButton from "@/features/favorites/components/FavoriteButton";
import {Badge, type BadgeTone, ScoreChip} from "@/components/ui/Badge";
import {Card, SectionHeader, StatRow} from "@/components/ui/Card";
import {Tabs} from "@/components/ui/Tabs";
import {buttonClasses} from "@/components/ui/button";
import {EditIcon, InfoIcon, LinkIcon} from "@/components/ui/icons";
import type {MediaComment} from "@/features/comments/data/comments";
import type {MediaReview} from "@/features/reviews/data/reviews";
import type {MediaStats} from "@/lib/data/mediaStats";
import {getImageSrc} from "@/lib/helpers/display";
import type {AnimeAiringProgress} from "@/features/calendar/data/animeAiringProgress";
import {kyivDayLabel, kyivTimeLabel} from "@/features/calendar/helpers/kyivTime";
import {can, type Capability} from "@/features/auth/helpers/permissions";

type Props = {
    type: 'anime' | 'manga';
    data: AnimeFull | MangaFull;
    capabilities?: Capability[];
    isAuthenticated?: boolean;
    userListItem?: MediaListValue | null;
    reviews?: MediaReview[];
    reviewCount?: number;
    comments?: MediaComment[];
    commentTotalCount?: number;
    commentHasMore?: boolean;
    currentUserId?: string | null;
    stats: MediaStats;
    isFavorite?: boolean;
    airingProgress?: AnimeAiringProgress | null;
}

function statusTone(status: string): BadgeTone {
    switch (status) {
        case "Виходить":
        case "Випускається":
            return "success";
        case "Анонсовано":
            return "primary";
        case "Призупинено":
            return "warn";
        case "Припинено":
            return "danger";
        default:
            return "neutral";
    }
}

function StudioValue({studio}: {studio: AnimeFull["studios"]}) {
    if (!studio?.id || !studio.name) {
        return "—";
    }

    return (
        <Link className="text-am-primary-ink underline underline-offset-2 hover:text-am-primary" href={`/studio/${studio.id}`}>
            {studio.name}
        </Link>
    );
}

export default function Details({
    data,
    type,
    capabilities = [],
    isAuthenticated = false,
    userListItem = null,
    reviews = [],
    reviewCount = reviews.length,
    comments = [],
    commentTotalCount = comments.length,
    commentHasMore = false,
    currentUserId = null,
    stats,
    isFavorite = false,
    airingProgress = null,
}: Props) {
    const isAnime = (media: AnimeFull | MangaFull): media is AnimeFull => type === 'anime' && "episodes" in media;
    const router = useRouter();
    const [descriptionExpanded, setDescriptionExpanded] = useState(false);
    const [copyMessage, setCopyMessage] = useState("");

    const imgSrc = getImageSrc(data);
    const genres = data.genres?.map((entry) => entry.genre).filter(Boolean) ?? [];
    const altTitles = data.titleAliases?.map((alias) => alias.title).filter(Boolean) ?? [];

    const primaryTitle = data.titleUa || data.titleRomaji;
    const heroSecondaryTitle = data.titleRomaji && data.titleRomaji !== primaryTitle ? data.titleRomaji : null;
    const otherTitles = [data.titleRomaji, data.titleEn, data.titleJp].filter(
        (title): title is string => Boolean(title) && title !== primaryTitle,
    );
    const displayAltTitles = [...otherTitles, ...altTitles.filter((title) => !otherTitles.includes(title))];
    const releaseDate = data.dateRelease ? new Date(data.dateRelease).toLocaleDateString("uk-UA") : null;
    const averageScore = stats.averageScore;
    const description = data.description?.trim() ?? "";
    const relationsCount = data.relationsFrom.length + data.relationsTo.length;

    async function handleCopyLink() {
        const fallbackUrl = `/${type}/${data.id}`;
        const pageUrl = typeof window === "undefined" ? fallbackUrl : window.location.href;

        try {
            await navigator.clipboard.writeText(pageUrl);
            setCopyMessage("Посилання скопійовано");
        } catch {
            setCopyMessage("Не вдалося скопіювати");
        }

        window.setTimeout(() => setCopyMessage(""), 1800);
    }

    const sectionTabs = [
        {label: "Огляд", href: "#overview", active: true},
        ...(data.characters.length > 0 ? [{label: "Персонажі", href: "#characters", count: data.characters.length}] : []),
        ...(data.staff.length > 0 ? [{label: "Команда", href: "#people", count: data.staff.length}] : []),
        ...(relationsCount > 0 ? [{label: "Зв’язки", href: "#relations", count: relationsCount}] : []),
        {label: "Відгуки", href: "#reviews", count: reviewCount},
        {label: "Обговорення", href: "#discussion", count: commentTotalCount},
    ];

    return (
        <div className="grid gap-6">
            {/* Hero */}
            <div className="am-hero am-full-bleed -mt-5 overflow-hidden text-white">
                <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
                    <nav className="mb-3 text-xs text-white/65">
                        <Link className="hover:text-white" href="/">Каталог</Link>
                        <span className="mx-1.5">·</span>
                        <Link className="hover:text-white" href={`/${type}`}>{type === "anime" ? "Аніме" : "Манга"}</Link>
                        <span className="mx-1.5">·</span>
                        <span className="text-white/90">{primaryTitle}</span>
                    </nav>
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                                {primaryTitle}
                                {heroSecondaryTitle && (
                                    <span className="text-white/55"> · {heroSecondaryTitle}</span>
                                )}
                            </h1>
                            {displayAltTitles.length > 0 && (
                                <p className="mt-1.5 text-sm text-white/65">
                                    Альтернативні: <span className="text-white/85">{displayAltTitles.join(" / ")}</span>
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {averageScore !== null && <ScoreChip score={averageScore} size="lg" />}
                            <Badge size="lg" tone={statusTone(data.status)}>{data.status}</Badge>
                            <Badge size="lg" tone="neutral">{data.kind}</Badge>
                        </div>
                    </div>
                </div>
            </div>

            {/* Body */}
            <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
                {/* Sidebar */}
                <aside className="grid h-fit content-start gap-3">
                    <div className="relative aspect-2/3 overflow-hidden rounded-am-md border border-am-border bg-am-surface-2 shadow-am-1">
                        <Image alt={data.titleRomaji} className="object-cover" fill loading="eager" sizes="280px" src={imgSrc} />
                    </div>

                    {can(capabilities, "content.edit") && (
                        <Card className="border-am-warn-soft bg-am-warn-soft" pad="sm">
                            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-am-warn-ink">
                                <InfoIcon size={15} />
                                Адмін-керування
                            </div>
                            <UpdateDeleteControls
                                buttonClassName="flex cursor-pointer items-center justify-center rounded-am-sm border border-am-danger px-3 py-1.5 text-sm font-medium text-am-danger hover:bg-am-danger-soft"
                                className="grid w-full grid-cols-2 gap-2"
                                id={data.id}
                                linkClassName="flex items-center justify-center rounded-am-sm border border-am-border-strong bg-am-surface px-3 py-1.5 text-sm font-medium text-am-ink hover:bg-am-surface-2"
                                onDelete={() => {
                                    router.push(`/${type}`);
                                }}
                                type={type}
                            />
                        </Card>
                    )}

                    <MediaListControls
                        id={data.id}
                        initialValue={userListItem}
                        isAuthenticated={isAuthenticated}
                        maxChapters={!isAnime(data) ? data.chapters : null}
                        maxEpisodes={isAnime(data) ? data.episodes : null}
                        maxVolumes={!isAnime(data) ? data.volumes : null}
                        type={type}
                    />

                    <Card className="grid gap-2" pad="sm">
                        <FavoriteButton
                            id={data.id}
                            initialFavoriteCount={stats.favoriteCount}
                            initialIsFavorite={isFavorite}
                            isAuthenticated={isAuthenticated}
                            type={type}
                        />

                        {isAuthenticated && (
                            <Link
                                className={buttonClasses({variant: "outline", size: "md", full: true})}
                                href={`/suggestions/${type}/${data.id}`}
                            >
                                <EditIcon size={15} /> Запропонувати правку
                            </Link>
                        )}

                        <button
                            className={buttonClasses({variant: "ghost", size: "md", full: true})}
                            onClick={handleCopyLink}
                            type="button"
                        >
                            <LinkIcon size={15} /> Скопіювати посилання
                        </button>
                        {copyMessage && (
                            <span className="text-center text-xs font-medium text-am-muted">
                                {copyMessage}
                            </span>
                        )}
                    </Card>
                </aside>

                {/* Main */}
                <div className="grid min-w-0 gap-5">
                    <Tabs items={sectionTabs} />

                    <div id="overview" className="grid min-w-0 scroll-mt-24 items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
                        <Card className="grid content-start gap-3.5" pad="lg">
                            <SectionHeader title="Інформація" />
                            <div className="grid gap-x-7 sm:grid-cols-2">
                                <div>
                                    <StatRow label="Тип" value={data.kind} />
                                    {isAnime(data) && (
                                        <StatRow
                                            label="Епізодів"
                                            value={
                                                airingProgress?.airedCount != null && data.episodes != null
                                                    ? `${airingProgress.airedCount} / ${data.episodes}`
                                                    : (data.episodes ?? "—")
                                            }
                                        />
                                    )}
                                    {isAnime(data) && airingProgress?.nextEpisode && (
                                        <StatRow
                                            label="Наступний епізод"
                                            value={`${kyivDayLabel(airingProgress.nextEpisode.airingAt)} о ${kyivTimeLabel(airingProgress.nextEpisode.airingAt)}`}
                                        />
                                    )}
                                    {!isAnime(data) && <StatRow label="Томів" value={data.volumes ?? "—"} />}
                                    {!isAnime(data) && <StatRow label="Розділів" value={data.chapters ?? "—"} />}
                                    {releaseDate && <StatRow label="Дата релізу" value={releaseDate} />}
                                </div>
                                <div>
                                    <StatRow label="Статус" value={<Badge size="sm" tone={statusTone(data.status)}>{data.status}</Badge>} />
                                    {isAnime(data) && <StatRow label="Тривалість епізоду" value={data.duration ? `${data.duration} хв` : "—"} />}
                                    {isAnime(data) && <StatRow label="Віковий рейтинг" value={data.rating ?? "—"} />}
                                    {isAnime(data) ? (
                                        <StatRow
                                            label="Студія"
                                            value={<StudioValue studio={data.studios} />}
                                        />
                                    ) : (
                                        <StatRow
                                            label="Видавництво"
                                            value={
                                                data.publishers?.id && data.publishers.name ? (
                                                    <Link className="text-am-secondary-ink hover:underline" href={`/publisher/${data.publishers.id}`}>
                                                        {data.publishers.name}
                                                    </Link>
                                                ) : "—"
                                            }
                                        />
                                    )}
                                </div>
                            </div>
                            {genres.length > 0 && (
                                <div>
                                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Жанри</div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {genres.map((genre) => (
                                            <Link
                                                className="rounded-full border border-am-border bg-am-surface-2 px-2.5 py-1 text-xs font-semibold text-am-ink-2 transition hover:border-am-border-strong"
                                                href={`/${type}?genreId=${genre.id}`}
                                                key={genre.id}
                                            >
                                                {genre.name}
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </Card>

                        <Card className="grid content-start gap-3.5" pad="lg">
                            <SectionHeader title="Статистика" />
                            <MediaStatistics stats={stats} />
                        </Card>
                    </div>

                    {description && (
                        <Card className="grid gap-2.5" pad="lg">
                            <SectionHeader title="Опис" />
                            <p className={`text-sm leading-relaxed text-am-ink-2 ${descriptionExpanded ? "" : "line-clamp-6"}`}>
                                {description}
                            </p>
                            <button
                                className="w-fit text-[13px] font-semibold text-am-primary-ink hover:underline"
                                onClick={() => setDescriptionExpanded((value) => !value)}
                                type="button"
                            >
                                {descriptionExpanded ? "Згорнути" : "Розгорнути"}
                            </button>
                        </Card>
                    )}

                    {data.characters.length > 0 && (
                        <div id="characters" className="min-w-0 scroll-mt-24">
                            <MediaCharactersPreview characters={data.characters} mediaId={data.id} type={type} />
                        </div>
                    )}

                    {data.staff.length > 0 && (
                        <div id="people" className="min-w-0 scroll-mt-24">
                            <MediaPeoplePreview mediaId={data.id} people={data.staff} type={type} />
                        </div>
                    )}

                    {relationsCount > 0 && (
                        <div id="relations" className="min-w-0 scroll-mt-24">
                            <MediaRelationsPreview
                                mediaId={data.id}
                                mediaType={type}
                                relationsFrom={data.relationsFrom}
                                relationsTo={data.relationsTo}
                            />
                        </div>
                    )}

                    <div id="reviews" className="min-w-0 scroll-mt-24">
                        <ReviewSection
                            currentUserId={currentUserId}
                            capabilities={capabilities}
                            isAuthenticated={isAuthenticated}
                            listCount={stats.listTotalCount}
                            mediaId={data.id}
                            reviews={reviews}
                            totalCount={reviewCount}
                            type={type}
                        />
                    </div>

                    <div id="discussion" className="min-w-0 scroll-mt-24">
                        <CommentSection
                            allHref={`/${type}/${data.id}/comments`}
                            comments={comments}
                            currentUserId={currentUserId}
                            hasMore={commentHasMore}
                            capabilities={capabilities}
                            isAuthenticated={isAuthenticated}
                            mediaId={data.id}
                            totalCount={commentTotalCount}
                            type={type}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
