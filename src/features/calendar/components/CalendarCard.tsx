import Image from "next/image";
import Link from "next/link";
import MediaListIndicator from "@/components/media/MediaListIndicator";
import {airingStatus, type AiringStatusKind} from "@/features/calendar/helpers/airingStatus";
import type {CalendarItem} from "@/features/calendar/data/calendar";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";

const STATUS_BADGE_CLASS: Record<AiringStatusKind, string> = {
    aired: "bg-am-surface-2 text-am-ink-3",
    today: "bg-am-primary text-white",
    future: "border border-am-border text-am-ink-2",
};

export default function CalendarCard({item, now}: {item: CalendarItem; now: Date}) {
    const {anime, episode, airingAt} = item;
    const title = getMediaTitle(anime);
    const status = airingStatus(airingAt, now);

    const total = anime.episodes;
    const isPremiere = episode === 1;
    const isFinale = total != null && total > 1 && episode === total;
    const episodeLabel = isPremiere ? "Прем'єра" : isFinale ? `Фінал · ${episode}` : `Епізод ${episode}`;
    const episodeBadgeClass = isPremiere ? "bg-emerald-600" : isFinale ? "bg-am-primary" : "bg-black/70";

    return (
        <Link className="group block" href={`/anime/${anime.id}`}>
            <div className="relative aspect-2/3 w-full overflow-hidden rounded-am-sm border border-am-border bg-am-surface-2 shadow-am-1 transition group-hover:shadow-am-2">
                <Image
                    alt={title}
                    className="object-cover transition duration-200 group-hover:opacity-95"
                    fill
                    loading="lazy"
                    sizes="(max-width: 640px) 40vw, 150px"
                    src={getImageSrc(anime)}
                />
                <span className={`absolute right-1 top-1 rounded-am-sm px-1.5 py-0.5 text-[11px] font-semibold text-white ${episodeBadgeClass}`}>
                    {episodeLabel}
                </span>
                <MediaListIndicator id={anime.id} type="anime" />
            </div>

            <div className="mt-2 min-w-0">
                <div className="line-clamp-2 text-sm font-semibold leading-snug text-am-ink transition group-hover:text-am-primary-ink">
                    {title}
                </div>
                <span className={`mt-1 inline-block rounded-am-sm px-1.5 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASS[status.kind]}`}>
                    {status.kind === "aired" ? "✓ " : ""}
                    {status.label}
                </span>
            </div>
        </Link>
    );
}
