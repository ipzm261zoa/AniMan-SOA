import {SkeletonBlock} from "@/components/ui/StateBlocks";

// Скелетон профілю користувача: банер з аватаром, плитки статистики, підсумки списків, жанри/активність, вкладки.
export default function ProfileSkeleton() {
    return (
        <div aria-busy="true" aria-label="Завантаження профілю" className="grid gap-5">
            {/* Header */}
            <div className="am-full-bleed -mt-5 border-b border-am-border bg-am-surface">
                <div className="am-banner h-28" />
                <div className="mx-auto max-w-7xl px-4 pb-5 sm:px-6 lg:px-8">
                    <div className="-mt-8 flex items-end gap-4">
                        <SkeletonBlock className="h-[104px] w-[104px] rounded-am-md ring-4 ring-am-surface" />
                        <div className="grid flex-1 gap-2 pb-1">
                            <SkeletonBlock className="h-7 w-48 max-w-full" />
                            <SkeletonBlock className="h-4 w-32" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <SkeletonBlock className="h-4 w-44" />
                    </div>
                </div>
            </div>

            {/* Stat tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {Array.from({length: 6}).map((_, index) => (
                    <div className="grid gap-2 rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1" key={index}>
                        <SkeletonBlock className="h-3 w-16" />
                        <SkeletonBlock className="h-6 w-12" />
                    </div>
                ))}
            </div>

            {/* List summaries */}
            <div className="grid gap-4 lg:grid-cols-2">
                {Array.from({length: 2}).map((_, index) => (
                    <div className="grid min-h-[348px] content-start gap-4 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1" key={index}>
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <SkeletonBlock className="h-8 w-8 rounded-am-sm" />
                                <div className="grid gap-1.5">
                                    <SkeletonBlock className="h-4 w-28" />
                                    <SkeletonBlock className="h-3 w-16" />
                                </div>
                            </div>
                            <SkeletonBlock className="h-8 w-32 rounded-am-sm" />
                        </div>
                        <SkeletonBlock className="h-3 w-full rounded-full" />
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                            {Array.from({length: 6}).map((_, cell) => (
                                <div className="grid gap-1.5" key={cell}>
                                    <SkeletonBlock className="h-3 w-16" />
                                    <SkeletonBlock className="h-4 w-10" />
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-6 gap-2">
                            {Array.from({length: 6}).map((_, poster) => (
                                <SkeletonBlock className="aspect-2/3 w-full rounded-am-sm" key={poster} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {/* Genres + activity */}
            <div className="grid gap-4 lg:grid-cols-2">
                <div className="grid gap-3.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                    <SkeletonBlock className="h-5 w-28" />
                    {Array.from({length: 5}).map((_, index) => (
                        <div className="grid gap-1.5" key={index}>
                            <SkeletonBlock className="h-3 w-full" />
                            <SkeletonBlock className="h-1.5 w-full rounded-full" />
                        </div>
                    ))}
                </div>
                <div className="grid gap-3.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                    <SkeletonBlock className="h-5 w-28" />
                    <div className="grid grid-cols-10 gap-1.5">
                        {Array.from({length: 30}).map((_, index) => (
                            <SkeletonBlock className="aspect-square rounded-[3px]" key={index} />
                        ))}
                    </div>
                </div>
            </div>

            {/* Tabs card */}
            <div className="grid gap-3.5 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                <div className="flex gap-3 border-b border-am-border pb-2.5">
                    {Array.from({length: 3}).map((_, index) => (
                        <SkeletonBlock className="h-6 w-24" key={index} />
                    ))}
                </div>
                {Array.from({length: 4}).map((_, index) => (
                    <SkeletonBlock className="h-12 w-full" key={index} />
                ))}
            </div>
        </div>
    );
}
