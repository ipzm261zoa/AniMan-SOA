"use client";

import type {ReactNode} from "react";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";

// Обгортка каталогу: пагінація на всю ширину (з іконками тулбара зліва) зверху і знизу,
// між ними сітка «сайдбар + контент», що реагує на приховування та закріплення фільтрів.
export default function CatalogShell({pagination, bottomPagination, filters, children}: {pagination: ReactNode; bottomPagination?: ReactNode; filters: ReactNode; children: ReactNode}) {
    const {settings} = useViewSettings();
    const hidden = settings.filtersHidden;

    return (
        <div className="grid gap-4">
            {pagination}

            <div className={hidden ? "grid gap-6" : "grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start"}>
                {!hidden && (
                    <aside className={settings.stickyFilter ? "no-scrollbar lg:sticky lg:top-14 lg:max-h-[calc(100vh-72px)] lg:overflow-y-auto" : undefined}>
                        {filters}
                    </aside>
                )}
                <div className="min-w-0">{children}</div>
            </div>

            {bottomPagination}
        </div>
    );
}
