import Link from "next/link";
import HomeQuickRecommendations from "@/features/home/components/HomeQuickRecommendations";
import HomeSidebar from "@/features/home/components/HomeSidebar";
import Card from "@/components/media/Card";
import {Card as SurfaceCard, SectionHeader} from "@/components/ui/Card";
import {buttonClasses} from "@/components/ui/button";
import {BookmarkIcon, ChevronRightIcon, StarIcon} from "@/components/ui/icons";
import {getCurrentUser} from "@/lib/auth";
import {getHomeOngoingAnime, getHomePublishingManga, getHomeQuickRecommendations, getHomeUserSummary} from "@/lib/data/home";
import type {RecommendationItem} from "@/features/recommendations/data/recommendationTypes";
import type {AnimeCard, MangaCard} from "@/types/payloads";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("uk-UA", {timeZone: "Europe/Kyiv", weekday: "long", day: "numeric", month: "long"});

const adminLinks = [
    {href: "/anime/create", label: "Додати аніме"},
    {href: "/manga/create", label: "Додати мангу"},
    {href: "/character/create", label: "Додати персонажа"},
    {href: "/people/create", label: "Додати людину"},
    {href: "/studio/create", label: "Додати студію"},
    {href: "/publisher/create", label: "Додати видавництво"},
    {href: "/admin/content-suggestions", label: "Пропозиції"},
    {href: "/admin/media-quality", label: "Аудит медіа"},
];

type MediaSectionProps =
    | {title: string; href: string; hrefLabel: string; type: "anime"; items: AnimeCard[]}
    | {title: string; href: string; hrefLabel: string; type: "manga"; items: MangaCard[]};

function MediaSection({title, href, hrefLabel, type, items}: MediaSectionProps) {
    return (
        <SurfaceCard className="grid gap-4" pad="lg">
            <SectionHeader
                action={
                    <Link className="inline-flex items-center gap-1 text-[13px] font-semibold text-am-primary-ink hover:underline" href={href}>
                        {hrefLabel} <ChevronRightIcon size={12} />
                    </Link>
                }
                title={title}
            />
            {items.length > 0 ? (
                <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
                    {items.map((item) => (
                        <Card className="w-full" data={item} imageSizes="112px" key={`${type}-${item.id}`} type={type} />
                    ))}
                </div>
            ) : (
                <div className="rounded-am-md border border-am-border bg-am-surface-2 p-6 text-center text-sm text-am-ink-3">
                    Немає творів для відображення
                </div>
            )}
        </SurfaceCard>
    );
}

function GuestFallback() {
    const tiles = [
        {label: "Топ за рейтингом", hint: "Найкраще, що дивляться зараз", href: "/anime?sort=rating-desc", icon: <StarIcon size={15} />, tone: "bg-am-primary-soft text-am-primary-ink"},
        {label: "Виходять цього сезону", hint: "Що йде просто зараз", href: `/anime?status=${encodeURIComponent("Виходить")}&sort=popularity-desc`, icon: <ChevronRightIcon size={15} />, tone: "bg-am-success-soft text-am-success-ink"},
        {label: "Каталог манги", hint: "Манхва, Маньхуа, Додзінсі", href: "/manga", icon: <BookmarkIcon size={15} />, tone: "bg-am-secondary-soft text-am-secondary-ink"},
    ];

    return (
        <SurfaceCard className="grid gap-4" pad="lg">
            <SectionHeader subtitle="без облікового запису ми ще не знаємо ваших смаків" title="Знайдіть собі тайтл під настрій" />
            <div className="grid gap-2.5 sm:grid-cols-3">
                {tiles.map((tile) => (
                    <Link className="flex items-center gap-3 rounded-am-sm border border-am-border bg-am-surface p-3 transition hover:border-am-border-strong" href={tile.href} key={tile.label}>
                        <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-am-sm ${tile.tone}`}>{tile.icon}</span>
                        <span className="min-w-0">
                            <span className="block text-[13px] font-semibold text-am-ink">{tile.label}</span>
                            <span className="block truncate text-[11px] text-am-ink-3">{tile.hint}</span>
                        </span>
                    </Link>
                ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-am-sm border border-am-border bg-am-primary-soft px-4 py-3">
                <p className="max-w-md text-[12.5px] text-am-primary-ink">
                    Створіть акаунт — і ми побудуємо персональні рекомендації після перших тайтлів у списку.
                </p>
                <Link className={buttonClasses({variant: "primary", size: "sm"})} href="/auth/register">
                    Зареєструватись
                </Link>
            </div>
        </SurfaceCard>
    );
}

export default async function Home() {
    const user = await getCurrentUser();
    const [ongoingAnime, publishingManga, userSummary, quickRecommendations] = await Promise.all([
        getHomeOngoingAnime(),
        getHomePublishingManga(),
        user ? getHomeUserSummary(user.id) : Promise.resolve(null),
        user ? getHomeQuickRecommendations(user.id) : Promise.resolve<RecommendationItem[]>([]),
    ]);

    return (
        <main className="grid gap-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-am-ink-3">{dateFormatter.format(new Date())}</div>
                    <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-am-ink">
                        {user ? `Раді бачити, ${user.nickname}` : "AniMan — каталог аніме та манги"}
                    </h1>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
                <div className="grid min-w-0 gap-5">
                    {user ? <HomeQuickRecommendations items={quickRecommendations} /> : <GuestFallback />}

                    <MediaSection
                        href={`/anime?status=${encodeURIComponent("Виходить")}&sort=popularity-desc`}
                        hrefLabel="Усі, що виходять"
                        items={ongoingAnime}
                        title="Виходять цього сезону"
                        type="anime"
                    />

                    <MediaSection
                        href="/manga?sort=popularity-desc"
                        hrefLabel="Каталог манги"
                        items={publishingManga}
                        title="Манга — популярне зараз"
                        type="manga"
                    />
                </div>

                {user && userSummary ? (
                    <HomeSidebar anime={userSummary.anime} manga={userSummary.manga} nickname={user.nickname} />
                ) : (
                    <SurfaceCard className="grid gap-3" pad="lg">
                        <SectionHeader title="Приєднуйтесь" />
                        <p className="text-sm leading-6 text-am-ink-3">
                            Увійдіть, щоб вести списки аніме й манги, ставити оцінки та отримувати персональні рекомендації.
                        </p>
                        <div className="flex flex-wrap gap-2.5">
                            <Link className={buttonClasses({variant: "primary"})} href="/auth/login">Увійти</Link>
                            <Link className={buttonClasses({variant: "outline"})} href="/auth/register">Реєстрація</Link>
                        </div>
                    </SurfaceCard>
                )}
            </div>

            {(user?.capabilities?.length ?? 0) > 0 && (
                <SurfaceCard className="grid gap-3" pad="lg">
                    <SectionHeader title="Адміністрування" />
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {adminLinks.map((item) => (
                            <Link
                                className="rounded-am-sm border border-am-border bg-am-surface px-3 py-2 text-sm font-medium text-am-ink-2 transition hover:bg-am-surface-2"
                                href={item.href}
                                key={item.href}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </div>
                </SurfaceCard>
            )}
        </main>
    );
}
