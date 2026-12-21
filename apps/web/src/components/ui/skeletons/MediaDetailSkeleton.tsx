import {SkeletonBlock} from "@/components/ui/StateBlocks";

// Скелетон сторінки аніме/манги: герой, сайдбар із постером, табли, інформація, опис, персонажі.
export default function MediaDetailSkeleton() {
    return (
        <main aria-busy="true" aria-label="Завантаження сторінки" className="min-w-0">
            <div className="grid gap-6">
                {/* Hero */}
                <div className="am-hero am-full-bleed -mt-5 overflow-hidden text-white">
                    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
                        <div className="h-3 w-44 max-w-full animate-pulse rounded-am-sm bg-white/20" />
                        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                            <div className="h-8 w-72 max-w-full animate-pulse rounded-am-sm bg-white/20" />
                            <div className="flex gap-2">
                                <div className="h-8 w-16 animate-pulse rounded-full bg-white/20" />
                                <div className="h-8 w-20 animate-pulse rounded-full bg-white/20" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
                    {/* Sidebar */}
                    <aside className="grid h-fit content-start gap-3">
                        <SkeletonBlock className="aspect-2/3 w-full rounded-am-md" />
                        <SkeletonBlock className="h-28 w-full rounded-am-md" />
                        <SkeletonBlock className="h-32 w-full rounded-am-md" />
                    </aside>

                    {/* Main */}
                    <div className="grid min-w-0 gap-5">
                        <div className="flex gap-3 border-b border-am-border pb-2.5">
                            {Array.from({length: 5}).map((_, index) => (
                                <SkeletonBlock className="h-6 w-20" key={index} />
                            ))}
                        </div>

                        <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
                            <div className="grid content-start gap-3.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                                <SkeletonBlock className="h-5 w-32" />
                                {Array.from({length: 6}).map((_, index) => (
                                    <SkeletonBlock className="h-4 w-full" key={index} />
                                ))}
                            </div>
                            <div className="grid content-start gap-3.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                                <SkeletonBlock className="h-5 w-28" />
                                <SkeletonBlock className="h-36 w-full" />
                            </div>
                        </div>

                        <div className="grid gap-2.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                            <SkeletonBlock className="h-5 w-24" />
                            {Array.from({length: 4}).map((_, index) => (
                                <SkeletonBlock className="h-4 w-full" key={index} />
                            ))}
                            <SkeletonBlock className="h-4 w-2/3" />
                        </div>

                        <div className="grid gap-3.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                            <SkeletonBlock className="h-5 w-36" />
                            <div className="grid gap-2.5 sm:grid-cols-2">
                                {Array.from({length: 4}).map((_, index) => (
                                    <div className="flex gap-3 rounded-am-md border border-am-border p-2" key={index}>
                                        <SkeletonBlock className="aspect-2/3 w-12 shrink-0 rounded-am-sm" />
                                        <div className="grid flex-1 content-center gap-2">
                                            <SkeletonBlock className="h-3.5 w-4/5" />
                                            <SkeletonBlock className="h-3 w-2/5" />
                                        </div>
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
