import Image from "next/image";
import Link from "next/link";
import {getImageSrc, getLocalizedName, joinDisplayValues} from "@/lib/helpers/display";
import type {GroupedRoleRelation} from "@/lib/helpers/mediaPeople";
import type {MediaPeopleItem} from "@/features/people/components/MediaPeopleGrid";
import {roleTypeLabel} from "@/features/people/data/roleMapping";

type Props = {
    item: GroupedRoleRelation<MediaPeopleItem["people"]>;
    imageSize?: "md" | "lg";
};

const imageSizeClasses = {
    md: "w-20",
    lg: "w-32",
} as const;

export default function MediaPeopleCard({item, imageSize = "md"}: Props) {
    const name = getLocalizedName(item.target, "Людина");
    const imageSrc = getImageSrc(item.target);
    // item.roles вже roleType[] (дедупнуті при групуванні) — показуємо українські лейбли.
    const rolesText = joinDisplayValues(item.roles.map((roleType) => roleTypeLabel(roleType)));

    return (
        <Link
            className="group grid h-[120px] grid-cols-[auto_minmax(0,1fr)] grid-rows-[1fr] overflow-hidden rounded-am-md border border-am-border bg-am-surface transition hover:border-am-border-strong hover:shadow-am-1"
            href={`/people/${item.target.id}`}
        >
            <span className={`relative h-full min-h-0 shrink-0 overflow-hidden bg-am-surface-2 ${imageSizeClasses[imageSize]}`}>
                <Image alt={name} className="object-contain transition duration-200 group-hover:opacity-95" fill loading="lazy" sizes={imageSize === "lg" ? "128px" : "96px"} src={imageSrc} />
            </span>
            <span className="grid min-h-0 min-w-0 content-start gap-2 p-3">
                <span className="block truncate text-base font-bold text-am-ink transition group-hover:text-am-primary-ink">
                    {name}
                </span>
                <span className="line-clamp-3 text-xs leading-relaxed text-am-ink-3" title={rolesText}>
                    {rolesText}
                </span>
            </span>
        </Link>
    );
}
