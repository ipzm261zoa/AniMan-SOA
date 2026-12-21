"use client";

import {useEffect, useRef, useState} from "react";
import {CaretDownIcon, FilterIcon, SettingsIcon} from "@/components/ui/icons";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";
import {CARD_SIZE_LABELS} from "@/features/view-settings/helpers/viewSettings";

const iconButtonClass = "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-am-sm border transition";

function segmentClass(active: boolean) {
    return `min-h-8 cursor-pointer rounded-am-sm border px-1 text-xs font-semibold transition ${
        active
            ? "border-am-primary bg-am-primary text-white"
            : "border-am-border bg-am-surface text-am-ink-2 hover:bg-am-surface-2"
    }`;
}

// Тулбар списку профілю: згорнути/розгорнути всі секції, перемикач фільтрів і меню налаштувань відображення.
export default function UserMediaListToolbar({
    allCollapsed,
    onToggleAll,
}: {
    allCollapsed: boolean;
    onToggleAll: () => void;
}) {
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
        <div className="flex items-center justify-end gap-2">
            <button
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-am-sm border border-am-border bg-am-surface px-3 text-xs font-semibold text-am-ink-2 transition hover:bg-am-surface-2"
                onClick={onToggleAll}
                type="button"
            >
                {allCollapsed ? "Розгорнути всі" : "Згорнути всі"}
                <span className={`transition ${allCollapsed ? "" : "rotate-180"}`}>
                    <CaretDownIcon size={12} />
                </span>
            </button>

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
                    aria-label="Налаштування відображення"
                    className={`${iconButtonClass} ${
                        open
                            ? "border-am-primary bg-am-primary-soft text-am-primary-ink"
                            : "border-am-border bg-am-surface text-am-ink-2 hover:bg-am-surface-2"
                    }`}
                    onClick={() => setOpen((value) => !value)}
                    title="Налаштування відображення"
                    type="button"
                >
                    <SettingsIcon size={16} />
                </button>

                {open && (
                    <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-64 rounded-am-md border border-am-border bg-am-surface p-3 shadow-am-2">
                        <div className="grid gap-3">
                            <div className="grid gap-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Щільність</div>
                                <div className="grid grid-cols-3 gap-1">
                                    {(["compact", "normal", "detailed"] as const).map((size) => (
                                        <button
                                            className={segmentClass(settings.listSize === size)}
                                            key={size}
                                            onClick={() => update({listSize: size})}
                                            type="button"
                                        >
                                            {CARD_SIZE_LABELS[size]}
                                        </button>
                                    ))}
                                </div>
                            </div>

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
    );
}
