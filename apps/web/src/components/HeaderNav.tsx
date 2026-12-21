"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect, useRef, useState} from "react";
import {CaretDownIcon, CloseIcon, MenuIcon} from "@/components/ui/icons";

const groups = [
    {
        label: "База даних",
        links: [
            {href: "/anime", label: "Аніме"},
            {href: "/manga", label: "Манга"},
            {href: "/character", label: "Персонажі"},
            {href: "/people", label: "Люди"},
            {href: "/studio", label: "Студії"},
            {href: "/publisher", label: "Видавництва"},
        ],
    },
    {
        label: "Спільнота",
        links: [
            {href: "/recommendations", label: "Рекомендації"},
            {href: "/calendar", label: "Календар"},
        ],
    },
];

// Підпис кнопки — поточний розділ (де ми зараз).
const sectionLabels: Record<string, string> = {
    anime: "Аніме",
    manga: "Манга",
    character: "Персонажі",
    people: "Люди",
    studio: "Студії",
    publisher: "Видавництва",
    recommendations: "Рекомендації",
    calendar: "Календар",
    profile: "Профіль",
    message: "Повідомлення",
    notifications: "Сповіщення",
    admin: "Адмін",
    auth: "Вхід",
};

// Навігація — меню з категоріями. Відкривається при наведенні (на тачі — кліком). Головне меню на мобільному.
export default function HeaderNav() {
    const pathname = usePathname();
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

    const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
    const segment = pathname.split("/").filter(Boolean)[0] ?? "";
    const currentLabel = pathname === "/" ? "Головна" : (sectionLabels[segment] ?? "Меню");

    const menuList = (
        <>
            {groups.map((group) => (
                <div className="py-0.5" key={group.label}>
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-am-ink-3">{group.label}</p>
                    {group.links.map((link) => (
                        <Link
                            aria-current={isActive(link.href) ? "page" : undefined}
                            className={`block px-3 py-2 text-sm transition sm:py-1.5 sm:text-[13px] ${isActive(link.href) ? "bg-am-primary font-semibold text-white" : "text-am-ink hover:bg-am-surface-2"}`}
                            href={link.href}
                            key={link.href}
                            onClick={() => setOpen(false)}
                        >
                            {link.label}
                        </Link>
                    ))}
                </div>
            ))}
        </>
    );

    return (
        <div className="relative shrink-0 max-sm:order-first" onMouseEnter={openMenu} onMouseLeave={closeMenuSoon} ref={ref}>
            <button
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label="Меню"
                className="inline-flex h-9 w-9 items-center justify-center rounded-am-sm text-am-header-ink transition hover:bg-white/10 sm:w-40 sm:justify-between sm:gap-1 sm:border sm:border-white/10 sm:bg-white/5 sm:px-3 sm:text-[13px] sm:font-semibold"
                onClick={() => setOpen((value) => !value)}
                type="button"
            >
                <span className="sm:hidden">
                    {open ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
                </span>
                <span className="hidden truncate sm:inline">{currentLabel}</span>
                <span className={`hidden shrink-0 transition sm:inline ${open ? "rotate-180" : ""}`}>
                    <CaretDownIcon size={12} />
                </span>
            </button>

            {open && (
                <>
                    {/* Desktop — випадайка під кнопкою */}
                    <div
                        className="absolute left-0 top-[calc(100%+6px)] z-50 hidden w-full overflow-hidden rounded-am-md border border-am-border bg-am-surface py-1.5 shadow-am-1 sm:block"
                        onMouseEnter={openMenu}
                        onMouseLeave={closeMenuSoon}
                    >
                        {menuList}
                    </div>

                    {/* Mobile — повноекранне меню */}
                    <div className="fixed inset-0 z-50 flex flex-col bg-am-surface text-am-ink sm:hidden">
                        <div className="flex h-12 shrink-0 items-center justify-between border-b border-am-border pl-3 pr-2">
                            <span className="text-sm font-semibold text-am-ink">Меню</span>
                            <button
                                aria-label="Закрити меню"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-am-sm text-am-ink-3 transition hover:bg-am-surface-2 hover:text-am-ink"
                                onClick={() => setOpen(false)}
                                type="button"
                            >
                                <CloseIcon size={18} />
                            </button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1.5">
                            {menuList}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
