import Link from "next/link";
import {redirect} from "next/navigation";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import PageHeader from "@/components/ui/PageHeader";
import RecommendationEmptyState from "@/features/recommendations/components/RecommendationEmptyState";
import RecommendationFilterDrawer from "@/features/recommendations/components/RecommendationFilterDrawer";
import RecommendationFilters from "@/features/recommendations/components/RecommendationFilters";
import RecommendationGrid from "@/features/recommendations/components/RecommendationGrid";
import RecommendationStats from "@/features/recommendations/components/RecommendationStats";
import RecommendationsUnavailable from "@/features/recommendations/components/RecommendationsUnavailable";
import {getUserRecommendations} from "@/features/recommendations/data/recommendations";
import {
    parseRecommendationFilters,
    parseRecommendationSettings,
    type RecommendationSearchParams,
} from "@/features/recommendations/helpers/recommendationFilters";
import {getCurrentUser} from "@/lib/auth";
import {getAnimeCatalogOptions} from "@/lib/data/anime";
import {buildMetadata} from "@/lib/helpers/metadata";
import {withServiceFallback} from "@/lib/services/serviceFallback";

type Props = {
    searchParams: Promise<RecommendationSearchParams>;
};

export const metadata = buildMetadata({
    title: "Рекомендації аніме",
    description: "Персональні рекомендації аніме на AniMan.",
    noindex: true,
});

export default async function AnimeRecommendationsPage({searchParams}: Props) {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/recommendations/anime");
    }

    const params = await searchParams;
    const filters = parseRecommendationFilters(params);
    const settings = parseRecommendationSettings(params);
    const [options, recommendations] = await Promise.all([
        getAnimeCatalogOptions(),
        withServiceFallback(() => getUserRecommendations(user.id, {animeFilters: filters, settings}), null),
    ]);

    if (!recommendations) {
        return <RecommendationsUnavailable />;
    }

    const listCount = recommendations.stats.animeListCount + recommendations.stats.mangaListCount;
    const activeFilterCount =
        filters.statuses.length
        + filters.kinds.length
        + filters.genreIds.length
        + filters.ratings.length
        + filters.yearRanges.length
        + filters.episodeRanges.length
        + filters.durationRanges.length
        + settings.boostGenreIds.length
        + settings.muteGenreIds.length
        + (settings.novelty !== "neutral" ? 1 : 0)
        + (settings.popularityPref !== "neutral" ? 1 : 0);

    return (
        <main className="grid gap-6">
            <Breadcrumbs
                items={[
                    {label: "Рекомендації", href: "/recommendations"},
                    {label: "Аніме"},
                ]}
            />

            <PageHeader
                action={(
                    <Link className="inline-flex min-h-10 items-center border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50" href="/recommendations/manga">
                        До манги
                    </Link>
                )}
                description="Персональні anime-рекомендації за вашими списками, оцінками, жанрами та схожими користувачами."
                meta={<>У списках: {listCount}. Схожих користувачів: {recommendations.stats.similarUserCount}.</>}
                title="Рекомендації аніме"
            />

            <RecommendationStats stats={recommendations.stats} />

            <RecommendationFilterDrawer activeFilterCount={activeFilterCount}>
                <RecommendationFilters filters={filters} options={options} settings={settings} type="anime" />
            </RecommendationFilterDrawer>

            {recommendations.anime.length > 0 ? (
                <RecommendationGrid items={recommendations.anime} />
            ) : (
                <RecommendationEmptyState hasEnoughData={recommendations.stats.hasEnoughData} type="anime" />
            )}
        </main>
    );
}
