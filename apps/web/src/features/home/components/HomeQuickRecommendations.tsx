import Image from "next/image";
import Link from "next/link";
import {Card, SectionHeader} from "@/components/ui/Card";
import {ChevronRightIcon} from "@/components/ui/icons";
import MediaHoverPopover, {type MediaPopoverInfo} from "@/components/media/MediaHoverPopover";
import MediaListIndicator from "@/components/media/MediaListIndicator";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import type {RecommendationItem} from "@/features/recommendations/data/recommendationTypes";

type Props = {
    items: RecommendationItem[];
};

function QuickRecCard({recommendation}: {recommendation: RecommendationItem}) {
    const title = getMediaTitle(recommendation.item);
    const imageSrc = getImageSrc(recommendation.item);
    const reason = recommendation.reasons[0];
    const href = `/${recommendation.type}/${recommendation.item.id}`;
    const year = recommendation.item.dateRelease ? new Date(recommendation.item.dateRelease).getFullYear() : null;
    const genres = recommendation.item.genres.map((entry) => entry.genre.name);
    const info: MediaPopoverInfo = recommendation.type === "anime"
        ? {
            kind: recommendation.item.kind,
            genres,
            studio: recommendation.item.studios?.name ?? null,
            episodes: recommendation.item.episodes,
            rating: recommendation.item.rating,
            year,
            status: recommendation.item.status,
        }
        : {
            kind: recommendation.item.kind,
            genres,
            publisher: recommendation.item.publishers?.name ?? null,
            volumes: recommendation.item.volumes,
            chapters: recommendation.item.chapters,
            year,
            status: recommendation.item.status,
        };

    return (
        <MediaHoverPopover href={href} id={recommendation.item.id} info={info} title={title} type={recommendation.type}>
            <Link
                className="group flex gap-3 rounded-am-md border border-am-border bg-am-surface p-2.5 transition hover:border-am-border-strong hover:shadow-am-1"
                href={href}
            >
                <span className="relative aspect-2/3 w-[72px] shrink-0 overflow-hidden rounded-am-sm bg-am-surface-2">
                    <Image alt={title} className="object-cover" fill loading="lazy" sizes="72px" src={imageSrc} />
                    <MediaListIndicator id={recommendation.item.id} type={recommendation.type} />
                </span>
                <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="inline-flex w-fit items-center gap-0.5 rounded-full bg-am-primary px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                        {recommendation.scorePercent}
                        <span className="text-[9px] opacity-85">% збіг</span>
                    </span>
                    <span className="line-clamp-2 text-[13px] font-bold leading-snug text-am-ink transition group-hover:text-am-primary-ink">
                        {title}
                    </span>
                    {reason && <span className="line-clamp-2 text-[11.5px] leading-snug text-am-ink-3">{reason}</span>}
                </span>
            </Link>
        </MediaHoverPopover>
    );
}

export default function HomeQuickRecommendations({items}: Props) {
    return (
        <Card className="grid gap-4" pad="lg">
            <SectionHeader
                action={
                    <Link className="inline-flex items-center gap-1 text-[13px] font-semibold text-am-primary-ink hover:underline" href="/recommendations">
                        Усі рекомендації <ChevronRightIcon size={12} />
                    </Link>
                }
                subtitle="на основі ваших оцінок"
                title="Швидкі рекомендації"
            />

            {items.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map((recommendation) => (
                        <QuickRecCard key={`${recommendation.type}-${recommendation.item.id}`} recommendation={recommendation} />
                    ))}
                </div>
            ) : (
                <div className="grid gap-3 rounded-am-md border border-am-border bg-am-surface-2 p-5">
                    <p className="max-w-2xl text-sm leading-6 text-am-ink-2">
                        Поки що недостатньо даних для персональних рекомендацій. Додайте аніме чи мангу до своїх списків
                        та оцініть улюблене — і ми підберемо схожі тайтли.
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                        <Link className="inline-flex min-h-9 items-center rounded-am-sm bg-am-primary px-4 text-sm font-semibold text-white transition hover:bg-am-primary-hover" href="/recommendations">
                            Перейти до рекомендацій
                        </Link>
                        <Link className="inline-flex min-h-9 items-center rounded-am-sm border border-am-border bg-am-surface px-4 text-sm font-medium text-am-ink-2 transition hover:bg-am-surface-3" href="/anime">
                            Каталог аніме
                        </Link>
                        <Link className="inline-flex min-h-9 items-center rounded-am-sm border border-am-border bg-am-surface px-4 text-sm font-medium text-am-ink-2 transition hover:bg-am-surface-3" href="/manga">
                            Каталог манги
                        </Link>
                    </div>
                </div>
            )}
        </Card>
    );
}
