import Image from "next/image";
import Link from "next/link";
import {Badge} from "@/components/ui/Badge";
import MediaHoverPopover, {type MediaPopoverInfo} from "@/components/media/MediaHoverPopover";
import MediaListIndicator from "@/components/media/MediaListIndicator";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import type {MediaRelationTargetType} from "@/types/form/mediaRelation";

type MediaRelationCardData = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    imageUrl: string | null;
    kind: string;
    dateRelease: Date | null;
};

type Props = {
    item: MediaRelationCardData;
    type: MediaRelationTargetType;
    relationLabel?: string;
    note?: string | null;
    isCurrent?: boolean;
    imageSize?: "md" | "lg";
    info?: MediaPopoverInfo;
};

const imageSizeClasses = {
    md: "w-20",
    lg: "w-32",
} as const;

export default function MediaRelationCard({
    imageSize = "md",
    isCurrent = false,
    item,
    note = null,
    relationLabel,
    type,
    info,
}: Props) {
    const title = getMediaTitle(item);
    const imageSrc = getImageSrc(item);
    const year = item.dateRelease ? new Date(item.dateRelease).getFullYear() : null;

    const card = (
        <Link
            className={`group relative grid h-[120px] grid-cols-[auto_minmax(0,1fr)] grid-rows-[1fr] overflow-hidden rounded-am-md border bg-am-surface transition hover:border-am-border-strong hover:shadow-am-1 ${isCurrent ? "border-am-success outline outline-1 outline-am-success" : "border-am-border"}`}
            href={`/${type}/${item.id}`}
        >
            <MediaListIndicator id={item.id} type={type} />
            <span className={`relative h-full min-h-0 shrink-0 overflow-hidden bg-am-surface-2 ${imageSizeClasses[imageSize]}`}>
                <Image alt={title} className="object-contain transition duration-200 group-hover:opacity-95" fill loading="lazy" sizes={imageSize === "lg" ? "128px" : "96px"} src={imageSrc} />
            </span>
            <span className="grid min-h-0 min-w-0 content-start gap-1.5 p-2.5">
                {relationLabel && (
                    <Badge className="w-fit" size="sm" tone="primary">
                        {relationLabel}
                    </Badge>
                )}
                <span className="line-clamp-2 text-sm font-bold leading-snug text-am-ink transition group-hover:text-am-primary-ink">
                    {title}
                </span>
                <span className="truncate text-xs text-am-ink-3">
                    {item.kind}
                    {year ? ` · ${year}` : ""}
                </span>
                {note && (
                    <span className="line-clamp-1 text-[11px] text-am-ink-4" title={note}>
                        {note}
                    </span>
                )}
            </span>
        </Link>
    );

    if (info) {
        return (
            <MediaHoverPopover href={`/${type}/${item.id}`} id={item.id} info={info} title={title} type={type}>
                {card}
            </MediaHoverPopover>
        );
    }

    return card;
}
