"use client";

import Image from "next/image";
import Link from "next/link";
import {useState} from "react";
import {ScoreChip} from "@/components/ui/Badge";
import {BookmarkIcon, CheckIcon, PlayIcon, ReplyIcon, StarIcon} from "@/components/ui/icons";
import {getImageSrc} from "@/lib/helpers/display";
import type {ProfileActivityItem, ProfileFavoriteCard, ProfileReview} from "@/lib/data/profile";

type TabKey = "activity" | "reviews" | "favorites";

type Props = {
    activity: ProfileActivityItem[];
    reviews: ProfileReview[];
    favorites: ProfileFavoriteCard[];
};

function activityAccent(item: ProfileActivityItem) {
    if (item.kind === "comment") {
        return {className: "bg-am-secondary-soft text-am-secondary-ink", icon: <ReplyIcon size={13} />};
    }

    if (item.extra?.endsWith("/10")) {
        return {className: "bg-am-warn-soft text-am-warn-ink", icon: <StarIcon size={13} />};
    }

    switch (item.status) {
        case "Переглянуто":
        case "Прочитано":
            return {className: "bg-am-success-soft text-am-success-ink", icon: <CheckIcon size={13} />};
        case "Планую":
            return {className: "bg-am-secondary-soft text-am-secondary-ink", icon: <BookmarkIcon size={13} />};
        case "Передивляюся":
            return {className: "bg-am-primary-soft text-am-primary-ink", icon: <PlayIcon size={13} />};
        default:
            return {className: "bg-am-primary-soft text-am-primary-ink", icon: <PlayIcon size={13} />};
    }
}

export default function ProfileTabs({activity, reviews, favorites}: Props) {
    const [active, setActive] = useState<TabKey>("activity");

    const tabs: {key: TabKey; label: string; count: number}[] = [
        {key: "activity", label: "Активність", count: activity.length},
        {key: "reviews", label: "Відгуки", count: reviews.length},
        {key: "favorites", label: "Улюблене", count: favorites.length},
    ];

    return (
        <div className="grid gap-3.5">
            <div className="flex min-w-0 max-w-full overflow-x-auto overflow-y-hidden border-b border-am-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {tabs.map((tab) => {
                    const isActive = active === tab.key;

                    return (
                        <button
                            className={`-mb-px inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-semibold transition ${
                                isActive ? "border-am-primary text-am-ink" : "border-transparent text-am-ink-3 hover:text-am-ink-2"
                            }`}
                            key={tab.key}
                            onClick={() => setActive(tab.key)}
                            type="button"
                        >
                            {tab.label}
                            <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${isActive ? "bg-am-primary-soft text-am-primary-ink" : "bg-am-surface-2 text-am-ink-3"}`}>
                                {tab.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {active === "activity" && (
                activity.length > 0 ? (
                    <div className="grid gap-2.5">
                        {activity.map((item) => {
                            const accent = activityAccent(item);

                            return (
                                <div className="flex items-center gap-3 text-[13px]" key={item.id}>
                                    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-am-sm ${accent.className}`}>
                                        {accent.icon}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <span className="text-am-ink-3">{item.verb} </span>
                                        <Link className="font-semibold text-am-ink hover:underline" href={item.href}>
                                            {item.title}
                                        </Link>
                                        {item.extra && <span className="text-am-ink-3"> · {item.extra}</span>}
                                    </div>
                                    <span className="shrink-0 text-[11.5px] text-am-ink-4">{item.when}</span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-sm text-am-ink-3">Ще немає активності.</p>
                )
            )}

            {active === "reviews" && (
                reviews.length > 0 ? (
                    <div className="grid gap-3">
                        {reviews.map((review) => (
                            <Link
                                className="flex gap-3 rounded-am-md border border-am-border bg-am-surface p-2.5 transition hover:border-am-primary hover:shadow-am-1"
                                href={review.href}
                                key={review.id}
                            >
                                <span className="relative h-20 w-14 shrink-0 overflow-hidden rounded-am-sm bg-am-surface-2">
                                    <Image alt={review.title} className="object-cover" fill loading="lazy" sizes="56px" src={getImageSrc(review)} />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="line-clamp-1 font-bold text-am-ink">{review.title}</span>
                                        {review.score != null && <ScoreChip score={review.score} />}
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-[12.5px] text-am-ink-3">{review.snippet}</p>
                                    <span className="mt-1 block text-[11px] text-am-ink-4">{review.when}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-am-ink-3">Ще немає відгуків.</p>
                )
            )}

            {active === "favorites" && (
                favorites.length > 0 ? (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(120px,1fr))]">
                        {favorites.map((favorite) => (
                            <Link className="group min-w-0" href={favorite.href} key={favorite.key} title={favorite.title}>
                                <span className="relative block aspect-2/3 overflow-hidden rounded-am-sm border border-am-border bg-am-surface-2 transition group-hover:border-am-primary group-hover:shadow-am-1">
                                    <Image alt={favorite.title} className="object-cover" fill loading="lazy" sizes="120px" src={getImageSrc(favorite)} />
                                </span>
                                <span className="mt-1 line-clamp-2 text-[12px] font-semibold text-am-ink transition group-hover:text-am-primary-ink">
                                    {favorite.title}
                                </span>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-am-ink-3">Ще немає улюбленого.</p>
                )
            )}
        </div>
    );
}
