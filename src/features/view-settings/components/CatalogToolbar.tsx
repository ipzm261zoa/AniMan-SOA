"use client";

import {useRouter} from "next/navigation";
import {useEffect, useRef, useState} from "react";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";
import {CARD_SIZE_LABELS, PER_PAGE_CHOICES, type CatalogCardSize} from "@/features/view-settings/helpers/viewSettings";
import {FilterIcon, SettingsIcon} from "@/components/ui/icons";

const CARD_SIZE_ORDER: CatalogCardSize[] = ["compact", "normal", "detailed"];

const HOVER_DELAY_OPTIONS = [
    {value: 0, label: "Без затримки"},
    {value: 150, label: "Коротка"},
    {value: 300, label: "Середня"},
    {value: 600, label: "Довга"},
];

const iconButtonClass = "inline-flex h-9 w-9 items-center justify-center rounded-am-sm border transition";

export default function CatalogToolbar() {
    const router = useRouter();
    const {settings, update} = useViewSettings();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        function onPointerDown(event: MouseEvent) {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
            }
        }

        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKey);

        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    return (
        <div className="flex items-center gap-2">
            <div className="flex items-center gap-2">
                <button
                    aria-label={settings.filtersHidden ? "Показати фільтри" : "Сховати фільтри"}
                    aria-pressed={!settings.filtersHidden}
                    className={`${iconButtonClass} ${
                        settings.filtersHidden
                            ? "border-am-border bg-am-surface text-am-ink-3 hover:bg-am-surface-2"
                            : "border-am-primary bg-am-primary-soft text-am-primary-ink"
                    }`}
                    onClick={() => update({filtersHidden: !settings.filtersHidden})}
                    title={settings.filtersHidden ? "Показати фільтри" : "Сховати фільтри"}
                    type="button"
                >
                    <FilterIcon size={16} />
                </button>

                <div className="relative" ref={ref}>
                    <button
                        aria-expanded={open}
                        aria-label="Налаштування вигляду"
                        className={`${iconButtonClass} ${
                            open
                                ? "border-am-primary bg-am-primary-soft text-am-primary-ink"
                                : "border-am-border bg-am-surface text-am-ink-2 hover:bg-am-surface-2"
                        }`}
                        onClick={() => setOpen((value) => !value)}
                        title="Налаштування вигляду"
                        type="button"
                    >
                        <SettingsIcon size={16} />
                    </button>

                    {open && (
                        <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-64 rounded-am-md border border-am-border bg-am-surface p-3 shadow-am-2">
                            <div className="grid gap-3">
                                <div className="grid gap-1.5">
                                    <div className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Розмір карток</div>
                                    <div className="grid grid-cols-3 gap-1">
                                        {CARD_SIZE_ORDER.map((size) => (
                                            <button
                                                className={`min-h-8 rounded-am-sm border px-1 text-xs font-semibold transition ${
                                                    size === "compact" ? "" : "pointer-events-none opacity-40 sm:pointer-events-auto sm:opacity-100"
                                                } ${
                                                    settings.cardSize === size
                                                        ? "border-am-primary bg-am-primary text-white"
                                                        : "border-am-border bg-am-surface text-am-ink-2 hover:bg-am-surface-2"
                                                }`}
                                                key={size}
                                                onClick={() => update({cardSize: size})}
                                                type="button"
                                            >
                                                {CARD_SIZE_LABELS[size]}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <label className="grid gap-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">К-сть на сторінці</span>
                                    <select
                                        className="min-h-8 w-full rounded-am-sm border border-am-border bg-am-surface px-2 text-sm outline-none transition focus:border-am-primary"
                                        onChange={(event) => {
                                            update({perPage: Number(event.currentTarget.value)});
                                            router.refresh();
                                        }}
                                        value={settings.perPage}
                                    >
                                        {PER_PAGE_CHOICES.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label className="grid gap-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Затримка прев&apos;ю</span>
                                    <select
                                        className="min-h-8 w-full rounded-am-sm border border-am-border bg-am-surface px-2 text-sm outline-none transition focus:border-am-primary pointer-events-none opacity-40 sm:pointer-events-auto sm:opacity-100"
                                        onChange={(event) => update({hoverDelay: Number(event.currentTarget.value)})}
                                        value={settings.hoverDelay}
                                    >
                                        {HOVER_DELAY_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-am-ink-2">
                                    <span>Закріпити фільтри</span>
                                    <input
                                        checked={settings.stickyFilter}
                                        className="h-4 w-4 accent-am-primary"
                                        onChange={(event) => update({stickyFilter: event.currentTarget.checked})}
                                        type="checkbox"
                                    />
                                </label>

                                <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-am-ink-2">
                                    <span>Відкривати в новій вкладці</span>
                                    <input
                                        checked={settings.openInNewTab}
                                        className="h-4 w-4 accent-am-primary"
                                        onChange={(event) => update({openInNewTab: event.currentTarget.checked})}
                                        type="checkbox"
                                    />
                                </label>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
