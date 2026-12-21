import Image from "next/image";
import Link from "next/link";
import {ReactNode} from "react";

type Props = {
    href: string;
    imageSrc: string;
    title: string;
    className?: string;
    imageAlt?: string;
    imageSizes?: string;
    meta?: ReactNode;
    showSubtitle?: boolean;
    showTitle?: boolean;
    subtitle?: ReactNode;
};

export default function BasePosterCard({
    className = "w-[192px]",
    href,
    imageAlt,
    imageSizes = "192px",
    imageSrc,
    meta,
    showSubtitle = true,
    showTitle = true,
    subtitle,
    title,
}: Props) {
    return (
        <Link className={`group block ${className}`} href={href}>
            <div className="relative aspect-2/3 overflow-hidden rounded-am-sm border border-am-border bg-am-surface-2 shadow-am-1 transition group-hover:shadow-am-2">
                <Image
                    alt={imageAlt ?? title}
                    className="object-cover transition duration-200 group-hover:opacity-95"
                    fill
                    loading="lazy"
                    sizes={imageSizes}
                    src={imageSrc}
                />
            </div>
            {(showTitle || (showSubtitle && subtitle) || meta) && (
                <div className="mt-2 min-w-0">
                    {showTitle && (
                        <h3 className="truncate text-sm font-semibold text-am-ink transition group-hover:text-am-primary-ink">
                            {title}
                        </h3>
                    )}
                    {meta ?? (
                        showSubtitle && subtitle && (
                            <p className="truncate text-xs text-am-ink-3">
                                {subtitle}
                            </p>
                        )
                    )}
                </div>
            )}
        </Link>
    );
}
