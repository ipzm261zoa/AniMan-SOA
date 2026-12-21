import {SkeletonBlock} from "@/components/ui/StateBlocks";

// Скелетон сторінки персонажа/людини: герой-хедер, сайдбар, табли, інформація, опис, роботи.
export default function EntityDetailSkeleton() {
    return (
        <main aria-busy="true" aria-label="Завантаження сторінки" className="min-w-0">
            <div className="grid gap-6">
                {/* DetailHeader hero */}
                <div className="am-hero am-full-bleed -mt-5 overflow-hidden text-white">
                    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
                        <div className="h-3 w-44 max-w-full animate-pulse rounded-am-sm bg-white/20" />
                        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                            <div className="h-8 w-64 max-w-full animate-pulse rounded-am-sm bg-white/20" />
                            <div className="h-8 w-24 animate-pulse rounded-full bg-white/20" />
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                    {/* Sidebar */}
                    <aside className="grid h-fit content-start gap-3">
                        <SkeletonBlock className="aspect-2/3 w-full rounded-am-md" />
                        <SkeletonBlock className="h-24 w-full rounded-am-md" />
                    </aside>

                    {/* Main */}
                    <div className="grid min-w-0 gap-4 lg:gap-6">
                        <div className="flex gap-3 border-b border-am-border pb-2.5">
                            {Array.from({length: 4}).map((_, index) => (
                                <SkeletonBlock className="h-6 w-20" key={index} />
                            ))}
                        </div>

                        <div className="grid gap-3 rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1">
                            <SkeletonBlock className="h-5 w-32" />
                            <div className="grid gap-x-8 sm:grid-cols-2">
                                {Array.from({length: 4}).map((_, index) => (
                                    <div className="flex justify-between gap-3 border-b border-dashed border-am-border py-1.5" key={index}>
                                        <SkeletonBlock className="h-3.5 w-24" />
                                        <SkeletonBlock className="h-3.5 w-16" />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-2.5 rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1">
                            <SkeletonBlock className="h-5 w-40" />
                            {Array.from({length: 4}).map((_, index) => (
                                <SkeletonBlock className="h-4 w-full" key={index} />
                            ))}
                        </div>

                        <div className="grid gap-3 rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1">
                            <SkeletonBlock className="h-5 w-24" />
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
                                {Array.from({length: 6}).map((_, index) => (
                                    <div className="grid gap-1.5" key={index}>
                                        <SkeletonBlock className="aspect-2/3 w-full rounded-am-md" />
                                        <SkeletonBlock className="h-3.5 w-full" />
                                        <SkeletonBlock className="h-3 w-3/5" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
