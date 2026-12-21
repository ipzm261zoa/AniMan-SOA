"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect, useRef, useState} from "react";
import {LogoutButton} from "@/features/auth/components/LogoutButton";
import {type Capability} from "@/features/auth/helpers/permissions";
import {Avatar} from "@/components/ui/Avatar";
import {CaretDownIcon, CloseIcon} from "@/components/ui/icons";

export function ProfileMenu({capabilities, nickname, imageUrl}: {capabilities?: Capability[]; nickname: string; imageUrl?: string | null}) {
    const pathname = usePathname();
    const profilePath = `/profile/${encodeURIComponent(nickname)}`;
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    function openMenu() {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        setOpen(true);
    }

    function closeMenuSoon() {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setOpen(false), 150);
    }

    useEffect(() => {
        function onDown(event: MouseEvent) {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, []);

    // Меню профілю — згруповане за категоріями (так само як навігація).
    const groups = [
        {
            label: "Профіль",
            links: [
                {href: profilePath, label: "Мій профіль"},
                {href: `${profilePath}/list/anime`, label: "Список аніме"},
                {href: `${profilePath}/list/manga`, label: "Список манги"},
                {href: "/profile/settings", label: "Налаштування"},
            ],
        },
        {
            label: "Спільнота",
            links: [{href: "/recommendations", label: "Рекомендації"}],
        },
    ];
    if ((capabilities?.length ?? 0) > 0) {
        groups.push({
            label: "Адміністрування",
            links: [
                {href: "/admin/announcements", label: "Надіслати оголошення"},
                {href: "/admin/media-quality", label: "Аудит медіа"},
                {href: "/admin/content-suggestions", label: "Пропозиції контенту"},
            ],
        });
    }

    const profileList = (
        <>
            {groups.map((group) => (
                <div className="py-0.5" key={group.label}>
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-am-ink-3">{group.label}</p>
                    {group.links.map((link) => (
                        <Link
                            aria-current={pathname === link.href ? "page" : undefined}
                            className={`block px-3 py-2 text-sm transition sm:py-1.5 sm:text-[13px] ${pathname === link.href ? "bg-am-primary font-semibold text-white" : "text-am-ink hover:bg-am-surface-2"}`}
                            href={link.href}
                            key={link.href}
                            onClick={() => setOpen(false)}
                        >
                            {link.label}
                        </Link>
                    ))}
                </div>
            ))}
            <div className="mt-0.5 border-t border-am-border pt-1">
                <LogoutButton className="block w-full cursor-pointer px-3 py-2 text-left text-sm text-am-danger transition hover:bg-am-danger-soft disabled:opacity-50 sm:py-1.5 sm:text-[13px]" />
            </div>
        </>
    );

    return (
        <div className="relative" onMouseEnter={openMenu} onMouseLeave={closeMenuSoon} ref={ref}>
            <button
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label="Профіль"
                className="inline-flex h-9 items-center gap-2 rounded-am-sm pr-2 text-[12.5px] font-semibold text-am-header-ink transition sm:border sm:border-white/10 sm:bg-white/5 sm:pl-1.5 sm:pr-2.5 sm:hover:bg-white/10"
                onClick={() => setOpen((value) => !value)}
                type="button"
            >
                <Avatar imageUrl={imageUrl} name={nickname} size={26} />
                <span className="hidden max-w-32 truncate sm:inline">{nickname}</span>
                <span aria-hidden="true" className={`hidden text-am-header-ink-dim transition-transform sm:inline ${open ? "rotate-180" : ""}`}>
                    <CaretDownIcon size={11} />
                </span>
            </button>

            {open && (
                <>
                    {/* Desktop — випадайка під кнопкою */}
                    <div className="absolute right-0 top-[calc(100%+6px)] z-50 hidden w-52 overflow-hidden rounded-am-md border border-am-border bg-am-surface py-1.5 text-am-ink shadow-am-2 sm:block">
                        {profileList}
                    </div>

                    {/* Mobile — повноекранне меню профілю */}
                    <div className="fixed inset-0 z-50 flex flex-col bg-am-surface text-am-ink sm:hidden">
                        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-am-border pl-3 pr-2">
                            <Avatar imageUrl={imageUrl} name={nickname} size={26} />
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-am-ink">{nickname}</span>
                            <button
                                aria-label="Закрити меню"
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-am-sm text-am-ink-3 transition hover:bg-am-surface-2 hover:text-am-ink"
                                onClick={() => setOpen(false)}
                                type="button"
                            >
                                <CloseIcon size={18} />
                            </button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1.5">
                            {profileList}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
