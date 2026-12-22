import {cookies} from "next/headers";
import Link from "next/link";
import {redirect} from "next/navigation";
import {Badge} from "@/components/ui/Badge";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import PageHeader from "@/components/ui/PageHeader";
import ColdStartOnboarding from "@/features/recommendations/components/ColdStartOnboarding";
import RecommendationEmptyState from "@/features/recommendations/components/RecommendationEmptyState";
import RecommendationRailTabs from "@/features/recommendations/components/RecommendationRailTabs";
import type {RecommendationRailTab} from "@/features/recommendations/components/RecommendationRailTabs";
import RecommendationStats from "@/features/recommendations/components/RecommendationStats";
import RecommendationsUnavailable from "@/features/recommendations/components/RecommendationsUnavailable";
import {getUserRecommendations} from "@/features/recommendations/data/recommendations";
import {normalizeGenreIds} from "@/features/recommendations/helpers/genreIds";
import {getGenresByPopularity} from "@/lib/data/genre";
import {getCurrentUser} from "@/lib/auth";
import {buildMetadata} from "@/lib/helpers/metadata";
import {withServiceFallback} from "@/lib/services/serviceFallback";

export const metadata = buildMetadata({
    title: "Рекомендації",
    description: "Персональні рекомендації аніме та манги на основі ваших оцінок — на AniMan.",
    noindex: true,
});

export default async function RecommendationsPage() {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/recommendations");
    }

    const seedCookie = (await cookies()).get("rec_seed_genres")?.value ?? "";
    const seedGenreIds = normalizeGenreIds(seedCookie.split(","));
    const [recommendations, genres] = await Promise.all([
        withServiceFallback(
            () => getUserRecommendations(user.id, {includeRails: true, coldStartGenreIds: seedGenreIds}),
            null,
        ),
        getGenresByPopularity(),
    ]);

    if (!recommendations) {
        return <RecommendationsUnavailable />;
    }

    const genreNameById = new Map(genres.map((genre) => [genre.id, genre.name]));
    const listCount = recommendations.stats.animeListCount + recommendations.stats.mangaListCount;
    const rails = recommendations.rails;
    const tasteGenres = (rails?.tasteGenres ?? [])
        .map((entry) => genreNameById.get(entry.genreId))
        .filter((name): name is string => Boolean(name));
    const railTabs: RecommendationRailTab[] = rails
        ? [
            {key: "for-you-anime", label: "Для тебе · Аніме", items: rails.forYou.filter((item) => item.type === "anime")},
            {key: "for-you-manga", label: "Для тебе · Манга", items: rails.forYou.filter((item) => item.type === "manga")},
            {key: "gems", label: "Приховані перлини", items: rails.gems, variant: "card" as const},
            {key: "season", label: "Цей сезон", items: rails.season, variant: "card" as const},
            {key: "cross-media", label: "Екранізації", items: rails.crossMedia, variant: "card" as const},
        ].filter((tab) => tab.items.length > 0)
        : [];

    return (
        <main className="grid gap-6">
            <Breadcrumbs
                items={[
                    {label: "Профіль", href: `/profile/${encodeURIComponent(user.nickname)}`},
                    {label: "Рекомендації"},
                ]}
            />

            <PageHeader
                description="Гібридна система враховує ваші списки, оцінки, жанри, типи творів і схожих користувачів."
                meta={(
                    <>
                        У списках: {listCount}. Оцінено: {recommendations.stats.ratedCount}. Схожих користувачів:{" "}
                        {recommendations.stats.similarUserCount}.
                    </>
                )}
                title="Рекомендації"
            />

            <RecommendationStats stats={recommendations.stats} />

            <div className="grid gap-3 sm:grid-cols-2">
                <Link className="rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1 transition hover:border-am-border-strong" href="/recommendations/anime">
                    <span className="block text-lg font-bold text-am-ink">Рекомендації аніме</span>
                    <span className="mt-1 block text-sm text-am-ink-3">
                        Окрема сторінка з фільтрами та налаштуваннями алгоритму для аніме.
                    </span>
                </Link>
                <Link className="rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1 transition hover:border-am-border-strong" href="/recommendations/manga">
                    <span className="block text-lg font-bold text-am-ink">Рекомендації манги</span>
                    <span className="mt-1 block text-sm text-am-ink-3">
                        Окрема сторінка з фільтрами та налаштуваннями алгоритму для манги.
                    </span>
                </Link>
            </div>

            {!recommendations.stats.hasEnoughData ? (
                <div className="grid gap-5">
                    {genres.length > 0 && <ColdStartOnboarding genres={genres} initialSelected={seedGenreIds} />}
                    {railTabs.length > 0 && <RecommendationRailTabs tabs={railTabs} />}
                </div>
            ) : railTabs.length > 0 ? (
                <div className="grid gap-5">
                    {tasteGenres.length > 0 && (
                        <section className="grid gap-2 rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1">
                            <h2 className="text-sm font-bold uppercase tracking-wide text-am-ink-3">Жанрові вподобання</h2>
                            <div className="flex flex-wrap gap-1.5">
                                {tasteGenres.map((name) => (
                                    <Badge key={name} size="md" tone="secondary">{name}</Badge>
                                ))}
                            </div>
                        </section>
                    )}

                    <RecommendationRailTabs tabs={railTabs} />
                </div>
            ) : (
                <RecommendationEmptyState hasEnoughData={recommendations.stats.hasEnoughData} />
            )}
        </main>
    );
}
