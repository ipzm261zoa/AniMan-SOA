'use client';

import {useEffect, useRef, useState, type FocusEvent as ReactFocusEvent, type PointerEvent as ReactPointerEvent, type ReactNode} from "react";
import MediaQuickListButton from "@/components/media/MediaQuickListButton";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";

export type MediaPopoverInfo = {
    kind: string;
    genres: string[];
    studio?: string | null;
    publisher?: string | null;
    episodes?: number | null;
    volumes?: number | null;
    chapters?: number | null;
    rating?: string | null;
    year: number | null;
    status: string | null;
};

type Props = {
    type: "anime" | "manga";
    id: number;
    href: string;
    title: string;
    info: MediaPopoverInfo;
    className?: string;
    showAddButton?: boolean;
    children: ReactNode;
};

function PopoverRow({label, value}: {label: string; value: string}) {
    return (
        <div className="flex gap-2 text-xs">
            <span className="w-20 shrink-0 text-am-ink-3">{label}</span>
            <span className="min-w-0 font-medium text-am-ink">{value}</span>
        </div>
    );
}

// Обгортка-картка з деталями у hover-попапі збоку. Огортає будь-який тригер (children).
export default function MediaHoverPopover({type, id, href, title, info, className = "", showAddButton = true, children}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [side, setSide] = useState<"right" | "left">("right");
    const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const {settings} = useViewSettings();

    useEffect(() => {
        if (!open) {
            return;
        }

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
            }
        }

        function onPointerDown(event: PointerEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("pointerdown", onPointerDown);

        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("pointerdown", onPointerDown);
        };
    }, [open]);

    function clearOpenTimer() {
        if (openTimer.current) {
            clearTimeout(openTimer.current);
            openTimer.current = null;
        }
    }

    // Бік попапа: праворуч, якщо вистачає місця; інакше — ліворуч (залежно від позиції картки).
    function computeSide() {
        const rect = containerRef.current?.getBoundingClientRect();

        if (!rect) {
            return;
        }

        const popoverWidth = 320;
        const gap = 8;
        setSide(rect.right + gap + popoverWidth <= window.innerWidth ? "right" : "left");
    }

    function handlePointerEnter(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.pointerType !== "mouse") {
            return;
        }

        clearOpenTimer();
        computeSide();

        if (settings.hoverDelay <= 0) {
            setOpen(true);
            return;
        }

        openTimer.current = setTimeout(() => setOpen(true), settings.hoverDelay);
    }

    function handlePointerLeave(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.pointerType === "mouse") {
            clearOpenTimer();
            setOpen(false);
        }
    }

    function handleBlur(event: ReactFocusEvent<HTMLDivElement>) {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setOpen(false);
        }
    }

    const genresText = info.genres.slice(0, 6).join(", ");

    return (
        <div
            className={`group relative ${className}`}
            onBlur={handleBlur}
            onFocus={() => {
                computeSide();
                setOpen(true);
            }}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            ref={containerRef}
        >
            {children}

            {open && (
                <div className={`absolute top-0 z-30 w-[min(20rem,calc(100vw-2rem))] ${side === "right" ? "left-full pl-2" : "right-full pr-2"}`}>
                    <div className="grid gap-2 rounded-am-md border-2 border-am-border-strong bg-am-surface p-3 shadow-am-2 ring-1 ring-black/5">
                        <div className="text-sm font-semibold leading-snug text-am-ink">{title}</div>
                        <div className="grid gap-1">
                            <PopoverRow label="Тип" value={info.kind} />
                            {genresText && <PopoverRow label="Жанри" value={genresText} />}
                            {type === "anime" && info.studio && <PopoverRow label="Студія" value={info.studio} />}
                            {type === "manga" && info.publisher && <PopoverRow label="Видавництво" value={info.publisher} />}
                            {type === "anime" && info.episodes != null && (
                                <PopoverRow label="Епізоди" value={String(info.episodes)} />
                            )}
                            {type === "manga" && info.volumes != null && (
                                <PopoverRow label="Томи" value={String(info.volumes)} />
                            )}
                            {type === "manga" && info.chapters != null && (
                                <PopoverRow label="Розділи" value={String(info.chapters)} />
                            )}
                            {info.year != null && <PopoverRow label="Рік" value={String(info.year)} />}
                            {info.status && <PopoverRow label="Статус" value={info.status} />}
                            {type === "anime" && info.rating && <PopoverRow label="Рейтинг" value={info.rating} />}
                        </div>
                        {showAddButton && <MediaQuickListButton id={id} mediaHref={href} portal={false} type={type} />}
                    </div>
                </div>
            )}
        </div>
    );
}
