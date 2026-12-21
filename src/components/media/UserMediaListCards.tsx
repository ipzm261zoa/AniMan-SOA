"use client";

import MediaInfoPopover from "@/components/media/MediaInfoPopover";
import type {UserMediaListGroup} from "@/components/media/UserMediaListTable";
import type {CatalogCardSize} from "@/features/view-settings/helpers/viewSettings";
import {getImageSrc} from "@/lib/helpers/display";

// auto-fill (а не auto-fit): коли в секції мало карток, вони НЕ розтягуються на всю ширину рядка.
const CARD_GRID_CLASS: Record<CatalogCardSize, string> = {
    compact: "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3",
    normal: "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4",
    detailed: "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(196px,1fr))] sm:gap-4",
};

// Тіло режиму «Картки» однієї секції: сітка карток (постерні незалежно від layout каталогу).
export default function UserMediaListCardsBody({
    type,
    group,
    size,
}: {
    type: "anime" | "manga";
    group: UserMediaListGroup;
    size: CatalogCardSize;
}) {
    if (group.rows.length === 0) {
        return null;
    }

    return (
        <div className="p-3.5">
            <div className={CARD_GRID_CLASS[size]}>
                {group.rows.map((row) => (
                    <MediaInfoPopover
                        className="w-full"
                        forceLayout="grid"
                        href={row.href}
                        id={row.id}
                        imageSrc={getImageSrc(row)}
                        showYear={false}
                        info={{
                            kind: row.kind,
                            year: row.year,
                            status: row.mediaStatus,
                            genres: row.card?.genres ?? [],
                            studio: row.card?.studio,
                            publisher: row.card?.publisher,
                            episodes: row.card?.episodes,
                            volumes: row.card?.volumes,
                            chapters: row.card?.chapters,
                            rating: row.card?.rating,
                        }}
                        key={row.id}
                        title={row.title}
                        type={type}
                    />
                ))}
            </div>
        </div>
    );
}
