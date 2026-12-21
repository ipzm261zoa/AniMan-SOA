import Image from "next/image";
import Link from "next/link";
import {Badge} from "@/components/ui/Badge";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";
import type {MediaCharacterItem} from "@/features/characters/components/MediaCharacterGrid";

type Props = {
    item: MediaCharacterItem;
    imageSize?: "md" | "lg";
};

const imageSizeClasses = {
    md: "w-20",
    lg: "w-34",
} as const;

export default function MediaCharacterCard({item, imageSize = "md"}: Props) {
    const name = getLocalizedName(item.character, "Персонаж");
    const imageSrc = getImageSrc(item.character);
    const voice = item.character.voices?.[0] ?? null;
    const voiceName = voice ? getLocalizedName(voice.people, "Людина") : null;
    const voiceImageSrc = voice ? getImageSrc(voice.people) : null;

    return (
        <article className="group relative grid h-[120px] grid-cols-[auto_minmax(0,1fr)] grid-rows-[1fr] overflow-hidden rounded-am-md border border-am-border bg-am-surface transition hover:border-am-border-strong hover:shadow-am-1">
            <Link aria-label={name} className="absolute inset-0 z-10" href={`/character/${item.character.id}`} />

            <div className={`relative z-0 h-full min-h-0 shrink-0 overflow-hidden bg-am-surface-2 ${imageSizeClasses[imageSize]}`}>
                <Image alt={name} className="object-contain transition duration-200 group-hover:opacity-95" fill loading="lazy" sizes={imageSize === "lg" ? "128px" : "96px"} src={imageSrc} />
            </div>

            <div className="pointer-events-none relative z-20 grid min-h-0 min-w-0 content-start gap-1 p-2.5">
                <div className="min-w-0">
                    <Link className="pointer-events-auto relative z-10 block truncate text-base font-bold text-am-ink transition hover:text-am-primary-ink" href={`/character/${item.character.id}`}>
                        {name}
                    </Link>
                    {item.role && (
                        <Badge className="mt-1.5 w-fit" size="sm" tone={item.role === "Головна" ? "primary" : "neutral"}>
                            {item.role}
                        </Badge>
                    )}
                </div>

                {voice && voiceName && voiceImageSrc ? (
                    <div className="min-w-0 border-t border-dashed border-am-border pt-1.5">
                        <Link className="pointer-events-auto relative z-20 flex min-w-0 items-center gap-2 rounded-am-sm transition hover:text-am-primary-ink" href={`/people/${voice.people.id}`}>
                            <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-am-surface-2">
                                <Image alt={voiceName} className="object-cover" fill loading="lazy" sizes="32px" src={voiceImageSrc} />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-am-ink-2">
                                    {voiceName}
                                </span>
                                <span className="block truncate text-[11px] text-am-ink-4 sm:text-xs">
                                    {voice.language ? `${voice.language} · озвучування` : "Озвучування"}
                                </span>
                            </span>
                        </Link>
                    </div>
                ) : (
                    <div className="border-t border-dashed border-am-border pt-1.5 text-[11px] text-am-ink-4 italic">
                        Озвучення не вказано
                    </div>
                )}
            </div>
        </article>
    );
}
