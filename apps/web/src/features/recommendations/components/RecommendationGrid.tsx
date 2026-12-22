import Image from "next/image";
import Link from "next/link";
import MediaHoverPopover, {type MediaPopoverInfo} from "@/components/media/MediaHoverPopover";
import MediaListIndicator from "@/components/media/MediaListIndicator";
import MediaQuickListButton from "@/components/media/MediaQuickListButton";
import RecommendationFeedbackControls from "@/features/recommendations/components/RecommendationFeedbackControls";
import {Card} from "@/components/ui/Card";
import {buttonClasses} from "@/components/ui/button";
import {CaretDownIcon} from "@/components/ui/icons";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import type {RecommendationItem} from "@/features/recommendations/data/recommendationTypes";

type Props = {
    items: RecommendationItem[];
    emptyText?: string;
};

function RecCard({recommendation}: {recommendation: RecommendationItem}) {
    const {item, type, scorePercent, contentScorePercent, collaborativeScorePercent, reasons} = recommendation;
    const title = getMediaTitle(item);
    const imageSrc = getImageSrc(item);
    const href = `/${type}/${item.id}`;
    const year = item.dateRelease ? new Date(item.dateRelease).getFullYear() : null;
    const breakdown = [
        {label: "Контентний збіг", value: contentScorePercent},
        {label: "Схожі користувачі", value: collaborativeScorePercent},
    ];

    const scoreBadge = (className: string) => (
        <span className={`items-baseline gap-0.5 rounded-full bg-am-primary px-2 py-0.5 text-[11px] font-bold tabular-nums text-white ${className}`}>
            {scorePercent}
            <span className="text-[9px] opacity-85">% збіг</span>
        </span>
    );

    const genres = item.genres.map((entry) => entry.genre.name);
    const info: MediaPopoverInfo = recommendation.type === "anime"
        ? {kind: recommendation.item.kind, genres, studio: recommendation.item.studios?.name ?? null, episodes: recommendation.item.episodes, rating: recommendation.item.rating, year, status: recommendation.item.status}
        : {kind: recommendation.item.kind, genres, publisher: recommendation.item.publishers?.name ?? null, volumes: recommendation.item.volumes, chapters: recommendation.item.chapters, year, status: recommendation.item.status};

    return (
        <Card className="relative" pad="none">
            <MediaListIndicator id={item.id} type={type} />
            <MediaHoverPopover href={href} id={item.id} info={info} showAddButton={false} title={title} type={type}>
            <div className="grid grid-cols-[110px_1fr]">
                <div className="flex flex-col">
                    <Link className="relative aspect-2/3 w-full overflow-hidden rounded-tl-[8px] bg-am-surface-2" href={href}>
                        <Image alt={title} className="object-cover" fill loading="lazy" sizes="110px" src={imageSrc} />
                    </Link>
                    {scoreBadge("m-2 inline-flex self-center sm:hidden")}
                </div>
                <div className="grid min-w-0 content-start gap-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <Link className="line-clamp-2 text-[15px] font-bold leading-snug text-am-ink hover:text-am-primary-ink" href={href}>
                                {title}
                            </Link>
                            <div className="mt-0.5 text-[11.5px] text-am-ink-3">
                                <span className="font-semibold text-am-ink-2">{item.kind}</span>
                                {year ? ` · ${year}` : ""}
                            </div>
                        </div>
                        {scoreBadge("hidden shrink-0 sm:inline-flex")}
                    </div>

                    {reasons.length > 0 && (
                        <ul className="flex min-w-0 flex-wrap gap-1.5">
                            {reasons.slice(0, 3).map((reason, index) => (
                                <li
                                    className={`max-w-full break-words rounded-md px-2 py-1 text-[11px] font-medium leading-snug ${
                                        index === 1
                                            ? "bg-am-secondary-soft text-am-secondary-ink"
                                            : "bg-am-primary-soft text-am-primary-ink"
                                    }`}
                                    key={reason}
                                >
                                    {reason}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
            </MediaHoverPopover>

            <div className="grid gap-2.5 border-t border-am-border p-3.5">
                <details className="group">
                    <summary className="flex w-full cursor-pointer list-none items-center justify-between text-xs font-semibold text-am-primary-ink">
                        Розшифрувати оцінку
                        <span className="text-am-ink-3 transition group-open:rotate-180">
                            <CaretDownIcon size={12} />
                        </span>
                    </summary>
                    <div className="mt-2 grid gap-2">
                        {breakdown.map((row) => (
                            <div key={row.label}>
                                <div className="mb-1 flex justify-between text-[11px] text-am-ink-3">
                                    <span>{row.label}</span>
                                    <span className="tabular-nums text-am-ink-2">{row.value}%</span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-am-surface-2">
                                    <div className="h-full rounded-full bg-am-primary" style={{width: `${row.value}%`}} />
                                </div>
                            </div>
                        ))}
                    </div>
                </details>

                <MediaQuickListButton id={item.id} mediaHref={href} type={type} />
                <RecommendationFeedbackControls
                    extraAction={(
                        <Link className={buttonClasses({variant: "outline", size: "sm", full: true, className: "min-h-8 px-2.5 text-[11px]"})} href={href}>
                            Деталі
                        </Link>
                    )}
                    id={item.id}
                    initialAction={recommendation.feedbackAction}
                    mediaHref={href}
                    type={type}
                />
            </div>
        </Card>
    );
}

export default function RecommendationGrid({
    items,
    emptyText = "Поки немає рекомендацій за цими параметрами.",
}: Props) {
    if (items.length === 0) {
        return (
            <div className="rounded-am-md border border-am-border bg-am-surface-2 p-5 text-sm text-am-ink-2">{emptyText}</div>
        );
    }

    return (
        <div className="grid gap-4 xl:grid-cols-2">
            {items.map((recommendation) => (
                <RecCard key={`${recommendation.type}-${recommendation.item.id}`} recommendation={recommendation} />
            ))}
        </div>
    );
}
