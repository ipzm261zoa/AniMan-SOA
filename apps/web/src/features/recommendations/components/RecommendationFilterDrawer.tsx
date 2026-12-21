"use client";

import {useEffect, useState} from "react";
import type {ReactNode} from "react";
import {buttonClasses} from "@/components/ui/button";
import {CloseIcon, FilterIcon} from "@/components/ui/icons";

type Props = {
    activeFilterCount: number;
    children: ReactNode;
};

export default function RecommendationFilterDrawer({activeFilterCount, children}: Props) {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) {
            return;
        }

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
            }
        }

        document.addEventListener("keydown", onKey);
        document.body.style.overflow = "hidden";

        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = "";
        };
    }, [open]);

    return (
        <div className="flex">
            <button className={buttonClasses({variant: "outline"})} onClick={() => setOpen(true)} type="button">
                <FilterIcon size={15} />
                Фільтри{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>

            {open && (
                <>
                    <div aria-hidden className="fixed inset-0 z-40 bg-black/40" onClick={() => setOpen(false)} />
                    <div
                        aria-modal
                        aria-labelledby="rec-filter-drawer-title"
                        className="fixed inset-y-0 left-0 z-50 flex w-80 max-w-[90vw] flex-col overflow-y-auto border-r border-am-border bg-am-surface shadow-am-2"
                        role="dialog"
                    >
                        <div className="flex items-center justify-between border-b border-am-border bg-am-surface-2 px-4 py-3">
                            <span className="text-sm font-bold text-am-ink" id="rec-filter-drawer-title">Фільтри та налаштування</span>
                            <button
                                aria-label="Закрити"
                                className="text-am-ink-3 transition hover:text-am-ink"
                                onClick={() => setOpen(false)}
                                type="button"
                            >
                                <CloseIcon size={14} />
                            </button>
                        </div>
                        {children}
                    </div>
                </>
            )}
        </div>
    );
}
