import {SkeletonBlock, SkeletonGrid} from "@/components/ui/StateBlocks";

// Скелетон каталогу-сітки (аніме/манга/персонажі/люди): шапка, фільтри, сітка карток, пагінація.
export default function CatalogSkeleton() {
    return (
        <main aria-busy="true" aria-label="Завантаження каталогу" className="grid gap-5">
            <header className="grid gap-2">
                <div className="grid gap-1">
                    <SkeletonBlock className="h-9 w-40" />
                    <SkeletonBlock className="h-4 w-72 max-w-full" />
                </div>
            </header>

            <SkeletonBlock className="h-10 w-full" />

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                <aside className="hidden gap-3 lg:grid">
                    <SkeletonBlock className="h-10 w-full" />
                    <SkeletonBlock className="h-44 w-full" />
                    <SkeletonBlock className="h-44 w-full" />
                    <SkeletonBlock className="h-28 w-full" />
                </aside>
                <div className="min-w-0">
                    <SkeletonGrid count={12} />
                </div>
            </div>

            <SkeletonBlock className="h-10 w-full" />
        </main>
    );
}
