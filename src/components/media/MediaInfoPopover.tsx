'use client';

import Image from "next/image";
import Link from "next/link";
import MediaHoverPopover, {type MediaPopoverInfo} from "@/components/media/MediaHoverPopover";
import MediaListIndicator from "@/components/media/MediaListIndicator";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";
import type {CatalogLayout} from "@/features/view-settings/helpers/viewSettings";

export type {MediaPopoverInfo};

type Props = {
    type: "anime" | "manga";
    id: number;
    href: string;
    title: string;
    imageSrc: string;
    imageAlt?: string;
    imageSizes?: string;
    className?: string;
    showYear?: boolean;
    info: MediaPopoverInfo;
    // Примусовий режим: список профілю показує постерні картки незалежно від layout каталогу.
    forceLayout?: CatalogLayout;
};

export default function MediaInfoPopover({
    type,
    id,
    href,
    title,
    imageAlt,
    imageSizes = "192px",
    imageSrc,
    className = "w-[192px]",
    showYear = true,
    info,
    forceLayout,
}: Props) {
    const {settings} = useViewSettings();

    const genresText = info.genres.slice(0, 6).join(", ");
    const linkTarget = settings.openInNewTab ? "_blank" : undefined;
    const linkRel = settings.openInNewTab ? "noopener noreferrer" : undefined;
    const layout = forceLayout ?? settings.layout;

    if (layout === "list") {
        return (
            <div className={`group relative ${className}`}>
                <div className="flex items-center gap-3 rounded-am-md border border-am-border bg-am-surface p-2 transition hover:border-am-primary hover:shadow-am-1">
                    <span className="relative h-[72px] w-12 shrink-0 overflow-hidden rounded-am-sm bg-am-surface-2">
                        <Image alt={imageAlt ?? title} className="object-cover" fill loading="lazy" sizes="48px" src={imageSrc} />
                        <MediaListIndicator id={id} type={type} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-am-ink transition group-hover:text-am-primary-ink">{title}</div>
                        <div className="mt-0.5 truncate text-xs text-am-ink-3">
                            <span className="font-semibold text-am-ink-2">{info.kind}</span>
                            {showYear && info.year != null && <span> · {info.year}</span>}
                            {genresText && <span> · {genresText}</span>}
                        </div>
                    </div>
                </div>
                <Link
                    aria-label={title}
                    className="absolute inset-0 rounded-am-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-am-primary"
                    href={href}
                    rel={linkRel}
                    target={linkTarget}
                >
                    <span className="sr-only">{title}</span>
                </Link>
            </div>
        );
    }

    return (
        <MediaHoverPopover className={className} href={href} id={id} info={info} title={title} type={type}>
            <div className="relative aspect-2/3 w-full overflow-hidden rounded-am-sm border border-am-border bg-am-surface-2 shadow-am-1 transition group-hover:shadow-am-2">
                <Image
                    alt={imageAlt ?? title}
                    className="object-cover transition duration-200 group-hover:opacity-95"
                    fill
                    loading="lazy"
                    sizes={imageSizes}
                    src={imageSrc}
                />
                <MediaListIndicator id={id} type={type} />
            </div>

            <div className="mt-2 min-w-0">
                <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-am-ink transition group-hover:text-am-primary-ink">
                    {title}
                </h3>
                <p className="mt-0.5 text-xs text-am-ink-3 tabular-nums">
                    <span className="font-semibold text-am-ink-2">{info.kind}</span>
                    {showYear && info.year != null && (
                        <>
                            <span className="mx-1.5 text-am-ink-4">·</span>
                            <span>{info.year}</span>
                        </>
                    )}
                </p>
            </div>

            <Link
                aria-label={title}
                className="absolute inset-0 z-10 rounded-am-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-am-primary"
                href={href}
                rel={linkRel}
                target={linkTarget}
            >
                <span className="sr-only">{title}</span>
            </Link>
        </MediaHoverPopover>
    );
}
