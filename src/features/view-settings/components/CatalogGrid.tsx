"use client";

import {useRouter} from "next/navigation";
import {useEffect, useRef, type ReactNode} from "react";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";
import {CARD_SIZE_GRID_CLASS} from "@/features/view-settings/helpers/viewSettings";

// Рахує фактичну к-сть колонок сітки з обчисленого grid-template-columns ("123px 123px ..." → 2).
function countGridColumns(grid: HTMLElement): number {
    const template = getComputedStyle(grid).gridTemplateColumns;
    if (!template || template === "none") {
        return 0;
    }

    return template.split(" ").filter(Boolean).length;
}

// Сітка/список каталогу — режим і щільність залежать від налаштувань вигляду.
// У режимі сітки вимірюємо к-сть колонок і кладемо в cookie: сервер за нею округлює perPage
// до повного ряду (див. effectiveCatalogPerPage), щоб не лишалося порожніх клітинок.
export default function CatalogGrid({children}: {children: ReactNode}) {
    const {settings, update} = useViewSettings();
    const router = useRouter();
    const gridRef = useRef<HTMLDivElement>(null);
    const columnsRef = useRef(settings.gridColumns);

    useEffect(() => {
        columnsRef.current = settings.gridColumns;
    }, [settings.gridColumns]);

    const isGrid = settings.layout !== "list";

    useEffect(() => {
        const grid = gridRef.current;
        if (!grid || !isGrid) {
            return;
        }

        let timer: ReturnType<typeof setTimeout> | null = null;

        function sync() {
            if (!grid) {
                return;
            }

            const cols = countGridColumns(grid);
            if (cols > 0 && cols !== columnsRef.current) {
                columnsRef.current = cols;
                update({gridColumns: cols});
                router.refresh();
            }
        }

        function schedule() {
            if (timer) {
                clearTimeout(timer);
            }
            timer = setTimeout(sync, 250);
        }

        sync(); // первинний вимір після монтування

        const observer = new ResizeObserver(schedule);
        observer.observe(grid);

        return () => {
            if (timer) {
                clearTimeout(timer);
            }
            observer.disconnect();
        };
    }, [isGrid, router, update]);

    const className = isGrid ? CARD_SIZE_GRID_CLASS[settings.cardSize] : "flex flex-col gap-2";

    return (
        <div className={className} ref={gridRef}>
            {children}
        </div>
    );
}
