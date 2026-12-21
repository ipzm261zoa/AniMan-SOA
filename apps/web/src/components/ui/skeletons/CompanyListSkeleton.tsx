import {SkeletonBlock} from "@/components/ui/StateBlocks";

// Скелетон каталогу компаній (студії/видавництва): шапка, фільтри, рядки-картки.
export default function CompanyListSkeleton() {
    return (
        <main aria-busy="true" aria-label="Завантаження каталогу" className="grid gap-5">
            <header className="grid gap-2">
                <div className="grid gap-1">
                    <SkeletonBlock className="h-9 w-40" />
                    <SkeletonBlock className="h-4 w-72 max-w-full" />
                </div>
                <SkeletonBlock className="h-4 w-28" />
            </header>

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                <aside className="hidden gap-3 lg:grid">
                    <SkeletonBlock className="h-10 w-full" />
                    <SkeletonBlock className="h-44 w-full" />
                    <SkeletonBlock className="h-28 w-full" />
                </aside>
                <div className="grid min-w-0 gap-2.5">
                    {Array.from({length: 10}).map((_, index) => (
                        <div className="flex items-center gap-4 rounded-am-md border border-am-border bg-am-surface p-3" key={index}>
                            <SkeletonBlock className="h-14 w-14 shrink-0 rounded-am-md" />
                            <div className="grid min-w-0 flex-1 gap-2">
                                <SkeletonBlock className="h-4 w-40 max-w-full" />
                                <SkeletonBlock className="h-3 w-28" />
                            </div>
                            <div className="hidden shrink-0 items-center gap-2 sm:flex">
                                {Array.from({length: 3}).map((_, posterIndex) => (
                                    <SkeletonBlock className="aspect-2/3 w-14 rounded-am-sm" key={posterIndex} />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </main>
    );
}
